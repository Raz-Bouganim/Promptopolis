import type { ToolInput } from "../events.ts";
import { shellSegments } from "./shell-segments.ts";

const PUSH = /(?<![\w.-])push(?![\w-])/i;
const VERSION_CONTROL = /(?<![\w-])(?:git|hg|jj|sl)(?![\w-])/i;
const GITHUB =
  /(?<![\w-])gh\s[\s\S]*?\b(?:pr\s+(?:create|merge)|repo\s+(?:create|sync)|release\s+create)\b/;
/** A request that isn't a plain read could merge or write files. */
const GITHUB_API_WRITE =
  /(?<![\w-])gh\s+api\b[\s\S]*\s(?:-X|--method|-f|-F|--field|--raw-field|--input)/;
const GITLAB = /(?<![\w-])glab\s[\s\S]*?\bmr\s+(?:create|merge)\b/;
const MCP_SHARING = /^mcp__.*(?:push|merge|create_pull_request|create_or_update_file|delete_file)/i;

/** For these, "push" can only be an argument, as in `git stash push` or a commit message. */
const LOCAL_GIT = new Set(
  (
    "add blame branch checkout cherry-pick commit diff fetch grep log ls-files merge " +
    "pull reset restore rev-parse show stash status switch tag"
  ).split(" "),
);
const GIT_OPTIONS_WITH_VALUE = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace"]);
const SEARCH_PROGRAMS = new Set(["grep", "rg"]);

/**
 * Whether a call sends work to a shared repository. When in doubt it says yes: a needless
 * ask costs a click. It can't see inside a script or a git alias.
 */
export function sharesWork(tool: string, input: ToolInput): boolean {
  if (MCP_SHARING.test(tool)) return true;
  const command = input["command"];
  if (typeof command !== "string") return false;
  const segments = shellSegments(command);
  return segments === null
    ? mentionsSharing(command)
    : segments.some(({ text }) => !isLocal(text) && mentionsSharing(text));
}

function mentionsSharing(text: string): boolean {
  return (
    (VERSION_CONTROL.test(text) && (PUSH.test(text) || /\bsend-pack\b/.test(text))) ||
    GITHUB.test(text) ||
    GITHUB_API_WRITE.test(text) ||
    GITLAB.test(text)
  );
}

function isLocal(command: string): boolean {
  const words = command.split(/\s+/);
  const start = words.findIndex((word) => !/^\w+=/.test(word));
  const program = words[start];
  if (program === undefined) return true;
  if (SEARCH_PROGRAMS.has(program)) return true;
  if (program !== "git") return false;
  let at = start + 1;
  while (words[at]?.startsWith("-")) at += GIT_OPTIONS_WITH_VALUE.has(words[at] ?? "") ? 2 : 1;
  // `-c alias.log=push` would give a local name to a push.
  const setsAlias = words.slice(start, at).some((word) => /^alias\./i.test(word));
  return !setsAlias && LOCAL_GIT.has(words[at] ?? "");
}
