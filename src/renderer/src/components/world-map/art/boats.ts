import { INK, RAMPS, RED, GLOW, type Color } from "./palette.ts";
import type { Look } from "./people.ts";
import { fromRows, Pixels } from "./pixels.ts";

const { wood, cream } = RAMPS;

/** What flies from the mast. */
export type Signal = "needs-you" | "failed" | null;

export interface BoatLook {
  /** Its agent's. */
  readonly coat: Look["coat"];
  readonly isUnderSail: boolean;
  readonly signal: Signal;
}

const SIGNAL_COLORS: Readonly<Record<NonNullable<Signal>, Color>> = {
  "needs-you": GLOW,
  failed: RED,
};

const MAST = 11;
const DECK = 21;

export function boat({ coat, isUnderSail, signal }: BoatLook): Pixels {
  const p = new Pixels(26, 29);
  for (let y = 0; y < 6; y++) {
    const left = 2 + y * 0.8;
    const length = 22 - y * 1.6;
    p.rect(left, DECK + y, length, 1, (x) => wood[y === 0 ? 3 : x > length * 0.65 ? 1 : 2]);
  }
  p.rect(MAST, 3, 1, DECK - 3, wood[1]);
  if (isUnderSail) {
    for (let y = 0; y < 14; y++) {
      const width = 2 + y * 0.6;
      p.rect(MAST + 1, 5 + y, width, 1, (x) => (x > width * 0.6 ? coat.shade : coat.base));
      p.rect(MAST - Math.ceil(y * 0.5), 5 + y, Math.ceil(y * 0.5), 1, cream[y > 11 ? 1 : 3]);
    }
  } else {
    p.rect(MAST - 1, 17, 11, 1, coat.base).rect(MAST - 1, 18, 11, 1, coat.shade);
  }
  if (signal) p.rect(MAST + 1, 1, 6, 4, SIGNAL_COLORS[signal]);
  return p.outline(INK);
}

const MINI_UNDER_SAIL = ["..oS...", ".oCS...", "oCCSc..", "oCCScc.", "wwwwwww", ".wwwww."];
const MINI_AT_REST = ["...o...", "...o...", "...o...", "..CCCc.", "wwwwwww", ".wwwww."];

/** For the whole sea. */
export function miniBoat({ coat, isUnderSail, signal }: BoatLook): Pixels {
  const colors = { o: INK, S: INK, C: coat.base, c: coat.shade, w: wood[1] };
  const p = fromRows(isUnderSail ? MINI_UNDER_SAIL : MINI_AT_REST, colors);
  const tall = new Pixels(p.width, p.height + 2).stamp(p, 0, 2);
  tall.rect(3, 0, 1, 3, INK);
  if (signal) tall.rect(4, 0, 3, 2, SIGNAL_COLORS[signal]);
  return tall;
}
