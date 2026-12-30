import { originalOf } from "../core/copies.ts";
import { git } from "./git.ts";

/**
 * The commit a copy's own work starts from: the newest one it shares with the project or with the
 * remote's default branch. Work that was merged into either, also as one new commit, no longer
 * counts as its own.
 *
 * @returns `null` when it shares none
 */
export async function forkPoint(copy: string): Promise<string | null> {
  const project = originalOf(copy) ?? copy;
  const others = await Promise.all([commitOf(project, "HEAD"), commitOf(copy, "origin/HEAD")]);
  const shared = await Promise.all(
    others.map(async (other) => {
      if (other === null) return null;
      if (await holdsWorkOf(copy, other)) return commitOf(copy, "HEAD");
      return git(copy, "merge-base", "HEAD", other).catch(() => null);
    }),
  );
  const starts = shared.filter((commit) => commit !== null);
  const distances = await Promise.all(
    starts.map(async (start) => Number(await git(copy, "rev-list", "--count", `${start}..HEAD`))),
  );
  return starts[distances.indexOf(Math.min(...distances))] ?? null;
}

/** Whether merging the copy's commits into another commit would change nothing there. */
async function holdsWorkOf(copy: string, other: string): Promise<boolean> {
  // It fails on a conflict, and in a git older than 2.38.
  const merged = await git(copy, "merge-tree", "--write-tree", other, "HEAD").catch(() => null);
  return merged !== null && merged === (await git(copy, "rev-parse", `${other}^{tree}`));
}

/** @returns `null` when there is no such commit */
async function commitOf(folder: string, name: string): Promise<string | null> {
  return git(folder, "rev-parse", "--verify", "--quiet", `${name}^{commit}`).catch(() => null);
}
