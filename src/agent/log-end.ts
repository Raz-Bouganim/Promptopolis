import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import type { PromptopolisEvent } from "../core/events.ts";
import { parseLog } from "../core/log.ts";

const FIRST_READ_BYTES = 64 * 1024;
const NEWLINE = 0x0a;

export interface LogEnd {
  readonly last: PromptopolisEvent | null;
  /** Bytes up to where the last whole line ends. */
  readonly end: number;
}

/** Reads the last whole line of a log, without the rest of a long one. */
export function readLogEnd(path: string): LogEnd {
  const file = openSync(path, "r");
  try {
    const { size } = fstatSync(file);
    for (let length = Math.min(size, FIRST_READ_BYTES); ; length = Math.min(size, length * 4)) {
      const tail = Buffer.alloc(length);
      readSync(file, tail, 0, length, size - length);
      const lineEnd = tail.lastIndexOf(NEWLINE);
      const lineStart = lineEnd > 0 ? tail.lastIndexOf(NEWLINE, lineEnd - 1) : -1;
      const isWhole = lineStart >= 0 || length === size;
      if (!isWhole) continue;
      const line = tail.toString("utf8", lineStart + 1, lineEnd + 1);
      return { last: parseLog(line)[0] ?? null, end: size - length + lineEnd + 1 };
    }
  } finally {
    closeSync(file);
  }
}
