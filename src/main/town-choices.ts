import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Berths } from "../core/berths.ts";
import type { ProjectPair } from "../core/links.ts";
import { NO_CHOICES, type TownChoices } from "../core/town.ts";

/** Reads the saved choices. A missing or damaged file means none were made. */
export function readTownChoices(file: string): TownChoices {
  let saved: unknown;
  try {
    saved = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    const isFirstRun = (error as NodeJS.ErrnoException).code === "ENOENT";
    if (!isFirstRun) console.warn(`[town] ignoring unreadable ${file}`, error);
    return NO_CHOICES;
  }
  const { hidden, added, berths, joined, apart } = (saved ?? {}) as Record<
    keyof TownChoices,
    unknown
  >;
  return {
    hidden: strings(hidden),
    added: strings(added),
    berths: berthNumbers(berths),
    joined: pairs(joined),
    apart: pairs(apart),
  };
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

/** The sea is drawn out to its farthest berth, so a damaged number must not make it endless. */
const BERTH_LIMIT = 1000;

/** Leaves out anything that isn't a berth, and a berth that is already taken. */
function berthNumbers(value: unknown): Berths {
  const berths: Record<string, number> = {};
  const taken = new Set<number>();
  for (const [project, berth] of Object.entries(value ?? {})) {
    if (typeof berth !== "number" || !Number.isInteger(berth)) continue;
    if (berth < 0 || berth >= BERTH_LIMIT) continue;
    if (taken.has(berth)) continue;
    taken.add(berth);
    berths[project] = berth;
  }
  return berths;
}

function pairs(value: unknown): ProjectPair[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): ProjectPair[] => {
    const [a, b, ...rest] = strings(item);
    return a !== undefined && b !== undefined && rest.length === 0 ? [[a, b]] : [];
  });
}
