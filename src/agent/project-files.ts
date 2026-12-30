import { readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { git } from "./git.ts";

/** Bounds the walk through a folder without git, such as a whole home folder. */
const MAX_WALKED = 20_000;

/**
 * The files in a folder, without what git ignores.
 *
 * @param onlyCommitted - leaves out files git doesn't track yet
 * @returns paths relative to the folder, with `/`
 */
export async function projectFiles(folder: string, onlyCommitted = false): Promise<string[]> {
  const others = onlyCommitted ? [] : ["--others", "--exclude-standard"];
  try {
    const listed = await git(folder, "ls-files", "-z", "--cached", ...others);
    return [...new Set(listed.split("\0").filter(Boolean))];
  } catch {
    // Not a repository.
    return walk(folder);
  }
}

async function walk(folder: string): Promise<string[]> {
  const files: string[] = [];
  const waiting = [folder];
  for (let dir = waiting.shift(); dir !== undefined; dir = waiting.shift()) {
    // A folder the user may not open has nothing to offer.
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) waiting.push(path);
      else files.push(relative(folder, path).replaceAll("\\", "/"));
      if (files.length >= MAX_WALKED) return files;
    }
  }
  return files;
}
