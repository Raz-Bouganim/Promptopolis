/** One simple command, after quotes and separators are understood. */
export interface ShellSegment {
  /** Quoted text blanked, so only real syntax is left to match a program name against. */
  readonly bare: string;
  /** Quotes removed, so `git "config"` reads as `git config`. */
  readonly text: string;
  readonly writesFile: boolean;
  readonly hasHeredoc: boolean;
}

/** Stands in for a command substitution in the segment around it. */
const SUBSTITUTION = "$()";

const FD_DUPLICATE = /^>&(?:\d+|-)(?=[\s;&|)]|[<>](?!\()|$)/;
/** The `2` of `2>&1`, which is not an argument. */
const REDIRECTED_FD = /(?<!\S)\d+$/;
const DISCARDED_OUTPUT = /^>{1,2}\s*\/dev\/null(?=[\s;&|)]|[<>](?!\()|$)/;
const PLAIN_PARAMETER = /^\$\{[^}'"`$\\(){]*\}/;
const HEREDOC_START = /^<<(-?)[ \t]*(?:'(\w+)'|"(\w+)"|(\w+))(?=[\s;&|)]|[<>](?!\()|$)/;
const QUOTE_SYNTAX = /['"`\\$(<]/;
const SPECIAL_PARAMETER = /^\$[$!?#*@\d-]/;
const DECODED_ESCAPE = /\\[^nt'"\\]/;

class UnreadableShell extends Error {}

interface Heredoc {
  readonly delimiter: string;
  readonly stripsTabs: boolean;
  readonly isLiteral: boolean;
}

class Scanner {
  readonly segments: ShellSegment[] = [];
  private readonly source: string;
  private at = 0;

  constructor(source: string) {
    this.source = source;
  }

  /** Reads commands up to the `)` closing a substitution, or to the end of the source. */
  commands(isNested: boolean): void {
    let bare = "";
    let text = "";
    let word = "";
    let writesFile = false;
    let hasHeredoc = false;
    const heredocs: Heredoc[] = [];

    const add = (shown: string, meant: string): void => {
      bare += shown;
      text += meant;
      word = /\s$/.test(shown) ? "" : word + meant;
    };
    const endSegment = (): void => {
      if (bare.trim()) {
        this.segments.push({ bare: bare.trim(), text: text.trim(), writesFile, hasHeredoc });
      } else if (writesFile || hasHeredoc) {
        throw new UnreadableShell();
      }
      bare = text = word = "";
      writesFile = hasHeredoc = false;
    };

    while (this.at < this.source.length) {
      const char = this.source.charAt(this.at);
      const rest = this.source.slice(this.at);

      if (char === ")") {
        if (!isNested || heredocs.length > 0) throw new UnreadableShell();
        this.at++;
        endSegment();
        return;
      }
      if (char === "\\") {
        const escaped = this.source.charAt(this.at + 1);
        if (escaped !== "\n") add(/\w/.test(escaped) ? escaped : "_", escaped);
        this.at += 2;
      } else if (char === "'") {
        add("''", this.singleQuoted());
      } else if (char === '"') {
        add('""', this.doubleQuoted());
      } else if (rest.startsWith("$'")) {
        add("''", this.ansiQuoted());
      } else if (char === "$" || char === "`") {
        const expansion = this.expansion();
        add(expansion, expansion);
      } else if (rest.startsWith("<(") || rest.startsWith(">(")) {
        this.at += 2;
        this.commands(true);
        add(SUBSTITUTION, SUBSTITUTION);
      } else if (rest.startsWith("<<<")) {
        this.at += 3;
        add("<<<", "<<<");
      } else if (rest.startsWith("<<")) {
        heredocs.push(this.heredocStart());
        hasHeredoc = true;
        add(" ", " ");
      } else if (char === ">" || rest.startsWith("&>") || rest.startsWith("<>")) {
        bare = bare.replace(REDIRECTED_FD, "");
        text = text.replace(REDIRECTED_FD, "");
        const isHarmless = this.skipRedirect();
        writesFile ||= !isHarmless;
        add(" ", " ");
      } else if (char === "\n") {
        this.at++;
        endSegment();
        for (const heredoc of heredocs.splice(0)) this.skipHeredocBody(heredoc);
      } else if (/[;&|]/.test(char)) {
        this.at++;
        endSegment();
      } else {
        this.rejectAmbiguous(char, word, bare);
        this.at++;
        add(char, char);
      }
    }
    if (isNested || heredocs.length > 0) throw new UnreadableShell();
    endSegment();
  }

  private rejectAmbiguous(char: string, word: string, bare: string): void {
    // A subshell, a function definition or a zsh glob qualifier, all of which can run code.
    if (char === "(") throw new UnreadableShell();

    // Brace expansion can assemble an option, as in `find . -{delete,print}`.
    const canBecomeOption = word === "" || word.startsWith("-");
    if (char === "{" && canBecomeOption && this.source.charAt(this.at + 1) !== "}") {
      throw new UnreadableShell();
    }

    // Shells disagree on when `#` starts a comment. The rest of the line is read as commands,
    // unless that reading would open a quote the other one doesn't see.
    if (char === "#" && /(?:^|\s)$/.test(bare)) {
      const [line = ""] = this.source.slice(this.at).split("\n", 1);
      if (QUOTE_SYNTAX.test(line)) throw new UnreadableShell();
    }
  }

  private singleQuoted(): string {
    const end = this.source.indexOf("'", this.at + 1);
    if (end < 0) throw new UnreadableShell();
    const content = this.source.slice(this.at + 1, end);
    this.at = end + 1;
    return content;
  }

  private ansiQuoted(): string {
    const match = /^\$'((?:\\[\s\S]|[^'\\])*)'/.exec(this.source.slice(this.at));
    const content = match?.[1];
    if (!match || content === undefined || DECODED_ESCAPE.test(content)) {
      throw new UnreadableShell();
    }
    this.at += match[0].length;
    return content;
  }

  private doubleQuoted(): string {
    let content = "";
    this.at++;
    while (this.at < this.source.length) {
      const char = this.source.charAt(this.at);
      if (char === '"') {
        this.at++;
        return content;
      }
      if (char === "$" || char === "`") {
        content += this.expansion();
      } else if (char === "\\") {
        const escaped = this.source.charAt(this.at + 1);
        content += /[$`"\\]/.test(escaped) ? escaped : escaped === "\n" ? "" : `\\${escaped}`;
        this.at += 2;
      } else {
        content += char;
        this.at++;
      }
    }
    throw new UnreadableShell();
  }

  private expansion(): string {
    const rest = this.source.slice(this.at);
    if (rest.startsWith("`")) {
      const end = this.source.indexOf("`", this.at + 1);
      const inner = this.source.slice(this.at + 1, end);
      if (end < 0 || inner.includes("\\")) throw new UnreadableShell();
      const nested = new Scanner(inner);
      nested.commands(false);
      this.segments.push(...nested.segments);
      this.at = end + 1;
      return SUBSTITUTION;
    }
    if (rest.startsWith("$((")) throw new UnreadableShell();
    if (rest.startsWith("$(")) {
      this.at += 2;
      this.commands(true);
      return SUBSTITUTION;
    }
    if (rest.startsWith("${")) {
      const parameter = PLAIN_PARAMETER.exec(rest)?.[0];
      if (parameter === undefined) throw new UnreadableShell();
      this.at += parameter.length;
      return parameter;
    }
    const special = SPECIAL_PARAMETER.exec(rest)?.[0] ?? "$";
    this.at += special.length;
    // `$${x}` is the parameter `$$` and then plain text, not `${x}`.
    if (special !== "$" && /[({]/.test(this.source.charAt(this.at))) throw new UnreadableShell();
    return special;
  }

  /** @returns whether the redirect leaves every file alone */
  private skipRedirect(): boolean {
    const isBoth = this.source.startsWith("&>", this.at);
    if (isBoth) this.at++;
    const rest = this.source.slice(this.at);
    const harmless = (isBoth ? null : FD_DUPLICATE.exec(rest)) ?? DISCARDED_OUTPUT.exec(rest);
    this.at += harmless?.[0].length ?? /^(?:<>|>{1,2}[|&]?)/.exec(rest)?.[0].length ?? 1;
    return harmless !== null;
  }

  private heredocStart(): Heredoc {
    const match = HEREDOC_START.exec(this.source.slice(this.at));
    if (!match) throw new UnreadableShell();
    const [whole, dash, single, double, plain] = match;
    this.at += whole.length;
    return {
      delimiter: single ?? double ?? plain ?? "",
      stripsTabs: dash === "-",
      isLiteral: plain === undefined,
    };
  }

  private skipHeredocBody({ delimiter, stripsTabs, isLiteral }: Heredoc): void {
    while (this.at < this.source.length) {
      const newline = this.source.indexOf("\n", this.at);
      const end = newline < 0 ? this.source.length : newline;
      const line = this.source.slice(this.at, end);
      this.at = Math.min(end + 1, this.source.length);
      if ((stripsTabs ? line.replace(/^\t+/, "") : line) === delimiter) return;
      // An unquoted delimiter leaves the body live, so it can run a substitution.
      if (!isLiteral && /[`\\]|\$[({[]/.test(line)) throw new UnreadableShell();
    }
    throw new UnreadableShell();
  }
}

/**
 * Every simple command in a shell command, including those inside `$(...)`, backticks and
 * process substitutions.
 *
 * @returns `null` when it can't be read with certainty, which a guard must treat as a refusal
 */
export function shellSegments(command: string): readonly ShellSegment[] | null {
  const scanner = new Scanner(command);
  try {
    scanner.commands(false);
  } catch (error) {
    if (error instanceof UnreadableShell) return null;
    throw error;
  }
  return scanner.segments;
}
