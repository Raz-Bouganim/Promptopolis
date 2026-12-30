// A task's own copy of its project: a git worktree in the folder where Claude Code keeps them.

const COPY_PATH = /^(.+)[/\\]\.claude[/\\]worktrees[/\\][^/\\]+/;

/** What git says about a copy now. */
export interface CopyState {
  /** `null` while it is on no branch. */
  readonly branch: string | null;
  /** Edited, added and deleted files that aren't committed. */
  readonly changedFiles: number;
  /** Commits on no other branch and on no remote. */
  readonly unsavedCommits: number;
  /** Whether its files differ from the project it was made from. */
  readonly hasChanges: boolean;
  /** Files and folders git ignores, which would go with the copy. */
  readonly ignored: readonly string[];
}

/** By path. `null` once a copy is gone; missing when git couldn't read it. */
export type Copies = Readonly<Record<string, CopyState | null>>;

/** `reason` is for the user. */
export type RemoveCopyResult =
  { readonly ok: true } | { readonly ok: false; readonly reason: string };

/** The copy a folder lies in, or `null` when it is in no copy. */
export function copyAround(folder: string): string | null {
  return COPY_PATH.exec(folder)?.[0] ?? null;
}

/** The main checkout that the copy a folder lies in was made from. */
export function originalOf(folder: string): string | null {
  return COPY_PATH.exec(folder)?.[1] ?? null;
}

/** "2 changed files and 1 commit", or `null` when nothing would be lost with the copy. */
export function unsavedWork({ changedFiles, unsavedCommits }: CopyState): string | null {
  const parts = [
    changedFiles > 0 && counted(changedFiles, "changed file"),
    unsavedCommits > 0 && counted(unsavedCommits, "commit"),
  ].filter((part) => part !== false);
  return parts.length > 0 ? parts.join(" and ") : null;
}

function counted(count: number, thing: string): string {
  return `${count} ${thing}${count === 1 ? "" : "s"}`;
}
