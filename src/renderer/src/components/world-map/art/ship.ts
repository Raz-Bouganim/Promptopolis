import { INK, RAMPS } from "./palette.ts";
import { Pixels } from "./pixels.ts";

const { wood, brick, cream, gold } = RAMPS;

/** A small sailing ship, heading right. */
export function ship(): Pixels {
  const p = new Pixels(50, 56);
  for (let y = 0; y < 14; y++) {
    const left = 2 + Math.max(0, y - 4) * 0.9;
    const length = 47 - Math.max(0, y - 3) * 0.9 - left;
    p.rect(left, 38 + y, length, 1, (x) => {
      if (y < 2) return wood[3];
      if (y < 4) return brick[2];
      if (y === 8) return wood[0];
      return wood[x > length * 0.7 ? 1 : 2];
    });
  }
  p.rect(23, 3, 2, 36, (x) => wood[x ? 1 : 3]);
  for (let y = 0; y < 28; y++) {
    const width = 5 + y * 0.5 + Math.sin((y / 28) * 3.1) * 4;
    const isStripe = y > 10 && y < 15;
    p.rect(26, 6 + y, width, 1, (x) => {
      const isShaded = x > width * 0.65;
      if (isStripe) return brick[isShaded ? 1 : 2];
      return cream[isShaded ? 1 : x < 2 ? 2 : 3];
    });
  }
  for (let y = 0; y < 24; y++) {
    const width = 2 + y * 0.62;
    p.rect(22 - width, 11 + y, width, 1, (x) => cream[x < width * 0.35 ? 3 : 2]);
  }
  p.rect(26, 35, 20, 1, wood[1]);
  p.rect(25, 2, 8, 4, (x, y) => (x > 5 && y > 0 && y < 3 ? undefined : gold[y > 2 ? 1 : 2]));
  return p.outline(INK);
}
