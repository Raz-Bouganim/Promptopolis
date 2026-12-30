import { readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import type { SavedLogs } from "../core/saved-logs.ts";
import { LOG_EXTENSION } from "./open-sessions.ts";

type IsNeeded = (logPath: string) => boolean;

/** How much the logs take up that nothing needs any more. */
export async function measureLogs(logsDir: string, isNeeded: IsNeeded): Promise<SavedLogs> {
  const paths = await unneededLogs(logsDir, isNeeded);
  const sizes = await Promise.all(paths.map(async (path) => (await stat(path)).size));
  return { sessions: sizes.length, bytes: sizes.reduce((sum, size) => sum + size, 0) };
}

/**
 * Deletes every session log in a folder except the ones that are still needed.
 *
 * @returns the paths that are gone
 */
export async function deleteLogs(logsDir: string, isNeeded: IsNeeded): Promise<string[]> {
  const paths = await unneededLogs(logsDir, isNeeded);
  await Promise.all(paths.map((path) => rm(path, { force: true })));
  return paths;
}

async function unneededLogs(logsDir: string, isNeeded: IsNeeded): Promise<string[]> {
  // The folder doesn't exist until the first agent runs.
  const names = await readdir(logsDir).catch(() => []);
  // Asked after the listing: a session can start while the folder is read.
  return names
    .filter((name) => name.endsWith(LOG_EXTENSION))
    .map((name) => join(logsDir, name))
    .filter((path) => !isNeeded(path));
}
