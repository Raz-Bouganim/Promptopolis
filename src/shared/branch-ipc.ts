// Finishing a task: committing its work, its pull request and merging that.

import type { PullDraft, WorkBranch } from "../core/branch.ts";
import type { GitHubReading, MergeMethod } from "../core/pull-request.ts";

export type BranchAction = "commit" | "push" | "open" | "merge";

export interface BranchFailure {
  readonly action: BranchAction;
  /** What git or GitHub said. */
  readonly reason: string;
}

export interface BranchReading {
  /** `null` when git can't read the folder. */
  readonly branch: WorkBranch | null;
  /** What is being done to it now, also when another view asked for it. */
  readonly running: BranchAction | null;
  /** The last action, when it failed and nothing was committed since. */
  readonly failure: BranchFailure | null;
}

export interface CommitRequest {
  folder: string;
  message: string;
  paths: string[];
}

export interface OpenPullRequest extends PullDraft {
  folder: string;
  /** The branch it goes into. */
  base: string;
}

export interface MergeRequest {
  folder: string;
  number: number;
  /** The commit the user saw. Nothing newer is merged. */
  headSha: string;
  method: MergeMethod;
}

export const BRANCH_IPC = {
  read: "branch:read",
  readGitHub: "branch:github",
  commit: "branch:commit",
  push: "branch:push",
  openPull: "branch:open-pull",
  merge: "branch:merge",
  /** send: url */
  showPage: "branch:show-page",
} as const;

/** Every folder may be anywhere in the checkout. An action resolves to whether it worked. */
export interface BranchBridge {
  read(folder: string): Promise<BranchReading>;
  /** @param branch - `null` reads only the repository */
  readGitHub(folder: string, branch: string | null): Promise<GitHubReading>;
  commit(req: CommitRequest): Promise<boolean>;
  push(folder: string): Promise<boolean>;
  /** Pushes the branch first. */
  openPull(req: OpenPullRequest): Promise<boolean>;
  merge(req: MergeRequest): Promise<boolean>;
  /** Opens a pull request or a check in the user's browser. Only pages GitHub named. */
  showPage(url: string): void;
}
