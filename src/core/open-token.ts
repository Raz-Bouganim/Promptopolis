/** The `@file` or `/command` being typed at the caret. */
export interface OpenToken {
  readonly kind: "file" | "command";
  /** What was typed after the `@` or `/`. */
  readonly query: string;
  /** Where the `@` or `/` is. */
  readonly start: number;
}

/** Claude Code reads a command only at the start of a message, and a file after a space. */
export function openToken(text: string, caret: number): OpenToken | null {
  const before = text.slice(0, caret);
  const command = /^\s*\/(\S*)$/.exec(before);
  if (command) return { kind: "command", query: command[1] ?? "", start: before.indexOf("/") };
  const file = /(?:^|\s)@(?:"([^"]*)|([^\s"]*))$/.exec(before);
  if (!file) return null;
  const isQuoted = file[1] !== undefined;
  const query = file[1] ?? file[2] ?? "";
  return { kind: "file", query, start: caret - query.length - (isQuoted ? 2 : 1) };
}

/** How a message names a file, so that Claude Code hands the agent its content. */
export function fileMention(path: string): string {
  return /\s/.test(path) ? `@"${path}"` : `@${path}`;
}

/**
 * Puts something in the place of what is being typed, with a space after it.
 *
 * @returns the text, and where the caret goes
 */
export function completeToken(
  text: string,
  caret: number,
  token: OpenToken,
  completion: string,
): { text: string; caret: number } {
  const start = `${text.slice(0, token.start)}${completion} `;
  return { text: start + text.slice(caret).replace(/^ /, ""), caret: start.length };
}
