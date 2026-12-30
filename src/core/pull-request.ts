// A branch's pull request, as GitHub sees it now.

export type CheckOutcome = "passed" | "failed" | "running" | "skipped";

export interface PullCheck {
  readonly name: string;
  readonly outcome: CheckOutcome;
  /** Its page, or `null` when it has none. */
  readonly url: string | null;
}

/** Whether GitHub would merge it now. */
export type MergeState =
  "ready" | "unstable" | "blocked" | "behind" | "conflict" | "draft" | "unknown";

export interface PullRequest {
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly state: "open" | "merged" | "closed";
  /** The branch it goes into. */
  readonly base: string;
  /** The last commit GitHub has of it. */
  readonly headSha: string;
  readonly checks: readonly PullCheck[];
  readonly mergeState: MergeState;
}

export type MergeMethod = "merge" | "squash" | "rebase";

export interface GitHubRepository {
  readonly defaultBranch: string;
  /** What the repository allows, the user's usual one first. */
  readonly mergeMethods: readonly MergeMethod[];
}

/** `not-installed` and `signed-out` are about GitHub's command line tool. */
export type GitHubReading =
  | { readonly ok: true; readonly repository: GitHubRepository; readonly pull: PullRequest | null }
  | { readonly ok: false; readonly problem: "not-installed" | "signed-out" }
  | { readonly ok: false; readonly problem: "other"; readonly message: string };

/** What GitHub's answer means for the user, and whether merging is possible. */
export const MERGE_STATES: Readonly<
  Record<MergeState, { readonly canMerge: boolean; readonly meaning: string }>
> = {
  ready: { canMerge: true, meaning: "GitHub says it can be merged." },
  unstable: {
    canMerge: true,
    meaning: "It can be merged, but some checks that aren't required haven't passed.",
  },
  blocked: {
    canMerge: false,
    meaning: "GitHub won't merge it yet. A required check hasn't passed, or a review is missing.",
  },
  behind: { canMerge: false, meaning: "It needs the latest changes of its target branch first." },
  conflict: { canMerge: false, meaning: "It conflicts with its target branch." },
  draft: { canMerge: false, meaning: "It is still a draft." },
  unknown: { canMerge: false, meaning: "GitHub is still working out whether it can be merged." },
};

const OUTCOME_WORDS: readonly (readonly [CheckOutcome, string])[] = [
  ["failed", "failed"],
  ["running", "still running"],
  ["passed", "passed"],
  ["skipped", "skipped"],
];

/** "1 failed, 2 passed", the worst first. */
export function checksSummary(checks: readonly PullCheck[]): string {
  if (checks.length === 0) return "No checks yet";
  return OUTCOME_WORDS.map(([outcome, words]) => {
    const count = checks.filter((check) => check.outcome === outcome).length;
    return count > 0 ? `${count} ${words}` : null;
  })
    .filter((part) => part !== null)
    .join(", ");
}

/** Whether a branch with commits of its own can get a new pull request. */
export function canOpenPull(pull: PullRequest | null, headSha: string): boolean {
  return pull === null || (pull.state !== "open" && pull.headSha !== headSha);
}
