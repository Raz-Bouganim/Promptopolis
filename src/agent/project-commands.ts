import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  commandsFor,
  lockedManager,
  type PackageManager,
  type RunCommand,
} from "../core/run-commands.ts";

/** What can be run in a folder. Only reads files, so nothing of the project runs. */
export function readProjectCommands(folder: string): RunCommand[] {
  const names = readdirSync(folder);
  const packageJson = names.includes("package.json")
    ? readJson(join(folder, "package.json"))
    : null;
  return commandsFor(names, packageJson, managerAround(folder));
}

/** A package inside a larger repository has its lock file at the top. */
function managerAround(folder: string): PackageManager | null {
  for (let dir = folder; ; dir = dirname(dir)) {
    const manager = lockedManager(namesIn(dir));
    const isTop = existsSync(join(dir, ".git")) || dirname(dir) === dir;
    if (manager !== null || isTop) return manager;
  }
}

function namesIn(folder: string): string[] {
  try {
    return readdirSync(folder);
  } catch {
    // A folder around the project can be closed to the user.
    return [];
  }
}

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as unknown;
  } catch (error) {
    // Half-written by an agent, or broken. The next reading may do better.
    console.warn(`[run] could not read ${file}`, error);
    return null;
  }
}
