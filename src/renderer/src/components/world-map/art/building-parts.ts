import { hash } from "../island/noise.ts";
import { RAMPS, type Ramp } from "./palette.ts";
import type { Pixels } from "./pixels.ts";

const { wood, cream, teal, gold, leaf, rock } = RAMPS;

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** `inset`: how much narrower the top is than the foot, on each side. */
export function drawRoof(p: Pixels, box: Box, inset: number, tiles: Ramp): void {
  const { x, y, width, height } = box;
  for (let j = 0; j < height; j++) {
    const edge = Math.round(inset * (1 - j / (height - 1)));
    const row = j % 5;
    for (let i = edge; i < width - edge; i++) {
      const column = (i + (Math.floor(j / 5) % 2) * 4) % 8;
      let shade = row === 4 ? 1 : row === 0 ? 3 : 2;
      if (row === 3 && column === 0) shade = 1;
      if (i >= width - edge - 4) shade = Math.max(0, shade - 1);
      if (j === 0) shade = 3;
      p.set(x + i, y + j, tiles[shade]);
    }
  }
  p.rect(x, y + height, width, 2, (_, j) => tiles[j ? 0 : 1]);
}

export function drawWall(p: Pixels, { x, y, width, height }: Box): void {
  p.rect(x, y, width, height, (i, j) => cream[j < 3 || i > width - 5 ? 1 : 2]);
}

export function drawDoor(p: Pixels, { x, y, width, height }: Box): void {
  p.rect(x - 1, y + 2, width + 2, height - 2, wood[0]);
  p.rect(x, y, width, 2, wood[0]);
  p.rect(x, y + 2, width, height - 2, (i) => wood[i % 4 === 3 ? 1 : 2]);
  p.rect(x + 1, y + 1, width - 2, 1, wood[2]);
  p.rect(x + width - 3, y + height / 2, 2, 2, gold[3]);
}

export function drawWindow(p: Pixels, { x, y, width, height }: Box): void {
  p.rect(x - 1, y - 1, width + 2, height + 2, wood[1]);
  p.rect(x, y, width, height, (i, j) => teal[i + j < width * 0.6 ? 2 : 1]);
  p.rect(x + (width >> 1), y, 1, height, wood[1]);
  p.rect(x - 2, y + height + 1, width + 4, 1, wood[3]);
}

export function drawChimney(p: Pixels, { x, y, width, height }: Box): void {
  p.rect(x, y, width, height, (i, j) => {
    if (j < 3) return rock[3];
    const isJoint = j % 5 === 4 || (i + (Math.trunc(j / 5) % 2) * 4) % 7 === 0;
    return rock[isJoint || i > 9 ? 1 : 2];
  });
}

/** Ivy over whatever is already drawn, for a building nobody has used in a long time. */
export function drawVines(p: Pixels, salt: number, x: number, width: number, top: number): void {
  for (let i = 0; i < 9; i++) {
    const stem = x + Math.trunc(hash(i, 1, salt) * width);
    const length = 8 + hash(i, 2, salt) * 18;
    for (let j = 0; j < length; j++) {
      if (!p.isFilled(stem, top + j)) continue;
      p.set(stem, top + j, leaf[j % 3 ? 1 : 2]);
      if (j % 3 === 1) p.set(stem + (j % 2 ? 1 : -1), top + j, leaf[2]);
    }
  }
}
