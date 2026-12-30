import type { ToolInput } from "../events.ts";
import { changesCodeHost } from "./code-host-commands.ts";
import { releasesWork } from "./release-commands.ts";
import { shellSegments } from "./shell-segments.ts";

const PUSH = /(?<![\w.-])push(?![\w-])/i;
const VERSION_CONTROL = /(?<![\w-])(?:git|hg|jj|sl)(?![\w-])/i;
const DIRECT_PUSH = /(?<![\w-])git-(?:push|send-pack)(?![\w-])/;
const MCP_SHARING =
  /^mcp__.*(?:push|merge|create_pull_request|create_or_update_file|delete_file|delete_repo|publish|deploy)/i;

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
 * Whether a call sends work where others see it: a push, a pull request, a release, a deploy.
 * When in doubt it says yes: a needless ask costs a click. It can't see inside a script or a
 * git alias.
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
    DIRECT_PUSH.test(text) ||
    gitCommand(text)?.startsWith("$") === true ||
    changesCodeHost(text) ||
    releasesWork(text)
  );
}

function isLocal(command: string): boolean {
  const words = command.split(/\s+/);
  const program = words[programAt(words)];
  if (program === undefined || SEARCH_PROGRAMS.has(program)) return true;
  // `-c alias.log=push` would give a local name to a push.
  const setsAlias = words.some((word) => /^alias\./i.test(word));
  return !setsAlias && LOCAL_GIT.has(gitCommand(command) ?? "");
}

/** What git is told to do, or `null` for another program. A `$` in it can stand for anything. */
function gitCommand(command: string): string | null {
  const words = command.split(/\s+/);
  let at = programAt(words);
  if (words[at] !== "git") return null;
  at += 1;
  while (words[at]?.startsWith("-")) at += GIT_OPTIONS_WITH_VALUE.has(words[at] ?? "") ? 2 : 1;
  return words[at] ?? null;
}

/** Behind assignments such as `CI=1`. */
function programAt(words: readonly string[]): number {
  const at = words.findIndex((word) => !/^\w+=/.test(word));
  return at < 0 ? words.length : at;
}
