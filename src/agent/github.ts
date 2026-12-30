// Pull requests, through the user's own signed-in `gh`. It never sees or passes on a token.

import {
  type CheckOutcome,
  type GitHubReading,
  type GitHubRepository,
  type MergeMethod,
  type MergeState,
  type PullCheck,
  type PullRequest,
} from "../core/pull-request.ts";
import type { PullDraft } from "../core/branch.ts";
import { runTool, type ToolResult } from "./run-tool.ts";

/** `gh help exit-codes` */
const SIGNED_OUT = 4;

interface RawRepository {
  defaultBranchRef: { name: string };
  mergeCommitAllowed: boolean;
  squashMergeAllowed: boolean;
  rebaseMergeAllowed: boolean;
  viewerDefaultMergeMethod: string;
}

interface RawPull {
  number: number;
  title: string;
  url: string;
  state: "OPEN" | "MERGED" | "CLOSED";
  baseRefName: string;
  headRefOid: string;
  isCrossRepository: boolean;
  mergeStateStatus: string;
  statusCheckRollup: RawCheck[] | null;
}

/** GitHub has two kinds: runs of its own Actions and apps, and statuses other services set. */
type RawCheck =
  | {
      __typename: "CheckRun";
      name: string;
      status: string;
      conclusion: string;
      detailsUrl: string;
    }
  | { __typename: "StatusContext"; context: string; state: string; targetUrl: string };

const REPOSITORY_FIELDS =
  "defaultBranchRef,mergeCommitAllowed,squashMergeAllowed,rebaseMergeAllowed,viewerDefaultMergeMethod";
const PULL_FIELDS =
  "number,title,url,state,baseRefName,headRefOid,isCrossRepository,mergeStateStatus,statusCheckRollup";

/**
 * What GitHub knows about a branch.
 *
 * @param branch - `null` reads only the repository
 */
export async function readGitHub(folder: string, branch: string | null): Promise<GitHubReading> {
  const [repository, pulls] = await Promise.all([
    gh(folder, "repo", "view", "--json", REPOSITORY_FIELDS),
    branch === null
      ? null
      : gh(folder, "pr", "list", `--head=${branch}`, "--state=all", "--json", PULL_FIELDS),
  ]);
  if (!repository.ok) return problemOf(repository);
  if (pulls !== null && !pulls.ok) return problemOf(pulls);
  return {
    ok: true,
    repository: repositoryFrom(JSON.parse(repository.output) as RawRepository),
    pull: pulls === null ? null : pullFrom(JSON.parse(pulls.output) as RawPull[]),
  };
}

/** Opens one for a branch that is already pushed. */
export function createPull(
  folder: string,
  branch: string,
  base: string,
  { title, body }: PullDraft,
): Promise<ToolResult> {
  return gh(
    folder,
    ...["pr", "create", `--head=${branch}`, `--base=${base}`],
    ...[`--title=${title}`, `--body=${body}`],
  );
}

/** @param headSha - the last commit the user saw; GitHub refuses when there is a newer one */
export function mergePull(
  folder: string,
  number: number,
  headSha: string,
  method: MergeMethod,
): Promise<ToolResult> {
  return gh(folder, "pr", "merge", String(number), `--${method}`, `--match-head-commit=${headSha}`);
}

function gh(folder: string, ...args: string[]): Promise<ToolResult> {
  return runTool("gh", args, { folder });
}

function problemOf({ exitCode, message }: ToolResult & { ok: false }): GitHubReading {
  if (exitCode === "not-installed") return { ok: false, problem: "not-installed" };
  if (exitCode === SIGNED_OUT) return { ok: false, problem: "signed-out" };
  return { ok: false, problem: "other", message };
}

function repositoryFrom(raw: RawRepository): GitHubRepository {
  const usual = raw.viewerDefaultMergeMethod.toLowerCase();
  const allowed: readonly (readonly [MergeMethod, boolean])[] = [
    ["squash", raw.squashMergeAllowed],
    ["merge", raw.mergeCommitAllowed],
    ["rebase", raw.rebaseMergeAllowed],
  ];
  const methods = allowed.flatMap(([method, isAllowed]) => (isAllowed ? [method] : []));
  return {
    defaultBranch: raw.defaultBranchRef.name,
    mergeMethods: methods.sort((a, b) => Number(b === usual) - Number(a === usual)),
  };
}

/** The open one, or else the newest. A fork can have a branch of the same name. */
function pullFrom(pulls: readonly RawPull[]): PullRequest | null {
  const own = pulls.filter((pull) => !pull.isCrossRepository);
  const raw = own.find((pull) => pull.state === "OPEN") ?? own[0];
  if (raw === undefined) return null;
  return {
    number: raw.number,
    title: raw.title,
    url: raw.url,
    state: PULL_STATES[raw.state],
    base: raw.baseRefName,
    headSha: raw.headRefOid,
    checks: (raw.statusCheckRollup ?? []).map(checkFrom),
    mergeState: MERGE_STATE_OF[raw.mergeStateStatus] ?? "unknown",
  };
}

const PULL_STATES = { OPEN: "open", MERGED: "merged", CLOSED: "closed" } as const;

const MERGE_STATE_OF: Readonly<Record<string, MergeState>> = {
  CLEAN: "ready",
  HAS_HOOKS: "ready",
  UNSTABLE: "unstable",
  BLOCKED: "blocked",
  BEHIND: "behind",
  DIRTY: "conflict",
  DRAFT: "draft",
};

/** Of a finished run, or of a status. Anything else that finished has failed. */
const OUTCOMES: Readonly<Record<string, CheckOutcome>> = {
  SUCCESS: "passed",
  NEUTRAL: "skipped",
  SKIPPED: "skipped",
  PENDING: "running",
  EXPECTED: "running",
};

function pageOf(url: string): string | null {
  return url.startsWith("https://") ? url : null;
}

function checkFrom(raw: RawCheck): PullCheck {
  if (raw.__typename === "StatusContext") {
    return {
      name: raw.context,
      outcome: OUTCOMES[raw.state] ?? "failed",
      url: pageOf(raw.targetUrl),
    };
  }
  return {
    name: raw.name,
    outcome: raw.status === "COMPLETED" ? (OUTCOMES[raw.conclusion] ?? "failed") : "running",
    url: pageOf(raw.detailsUrl),
  };
}
