import { createPull, mergePull, readGitHub } from "../agent/github.ts";
import type { ToolResult } from "../agent/run-tool.ts";
import {
  commitFiles,
  fetchRemote,
  pushBranch,
  readWorkBranch,
  refused,
} from "../agent/work-branch.ts";
import type { GitHubReading } from "../core/pull-request.ts";
import type {
  BranchAction,
  BranchFailure,
  BranchReading,
  CommitRequest,
  MergeRequest,
  OpenPullRequest,
} from "../shared/branch-ipc.ts";

/** Does one thing at a time in each folder, and remembers it while no view is looking. */
export class BranchWork {
  private readonly running = new Map<string, BranchAction>();
  private readonly failures = new Map<string, BranchFailure & { readonly headSha: string }>();
  private readonly pages = new Set<string>();

  async read(folder: string): Promise<BranchReading> {
    const branch = await readWorkBranch(folder).catch((error: unknown) => {
      console.warn(`[branch] could not read ${folder}`, error);
      return null;
    });
    const failure = this.failures.get(folder);
    // Whatever stood in the way then, the work has moved on.
    if (failure && branch && branch.headSha !== failure.headSha) this.failures.delete(folder);
    const { action, reason } = this.failures.get(folder) ?? {};
    return {
      branch,
      running: this.running.get(folder) ?? null,
      failure: action && reason !== undefined ? { action, reason } : null,
    };
  }

  async readGitHub(folder: string, branch: string | null): Promise<GitHubReading> {
    const reading = await readGitHub(folder, branch);
    if (reading.ok && reading.pull) {
      const { url, checks } = reading.pull;
      for (const page of [url, ...checks.map((check) => check.url)]) {
        if (page !== null) this.pages.add(page);
      }
    }
    return reading;
  }

  /** Whether GitHub named this page, so it is safe to open. */
  isKnownPage(url: string): boolean {
    return this.pages.has(url);
  }

  commit({ folder, message, paths }: CommitRequest): Promise<boolean> {
    return this.act(folder, "commit", () => commitFiles(folder, message, paths));
  }

  push(folder: string): Promise<boolean> {
    return this.act(folder, "push", () => pushBranch(folder));
  }

  openPull({ folder, base, title, body }: OpenPullRequest): Promise<boolean> {
    return this.act(folder, "open", async () => {
      const { name } = await readWorkBranch(folder);
      if (name === null) return refused("It is on no branch.");
      if (name === base) return refused(`It is on ${base} itself, so there is nothing to merge.`);
      const pushed = await pushBranch(folder);
      return pushed.ok ? createPull(folder, name, base, { title, body }) : pushed;
    });
  }

  merge({ folder, number, headSha, method }: MergeRequest): Promise<boolean> {
    return this.act(folder, "merge", async () => {
      const merged = await mergePull(folder, number, headSha, method);
      // Until git knows about the merge, the task still looks like it waits for a review.
      if (merged.ok) await fetchRemote(folder);
      return merged;
    });
  }

  private async act(
    folder: string,
    action: BranchAction,
    run: () => Promise<ToolResult>,
  ): Promise<boolean> {
    if (this.running.has(folder)) return false;
    this.running.set(folder, action);
    this.failures.delete(folder);
    try {
      const result = await run().catch((error: unknown) =>
        refused(error instanceof Error ? error.message : String(error)),
      );
      if (!result.ok) {
        const headSha = (await readWorkBranch(folder).catch(() => null))?.headSha ?? "";
        this.failures.set(folder, { action, reason: result.message, headSha });
      }
      return result.ok;
    } finally {
      this.running.delete(folder);
    }
  }
}
