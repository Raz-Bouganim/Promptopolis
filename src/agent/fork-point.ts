import { originalOf } from "../core/copies.ts";
import { git } from "./git.ts";

/**
 * The commit a copy's own work starts from: the newest one it shares with the project or with the
 * remote's default branch. Work that was merged into either no longer counts as its own.
 *
 * @returns `null` when it shares none
 */
export async function forkPoint(copy: string): Promise<string | null> {
  const project = originalOf(copy) ?? copy;
  const others = await Promise.all([commitOf(project, "HEAD"), commitOf(copy, "origin/HEAD")]);
  const shared = await Promise.all(
    others.map(async (other) =>
      other === null ? null : git(copy, "merge-base", "HEAD", other).catch(() => null),
    ),
  );
  const starts = shared.filter((commit) => commit !== null);
  const distances = await Promise.all(
    starts.map(async (start) => Number(await git(copy, "rev-list", "--count", `${start}..HEAD`))),
  );
  return starts[distances.indexOf(Math.min(...distances))] ?? null;
}

/** @returns `null` when there is no such commit */
async function commitOf(folder: string, name: string): Promise<string | null> {
  return git(folder, "rev-parse", "--verify", "--quiet", `${name}^{commit}`).catch(() => null);
}
