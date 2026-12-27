import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Unpushed } from "../core/unpushed.ts";
import { git } from "./git.ts";

/** The branches Claude Code makes for copies. */
const COPY_BRANCHES = "--branches=worktree-*";

/** Counts what each project has left to push, its tasks' copies included. Only projects with something to push are listed. */
export async function readUnpushed(projects: readonly string[]): Promise<Unpushed> {
  const counts = await Promise.all(projects.map(async (p) => [p, await countUnpushed(p)] as const));
  return Object.fromEntries(counts.filter(([, count]) => count > 0));
}

/** 0 also when there is no repository, no remote, no commit yet, or git can't read it. */
async function countUnpushed(project: string): Promise<number> {
  if (!existsSync(join(project, ".git"))) return 0;
  try {
    // Without a remote there is nowhere to push, and every commit would count.
    if ((await git(project, "remote")) === "") return 0;
    const found = await git(
      project,
      ...["rev-list", "--count", "HEAD", COPY_BRANCHES, "--not", "--remotes"],
    );
    return Number(found);
  } catch {
    return 0;
  }
}
