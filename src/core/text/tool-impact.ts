/** `count` is set only when the input alone proves it — an ambiguous rm target
 *  or a chained non-`rm` command leaves it out rather than guess. */

import { WRITE_SMELLS } from "../agent-class/bash-guard.ts";
import { shellSegments, type ShellSegment } from "../agent-class/shell-segments.ts";
import type { ToolInput } from "../events.ts";
import { toolTarget } from "./tool-labels.ts";

export interface ToolImpact {
  /** Reads after "wants to", on its own or before `count`. */
  readonly verb: string;
  /** A file path, or the full command text. */
  readonly target: string | null;
  readonly count?: number;
  /** Singular noun for `count`, pluralized by `describeImpact`. */
  readonly unit?: string;
  /** The command itself shows a write, not a guess. */
  readonly hiddenWrite?: boolean;
}

const PLAIN_VERBS: Readonly<Record<string, string>> = {
  Read: "read a file",
  Glob: "look for files",
  Grep: "search in files",
  WebFetch: "read a web page",
  WebSearch: "search the web",
  Agent: "start a subagent",
  Task: "start a subagent",
  Skill: "use a skill",
  ToolSearch: "look for a tool",
};

/** For a command `shellSegments` can't read. Skips `2>&1` and `>/dev/null`. */
const REDIRECT_TO_FILE = />>?\s*(?!&|\/dev\/null\b)[^\s|&;<>]/;

/** Could stand for more, or fewer, targets than the words written. */
const EXPANDS = /[*?[\]{}$`]/;

/**
 * The permission ask's honest quantification of a tool call, in place of
 * raw JSON — never an estimate.
 *
 * @returns the verb, target, and (when derivable) count to render
 */
export function toolImpact(toolName: string, rawInput: ToolInput): ToolImpact {
  const str = (k: string): string | undefined =>
    typeof rawInput[k] === "string" ? rawInput[k] : undefined;

  switch (toolName) {
    case "Write": {
      const content = str("content");
      return {
        verb: content !== undefined ? "write" : "write a file",
        target: str("file_path") ?? null,
        ...(content !== undefined ? { count: lineCount(content), unit: "line" } : {}),
      };
    }
    case "Edit": {
      const oldString = str("old_string");
      return {
        verb: oldString !== undefined ? "edit" : "edit a file",
        target: str("file_path") ?? null,
        ...(oldString !== undefined ? { count: lineCount(oldString), unit: "line" } : {}),
      };
    }
    case "NotebookEdit":
      return { verb: "edit a notebook", target: str("notebook_path") ?? null };
    case "Bash": {
      const command = str("command");
      if (!command) return { verb: "run a command", target: null };
      const trimmed = command.trim();
      const segments = shellSegments(trimmed);
      const hiddenWrite = segments
        ? segments.some(showsWrite)
        : [...WRITE_SMELLS, REDIRECT_TO_FILE].some((re) => re.test(trimmed));
      const removed = segments && removeCount(segments);
      if (removed) {
        return {
          verb: "delete",
          target: trimmed,
          count: removed,
          unit: "named target",
          ...(hiddenWrite ? { hiddenWrite } : {}),
        };
      }
      const isChain = segments !== null && segments.length > 1;
      return {
        verb: isChain ? "run" : "run a command",
        target: trimmed,
        ...(isChain ? { count: segments.length, unit: "command" } : {}),
        ...(hiddenWrite ? { hiddenWrite } : {}),
      };
    }
    case "Read":
      return { verb: PLAIN_VERBS["Read"]!, target: str("file_path") ?? null };
    case "Glob":
    case "Grep": {
      const pattern = toolTarget(toolName, rawInput);
      const folder = str("path");
      return {
        verb: PLAIN_VERBS[toolName]!,
        target: pattern && folder ? `${pattern} in ${folder}` : pattern,
      };
    }
    default:
      return {
        verb: PLAIN_VERBS[toolName] ?? `use ${toolName}`,
        target: toolTarget(toolName, rawInput),
      };
  }
}

/** What the call would do, to read after "wants to" or "asks to". */
export function describeImpact(impact: ToolImpact): string {
  if (impact.count === undefined || !impact.unit) return impact.verb;
  const noun = impact.count === 1 ? impact.unit : `${impact.unit}s`;
  return `${impact.verb} ${impact.count} ${noun}`;
}

function showsWrite({ text, writesFile, hasHeredoc }: ShellSegment): boolean {
  return writesFile || hasHeredoc || WRITE_SMELLS.some((re) => re.test(text));
}

/** Literal `rm`/`rmdir` arguments across every segment — `null` if there are none,
 *  or if any could expand to more than itself. */
function removeCount(segments: readonly ShellSegment[]): number | null {
  let count = 0;
  for (const { bare, text } of segments) {
    const [head, ...args] = bare.split(/\s+/);
    if (head !== "rm" && head !== "rmdir") continue;
    if (EXPANDS.test(text)) return null;
    count += args.filter((arg) => !arg.startsWith("-")).length;
  }
  return count > 0 ? count : null;
}

function lineCount(s: string): number {
  return s.length === 0 ? 0 : s.split("\n").length;
}
