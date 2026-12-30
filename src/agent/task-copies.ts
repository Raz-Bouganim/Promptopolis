// The copies tasks work in. Claude Code makes them (`--worktree`); this prepares a project for
// them, reads them, and removes one only when nothing in it would be lost.

import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  copyAround,
  originalOf,
  unsavedWork,
  type Copies,
  type CopyState,
  type RemoveCopyResult,
} from "../core/copies.ts";
import { forkPoint } from "./fork-point.ts";
import { git } from "./git.ts";

const COPIES_FOLDER = ".claude/worktrees/";
/** Overrides a user setting that hides new files, which must count as unsaved work. */
const SHOW_NEW_FILES = ["-c", "status.showUntrackedFiles=normal"];

/** Whether Claude Code can make a copy: only from a repository with a commit. */
export async function canBeCopied(folder: string): Promise<boolean> {
  return git(folder, "rev-parse", "--verify", "--quiet", "HEAD^{commit}").then(
    () => true,
    () => false,
  );
}

/** Keeps the copies out of `git add` in the project, in the user's own exclude file. */
export async function hideCopiesFromGit(project: string): Promise<void> {
  const isIgnored = await git(project, "check-ignore", "-q", `${COPIES_FOLDER}any`).then(
    () => true,
    () => false,
  );
  if (isIgnored) return;
  const file = resolve(project, await git(project, "rev-parse", "--git-path", "info/exclude"));
  await mkdir(dirname(file), { recursive: true });
  await appendFile(file, `\n${COPIES_FOLDER}\n`);
}

export async function readCopies(paths: readonly string[]): Promise<Copies> {
  const read = await Promise.all(
    paths.map(async (path) => [path, await readCopy(path).catch(() => undefined)] as const),
  );
  return Object.fromEntries(
    read.flatMap(([path, state]) => (state === undefined ? [] : [[path, state]])),
  );
}

/** Whether git answers for a folder as a copy. Without its own `.git`, it means the project around it. */
export function isCopy(path: string): boolean {
  return copyAround(path) === path && existsSync(resolve(path, ".git"));
}

/** @returns `null` when the copy is gone */
async function readCopy(path: string): Promise<CopyState | null> {
  if (!existsSync(path)) return null;
  if (!isCopy(path)) throw new Error(`${path} is not a copy`);
  const status = await git(path, ...SHOW_NEW_FILES, "status", "--porcelain", "--ignored");
  const lines = status.split("\n").filter(Boolean);
  const branch = (await git(path, "branch", "--show-current")) || null;
  const others = branch === null ? [] : [`--exclude=${branch}`];
  const unsaved = ["rev-list", "--count", "HEAD", "--not", ...others, "--branches", "--remotes"];
  const changedFiles = lines.filter((line) => !line.startsWith("!!")).length;
  return {
    branch,
    changedFiles,
    unsavedCommits: Number(await git(path, ...unsaved)),
    hasChanges: changedFiles > 0 || (await hasOwnFiles(path)),
    ignored: lines.filter((line) => line.startsWith("!!")).map((line) => line.slice(3)),
  };
}

/** Whether what a copy has committed differs from where it started. */
async function hasOwnFiles(path: string): Promise<boolean> {
  const start = await forkPoint(path);
  if (start === null) return true;
  const [now, before] = await Promise.all(
    ["HEAD", start].map((commit) => git(path, "rev-parse", `${commit}^{tree}`)),
  );
  return now !== before;
}

/** Removes a copy with no unsaved work, and its branch when another one holds its commits. */
export async function removeCopy(path: string): Promise<RemoveCopyResult> {
  const project = originalOf(path);
  if (project === null || copyAround(path) !== path) {
    return { ok: false, reason: "That folder isn't a task's copy." };
  }
  try {
    const state = await readCopy(path);
    if (state === null) return { ok: true };
    const unsaved = unsavedWork(state);
    if (unsaved) return { ok: false, reason: `It still holds ${unsaved}.` };
    if (!(await releaseLock(path))) {
      return { ok: false, reason: "Claude Code is still using it. Try again in a moment." };
    }
    // Without `--force`, git checks for unsaved files once more.
    await git(project, ...SHOW_NEW_FILES, "worktree", "remove", path);
    if (state.branch !== null) await dropMergedBranch(project, state.branch);
    return { ok: true };
  } catch (error) {
    console.error(`[copies] could not remove ${path}`, error);
    return { ok: false, reason: "Git couldn't remove it, so it was kept." };
  }
}

/** `-d` refuses while the branch has commits its remote or the project doesn't. */
async function dropMergedBranch(project: string, branch: string): Promise<void> {
  await git(project, "branch", "-d", branch).catch(() => undefined);
}

/**
 * Claude Code locks a copy it makes and leaves the lock behind when its session ends.
 *
 * @returns false while the lock is somebody's
 */
async function releaseLock(path: string): Promise<boolean> {
  const lock = resolve(path, await git(path, "rev-parse", "--git-path", "locked"));
  const reason = await readFile(lock, "utf8").catch(() => null);
  if (reason === null) return true;
  const holder = /^claude (?:session|agent) .*\(pid (\d+)/.exec(reason)?.[1];
  if (holder === undefined || isRunning(Number(holder))) return false;
  await git(path, "worktree", "unlock", path);
  return true;
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH";
  }
}
