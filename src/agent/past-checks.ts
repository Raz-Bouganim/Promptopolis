import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { mergeChecks, type Checks } from "../core/checks.ts";
import { parseLog } from "../core/log.ts";
import { replay } from "../core/reducer.ts";
import { initialWorld } from "../core/world.ts";

/** Bounds the wait at startup: a long session's log takes about 20 ms. */
const LOG_LIMIT = 40;

/** The last test or build run in each project, from the latest session logs in a folder. */
export async function readPastChecks(logsDir: string): Promise<Checks> {
  let checks: Checks = {};
  for (const path of await latestLogs(logsDir)) {
    try {
      const events = parseLog(await readFile(path, "utf8"));
      checks = mergeChecks(checks, replay(events, initialWorld()).checks);
    } catch (error) {
      console.warn(`[town] skipping unreadable ${path}`, error);
    }
  }
  return checks;
}

async function latestLogs(logsDir: string): Promise<string[]> {
  // The folder doesn't exist until the first agent runs.
  const names = await readdir(logsDir).catch(() => []);
  const logs = await Promise.all(
    names
      .filter((name) => name.endsWith(".ndjson"))
      .map(async (name) => {
        const path = join(logsDir, name);
        return { path, time: (await stat(path)).mtimeMs };
      }),
  );
  return logs
    .sort((a, b) => b.time - a.time)
    .slice(0, LOG_LIMIT)
    .map(({ path }) => path);
}
