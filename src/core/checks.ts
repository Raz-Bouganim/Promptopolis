// The last test or build run in each project. A verdict is kept only when the command's exit
// code can speak for the check: `npm test | tail` exits with tail's.

import { roomForCommand, withoutLiterals } from "./bash-rooms.ts";

export interface CheckRun {
  readonly command: string;
  /** `null` when it ran but how it went can't be told. */
  readonly ok: boolean | null;
  /** ISO-8601. */
  readonly at: string;
}

/** By project path. */
export type Checks = Readonly<Record<string, CheckRun>>;

/** From here up, exit codes mean the command timed out, wasn't found or was killed. */
const FIRST_NON_VERDICT_CODE = 124;

const NEUTRAL = /^\s*(?:cd|export|set|source|\.)(?:\s|$)/;

/**
 * What a finished shell command says about the project's tests or build.
 *
 * @param exitCode - `null` when it isn't known, such as for a command left in the background
 * @returns whether the check passed, `null` when that can't be told, or `undefined` when the
 *          command runs no check
 */
export function checkOutcome(command: string, exitCode: number | null): boolean | null | undefined {
  const text = withoutLiterals(command.replace(/\\\n/g, " ")).trim();
  const steps = text.split(/\|\||&&|[|;&\n]/);
  if (!steps.some(isCheck)) return undefined;
  if (exitCode === null || exitCode >= FIRST_NON_VERDICT_CODE) return null;

  const isPlainChain =
    !/[|;\n]|^\s*!|&&\s*!/.test(text) && !text.replaceAll("&&", "").includes("&");
  if (!isPlainChain) return null;
  if (exitCode === 0) return true;
  // Any step may be the one that failed.
  return steps.every((step) => isCheck(step) || NEUTRAL.test(step)) ? false : null;
}

function isCheck(command: string): boolean {
  return roomForCommand(command) === "gym";
}

/** Adds one run, unless a newer one is known. Logs of different agents replay out of order. */
export function withCheck(checks: Checks, project: string, run: CheckRun): Checks {
  const held = checks[project];
  return held && held.at > run.at ? checks : { ...checks, [project]: run };
}

export function mergeChecks(a: Checks, b: Checks): Checks {
  return Object.entries(b).reduce((all, [project, run]) => withCheck(all, project, run), a);
}
