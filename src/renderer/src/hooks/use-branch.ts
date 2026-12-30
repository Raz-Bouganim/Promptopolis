import { useEffect, useState } from "react";
import type { PullDraft, WorkBranch } from "../../../core/branch.ts";
import type { GitHubReading, MergeMethod, PullRequest } from "../../../core/pull-request.ts";
import type { BranchAction, BranchFailure, BranchReading } from "../../../shared/branch-ipc.ts";
import { pollWhileVisible } from "../poll-while-visible.ts";

const GIT_PAUSE_MS = 5_000;
/** Each reading asks GitHub twice, out of 5000 an hour. */
const GITHUB_PAUSE_MS = 15_000;

interface GitHubAnswer {
  /** The branch that was asked about. */
  readonly name: string | null;
  readonly reading: GitHubReading;
}

const UNCLEAR: GitHubReading = {
  ok: false,
  problem: "other",
  message: "GitHub's answer is unclear.",
};

/** Every action resolves to whether it worked; `failure` says why not. */
export interface BranchModel {
  /** `undefined` until the first reading, `null` when git can't read it. */
  readonly branch: WorkBranch | null | undefined;
  /** `null` until GitHub answers. */
  readonly gitHub: GitHubReading | null;
  readonly running: BranchAction | null;
  readonly failure: BranchFailure | null;
  commit: (message: string, paths: string[]) => Promise<boolean>;
  push: () => Promise<boolean>;
  openPull: (draft: PullDraft, base: string) => Promise<boolean>;
  merge: (pull: PullRequest, method: MergeMethod) => Promise<boolean>;
}

/** The branch a folder is on and its pull request, read again after every action. */
export function useBranch(folder: string): BranchModel {
  const [reading, setReading] = useState<BranchReading | null>(null);
  const [answer, setAnswer] = useState<GitHubAnswer | null>(null);
  const [asked, setAsked] = useState<BranchAction | null>(null);
  const [actionsDone, setActionsDone] = useState(0);
  const branch = reading?.branch;
  const name = branch?.name ?? null;
  const hasRemote = branch?.hasRemote ?? false;

  useEffect(() => {
    if (!window.promptopolis) return;
    return pollWhileVisible(
      () => window.promptopolis.branch.read(folder),
      (next) => setReading(next ?? { branch: null, running: null, failure: null }),
      GIT_PAUSE_MS,
    );
  }, [folder, actionsDone]);

  useEffect(() => {
    if (!hasRemote) return;
    return pollWhileVisible(
      () => window.promptopolis.branch.readGitHub(folder, name),
      (reading) => setAnswer({ name, reading: reading ?? UNCLEAR }),
      GITHUB_PAUSE_MS,
    );
  }, [folder, name, hasRemote, actionsDone]);

  const { branch: bridge } = window.promptopolis ?? {};
  const act = async (action: BranchAction, run: () => Promise<boolean>): Promise<boolean> => {
    setAsked(action);
    try {
      const isDone = await run();
      // Before the buttons work again, so none acts on what was true before.
      setReading(await bridge.read(folder));
      if (action !== "commit") {
        const reading = await bridge.readGitHub(folder, name).catch(() => UNCLEAR);
        setAnswer({ name, reading });
      }
      return isDone;
    } finally {
      setAsked(null);
      setActionsDone((count) => count + 1);
    }
  };

  return {
    branch,
    gitHub: answer?.name === name ? answer.reading : null,
    running: asked ?? reading?.running ?? null,
    failure: asked === null ? (reading?.failure ?? null) : null,
    commit: (message, paths) => act("commit", () => bridge.commit({ folder, message, paths })),
    push: () => act("push", () => bridge.push(folder)),
    openPull: (draft, base) => act("open", () => bridge.openPull({ folder, base, ...draft })),
    merge: ({ number, headSha }, method) =>
      act("merge", () => bridge.merge({ folder, number, headSha, method })),
  };
}
