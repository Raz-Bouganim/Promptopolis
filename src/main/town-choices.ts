import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { NO_CHOICES, type TownChoices } from "../core/town.ts";

/** Reads the saved hide/add choices. A missing or damaged file means none were made. */
export function readTownChoices(file: string): TownChoices {
  let saved: unknown;
  try {
    saved = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    const isFirstRun = (error as NodeJS.ErrnoException).code === "ENOENT";
    if (!isFirstRun) console.warn(`[town] ignoring unreadable ${file}`, error);
    return NO_CHOICES;
  }
  const { hidden, added } = (saved ?? {}) as Record<keyof TownChoices, unknown>;
  return { hidden: strings(hidden), added: strings(added) };
}

export function writeTownChoices(file: string, choices: TownChoices): void {
  mkdirSync(dirname(file), { recursive: true });
  // Renamed into place, so a crash can't leave half a file.
  const draft = `${file}.tmp`;
  writeFileSync(draft, JSON.stringify(choices, null, 2));
  renameSync(draft, file);
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}
