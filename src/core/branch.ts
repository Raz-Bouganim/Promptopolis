// A task's branch, as git sees it, on its way to a pull request.

export type FileChange = "new" | "edited" | "deleted" | "conflict";

export interface ChangedFile {
  /** From the root of the checkout. */
  readonly path: string;
  readonly change: FileChange;
}

export interface Commit {
  readonly sha: string;
  readonly subject: string;
  readonly body: string;
}

export interface WorkBranch {
  /** `null` while it is on no branch. */
  readonly name: string | null;
  readonly headSha: string;
  /** Not committed yet. */
  readonly files: readonly ChangedFile[];
  /** Commits the remote's main branch doesn't have, newest first. */
  readonly commits: readonly Commit[];
  /** Commits this branch doesn't have on the remote. */
  readonly unpushed: number;
  /** Without one there is nowhere to push. */
  readonly hasRemote: boolean;
  /** The project's own template for a pull request's description. */
  readonly template: string | null;
}

const CONFLICTS = new Set(["DD", "AU", "UD", "UA", "DU", "AA", "UU"]);

/** @param status - what `git status --porcelain=v1 -z --no-renames` prints */
export function filesFromStatus(status: string): ChangedFile[] {
  const files = new Map<string, FileChange>();
  for (const entry of status.split("\0")) {
    if (entry === "") continue;
    const path = entry.slice(3);
    // A file taken out of git but kept on disk is listed twice.
    files.set(path, files.has(path) ? "edited" : changeOf(entry.slice(0, 2)));
  }
  return [...files].map(([path, change]) => ({ path, change }));
}

function changeOf(code: string): FileChange {
  if (CONFLICTS.has(code)) return "conflict";
  if (code.includes("D")) return "deleted";
  return code === "??" || code.includes("A") ? "new" : "edited";
}

const FIELD_END = "\x1f";

export const COMMIT_FORMAT = "%H%x1f%s%x1f%b";

/** @param log - what `git log -z` prints in `COMMIT_FORMAT` */
export function commitsFromLog(log: string): Commit[] {
  return log
    .split("\0")
    .filter(Boolean)
    .map((entry) => {
      const [sha = "", subject = "", body = ""] = entry.split(FIELD_END);
      return { sha, subject, body: body.trim() };
    });
}

export interface PullDraft {
  readonly title: string;
  readonly body: string;
}

/**
 * What a new pull request says until the user changes it.
 *
 * @param task - what the task is called, for a branch with several commits
 */
export function pullDraft({ commits, template }: WorkBranch, task: string): PullDraft {
  const [latest] = commits;
  if (latest !== undefined && commits.length === 1) {
    return { title: latest.subject, body: template ?? latest.body };
  }
  const subjects = commits.map(({ subject }) => `- ${subject}`).reverse();
  return { title: task, body: template ?? subjects.join("\n") };
}
