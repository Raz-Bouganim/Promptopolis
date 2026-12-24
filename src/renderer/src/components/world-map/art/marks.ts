import type { AgentStatus } from "../../../../../core/world.ts";
import { GLOW, hex, INK, WHITE, type Color } from "./palette.ts";
import { Pixels } from "./pixels.ts";

interface Mark {
  readonly paper: Color;
  readonly ink: Color;
  readonly rows: readonly string[];
}

const DOTS: Mark = { paper: WHITE, ink: INK, rows: ["1.1.1"] };

const MARKS: Readonly<Partial<Record<AgentStatus, Mark>>> = {
  blocked: { paper: GLOW, ink: INK, rows: ["1", "1", "1", ".", "1"] },
  erroring: { paper: hex("e0503f"), ink: hex("ffffff"), rows: ["1.1", ".1.", "1.1"] },
  spawning: DOTS,
  thinking: DOTS,
  waiting: { paper: WHITE, ink: INK, rows: ["11111", ".1.1.", "..1..", ".111.", "11111"] },
  idle: { paper: WHITE, ink: INK, rows: ["111", "..1", ".1.", "1..", "111"] },
};

/** The speech mark above an agent's head; none while it works. */
export function statusMark(status: AgentStatus): Pixels | null {
  const mark = MARKS[status];
  if (!mark) return null;
  const p = new Pixels(13, 14);
  p.rect(1, 0, 11, 11, INK).rect(0, 1, 13, 9, INK).rect(5, 11, 3, 2, INK).rect(6, 13, 1, 1, INK);
  p.rect(2, 1, 9, 9, mark.paper).rect(1, 2, 11, 7, mark.paper).rect(6, 10, 1, 2, mark.paper);
  const left = 6 - ((mark.rows[0]?.length ?? 0) >> 1);
  const top = 5 - (mark.rows.length >> 1);
  mark.rows.forEach((row, y) =>
    [...row].forEach((dot, x) => p.set(left + x, top + y, dot === "1" ? mark.ink : undefined)),
  );
  return p;
}
