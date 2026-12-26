import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Unpushed } from "../core/unpushed.ts";

const TIMEOUT_MS = 5_000;

const run = promisify(execFile);

/** Counts what each project has left to push. Only projects with something to push are listed. */
export async function readUnpushed(projects: readonly string[]): Promise<Unpushed> {
  const counts = await Promise.all(projects.map(async (p) => [p, await countUnpushed(p)] as const));
  return Object.fromEntries(counts.filter(([, count]) => count > 0));
}

/** 0 also when there is no repository, no remote, no commit yet, or git can't read it. */
async function countUnpushed(project: string): Promise<number> {
  if (!existsSync(join(project, ".git"))) return 0;
  try {
    // Without a remote there is nowhere to push, and every commit would count.
    const remoteBranch = await git(project, "for-each-ref", "--count=1", "refs/remotes");
    if (remoteBranch === "") return 0;
    return Number(await git(project, "rev-list", "--count", "HEAD", "--not", "--remotes"));
  } catch {
    return 0;
  }
}

async function git(folder: string, ...args: string[]): Promise<string> {
  const { stdout } = await run("git", ["-C", folder, ...args], { timeout: TIMEOUT_MS });
  return stdout.trim();
}
