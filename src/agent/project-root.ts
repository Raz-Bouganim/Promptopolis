import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/**
 * The project a folder belongs to: its repository's main checkout, so subfolders and
 * worktrees share one building.
 *
 * @returns the folder itself when it isn't in a repository
 */
export function projectRoot(folder: string): string {
  const start = resolve(folder);
  for (let dir = start; ; dir = dirname(dir)) {
    const git = join(dir, ".git");
    if (existsSync(git)) return mainCheckout(git) ?? dir;
    if (dirname(dir) === dir) return start;
  }
}

/** In a worktree `.git` is a file that points into the main checkout. */
function mainCheckout(git: string): string | null {
  let pointer: string;
  try {
    if (statSync(git).isDirectory()) return null;
    pointer = readFileSync(git, "utf8");
  } catch {
    // One unreadable repository shouldn't cost the user the rest of the town.
    return null;
  }
  const target = /^gitdir:\s*(.+)$/m.exec(pointer)?.[1];
  if (!target) return null;
  const main = /^(.+)[/\\]\.git[/\\]worktrees[/\\][^/\\]+$/.exec(
    resolve(dirname(git), target),
  )?.[1];
  return main !== undefined && existsSync(main) ? main : null;
}
