import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** @returns `null` for a missing or damaged file */
export function readSavedJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as unknown;
  } catch (error) {
    const isFirstRun = (error as NodeJS.ErrnoException).code === "ENOENT";
    if (!isFirstRun) console.warn(`[main] ignoring unreadable ${file}`, error);
    return null;
  }
}

export function writeSavedJson(file: string, value: unknown): void {
  mkdirSync(dirname(file), { recursive: true });
  // Renamed into place, so a crash can't leave half a file.
  const draft = `${file}.tmp`;
  writeFileSync(draft, JSON.stringify(value, null, 2));
  renameSync(draft, file);
}
