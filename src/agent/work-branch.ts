// What a task's branch holds. Committing and pushing happen only on the user's click.

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { COMMIT_FORMAT, commitsFromLog, filesFromStatus, type WorkBranch } from "../core/branch.ts";
import { copyAround } from "../core/copies.ts";
import { git } from "./git.ts";
import { runTool, type ToolResult } from "./run-tool.ts";

const REMOTE = "origin";
const COMMITS_SHOWN = 100;

const TEMPLATES = [".github/", "", "docs/"].flatMap((folder) =>
  ["pull_request_template.md", "PULL_REQUEST_TEMPLATE.md"].map((name) => folder + name),
);

/** @throws when git can't read the folder, or it has no commit yet */
export async function readWorkBranch(folder: string): Promise<WorkBranch> {
  const root = await checkoutRoot(folder);
  const [headSha, name, status, remotes, base] = await Promise.all([
    git(root, "rev-parse", "HEAD"),
    git(root, "branch", "--show-current"),
    git(root, "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all"),
    git(root, "remote"),
    remoteBase(root),
  ]);
  const own = [...(base === null ? ["--not", "--remotes"] : ["--not", base]), "--"];
  const pushed = `refs/remotes/${REMOTE}/${name}`;
  const isPushed = name !== "" && (await hasRef(root, pushed));
  const log = ["log", "-z", `--format=${COMMIT_FORMAT}`, `--max-count=${COMMITS_SHOWN}`, "HEAD"];
  return {
    name: name || null,
    headSha,
    files: filesFromStatus(status),
    commits: commitsFromLog(await git(root, ...log, ...own)),
    unpushed: Number(
      await git(
        root,
        ...["rev-list", "--count", "HEAD", ...(isPushed ? ["--not", pushed, "--"] : own)],
      ),
    ),
    hasRemote: remotes.split("\n").includes(REMOTE),
    template: readTemplate(root),
  };
}

/** Commits these files and nothing else, whatever else is changed or staged. */
export async function commitFiles(
  folder: string,
  message: string,
  paths: readonly string[],
): Promise<ToolResult> {
  const root = await checkoutRoot(folder);
  const { files } = await readWorkBranch(root);
  const wanted = files.filter(({ path }) => paths.includes(path));
  if (wanted.length === 0) return refused("These files have no changes any more.");
  if (wanted.some(({ change }) => change === "conflict")) {
    return refused("Some of these files still have conflicts.");
  }
  const added = wanted.filter(({ change }) => change === "new").map(({ path }) => path);
  if (added.length > 0) {
    const adding = await withPaths(root, ["add"], added);
    if (!adding.ok) return adding;
  }
  return withPaths(
    root,
    ["commit", "--only", `--message=${message}`],
    wanted.map(({ path }) => path),
  );
}

/** Pushes the branch the folder is on, never forced. */
export async function pushBranch(folder: string): Promise<ToolResult> {
  const root = await checkoutRoot(folder);
  const name = await git(root, "branch", "--show-current");
  if (name === "") return refused("It is on no branch, so there is nothing to push.");
  const branch = `refs/heads/${name}`;
  return runTool("git", ["push", "--set-upstream", REMOTE, `${branch}:${branch}`], {
    folder: root,
  });
}

/** Brings what git knows about the remote up to date. No branch of the user's moves. */
export async function fetchRemote(folder: string): Promise<void> {
  const fetched = await runTool("git", ["fetch", REMOTE], { folder });
  if (!fetched.ok) console.warn(`[branch] could not fetch in ${folder}`, fetched.message);
}

/** The result of something that wasn't tried. */
export function refused(message: string): ToolResult {
  return { ok: false, exitCode: null, message };
}

function withPaths(
  root: string,
  command: readonly string[],
  paths: readonly string[],
): Promise<ToolResult> {
  return runTool("git", [...command, "--pathspec-from-file=-", "--pathspec-file-nul"], {
    folder: root,
    input: paths.join("\0"),
    // A name such as `[id].ts` is not a pattern.
    env: { GIT_LITERAL_PATHSPECS: "1" },
  });
}

/** @throws when a task's copy is no checkout of its own, and git would answer for the project */
async function checkoutRoot(folder: string): Promise<string> {
  const root = await git(folder, "rev-parse", "--show-toplevel");
  const copy = copyAround(folder);
  if (copy !== null && realpathSync(copy) !== realpathSync(root)) {
    throw new Error(`${copy} is not a copy`);
  }
  return root;
}

/** The remote's main branch, or `null` when git doesn't know it. */
async function remoteBase(root: string): Promise<string | null> {
  for (const name of ["HEAD", "main", "master"]) {
    const ref = `refs/remotes/${REMOTE}/${name}`;
    if (await hasRef(root, ref)) return ref;
  }
  return null;
}

async function hasRef(root: string, ref: string): Promise<boolean> {
  return git(root, "rev-parse", "--verify", "--quiet", ref).then(
    () => true,
    () => false,
  );
}

function readTemplate(root: string): string | null {
  const file = TEMPLATES.map((path) => join(root, path)).find((path) => existsSync(path));
  if (file === undefined) return null;
  try {
    return readFileSync(file, "utf8").trim() || null;
  } catch (error) {
    // Such as a folder with that name, which holds several templates.
    console.warn(`[branch] could not read ${file}`, error);
    return null;
  }
}
