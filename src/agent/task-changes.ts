// Reads what a task changed. It leaves the repository as it is: new files are listed in a
// throwaway index, never in the one the agent uses.

import { existsSync } from "node:fs";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  LONG_CHANGE_LINES,
  type Changes,
  type ChangesReading,
  type FileChange,
} from "../core/changes.ts";
import { copyAround } from "../core/copies.ts";
import { forkPoint } from "./fork-point.ts";
import { git, gitOutput } from "./git.ts";
import { isCopy } from "./task-copies.ts";

/** Beyond this many lines together, further files are only shown when asked for. */
const TOTAL_LINES = 12_000;

/** Fixes what the user's own git settings could change about the output. */
const DIFF = [
  ...["-c", "core.quotePath=false", "diff", "--patch", "--numstat", "-z", "--unified=3"],
  ...["--find-renames", "--src-prefix=a/", "--dst-prefix=b/", "--submodule=short"],
  ...["--no-color", "--no-ext-diff", "--no-textconv", "--no-relative", "--ignore-submodules=dirty"],
];

/**
 * @param folder - where the task works
 * @param whole  - paths of long changes to give anyway
 */
export async function readChanges(
  folder: string,
  whole: readonly string[],
): Promise<ChangesReading> {
  const copy = copyAround(folder);
  if (!existsSync(folder)) return { ok: false, reason: "Its folder is gone." };
  if (copy !== null && !isCopy(copy)) {
    return { ok: false, reason: "Its copy is damaged, so git can't read it." };
  }
  try {
    const root = await topFolder(folder);
    if (root === null) {
      return { ok: false, reason: "This project doesn't use git, so there is nothing to compare." };
    }
    const start = await (copy === null ? headCommit(root) : forkPoint(copy));
    const output = await diffFrom(root, start ?? (await emptyTree(root)));
    const files = withoutLongPatches(parseDiff(output), new Set(whole));
    const changes: Changes = { root, isWholeTask: copy !== null, files };
    return { ok: true, changes };
  } catch (error) {
    console.error(`[changes] could not read ${folder}`, error);
    const isTooMuch = (error as NodeJS.ErrnoException).code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER";
    return {
      ok: false,
      reason: isTooMuch ? "There is too much to show here." : "Git couldn't read the changes.",
    };
  }
}

function topFolder(folder: string): Promise<string | null> {
  return git(folder, "rev-parse", "--show-toplevel").catch(() => null);
}

/** @returns `null` before the first commit */
function headCommit(root: string): Promise<string | null> {
  return git(root, "rev-parse", "--verify", "--quiet", "HEAD^{commit}").catch(() => null);
}

function emptyTree(root: string): Promise<string> {
  return git(root, "hash-object", "-t", "tree", "/dev/null");
}

async function diffFrom(root: string, start: string): Promise<string> {
  const index = resolve(root, await git(root, "rev-parse", "--git-path", "index"));
  const scratch = await mkdtemp(join(tmpdir(), "promptopolis-index-"));
  const env = { GIT_INDEX_FILE: join(scratch, "index") };
  try {
    if (existsSync(index)) await copyFile(index, env.GIT_INDEX_FILE);
    await gitOutput(root, ["add", "--intent-to-add", "--", "."], env);
    return await gitOutput(root, [...DIFF, start, "--"], env);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

/** Reads `--numstat -z`, which names the files, and the patches after it, in the same order. */
export function parseDiff(output: string): FileChange[] {
  if (output === "") return [];
  const end = output.indexOf("\0\0");
  const stats = parseStats(output.slice(0, end));
  const patches = splitPatches(output.slice(end + 2));
  if (stats.length !== patches.length) {
    throw new Error(`git named ${stats.length} files but gave ${patches.length} patches`);
  }
  return stats.map((stat, i) => {
    const patch = patches[i] ?? "";
    return { ...stat, isDeleted: /^deleted file mode/m.test(headerOf(patch)), patch };
  });
}

type Stat = Pick<FileChange, "path" | "oldPath" | "added" | "removed">;

function parseStats(list: string): Stat[] {
  const fields = list.split("\0");
  const stats: Stat[] = [];
  for (let i = 0; i < fields.length; i++) {
    const [, added = "", removed = "", name = ""] =
      /^(\d+|-)\t(\d+|-)\t([^]*)$/.exec(fields[i] ?? "") ?? [];
    // A file that moved has an empty name here and both of its paths after it.
    const hasMoved = name === "";
    const oldPath = hasMoved ? (fields[++i] ?? "") : null;
    const path = hasMoved ? (fields[++i] ?? "") : name;
    stats.push({ path, oldPath, added: countIn(added), removed: countIn(removed) });
  }
  return stats;
}

function countIn(field: string): number | null {
  return field === "-" ? null : Number(field);
}

/** Every line of a file starts with a space, a sign or a backslash, so only headers match. */
function splitPatches(text: string): string[] {
  const patches: string[] = [];
  let header = "";
  for (const patch of text.split(/^(?=diff --git )/m)) {
    const ownHeader = patch.slice(0, patch.indexOf("\n"));
    // A file that became a link, or the reverse, is one file in two patches.
    if (ownHeader === header) patches.push(`${patches.pop() ?? ""}${patch}`);
    else patches.push(patch);
    header = ownHeader;
  }
  return patches;
}

function headerOf(patch: string): string {
  const start = patch.search(/^@@ /m);
  return start === -1 ? patch : patch.slice(0, start);
}

function withoutLongPatches(
  files: readonly FileChange[],
  whole: ReadonlySet<string>,
): FileChange[] {
  let total = 0;
  return files.map((file) => {
    const lines = (file.added ?? 0) + (file.removed ?? 0);
    if (whole.has(file.path)) return file;
    if (lines > LONG_CHANGE_LINES || total + lines > TOTAL_LINES) return { ...file, patch: null };
    total += lines;
    return file;
  });
}
