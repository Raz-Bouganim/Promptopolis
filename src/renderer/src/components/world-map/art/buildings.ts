import { hash } from "../island/noise.ts";
import {
  drawChimney,
  drawDoor,
  drawRoof,
  drawVines,
  drawWall,
  drawWindow,
} from "./building-parts.ts";
import { INK, RAMPS, WHITE, type Color, type Ramp } from "./palette.ts";
import { Pixels } from "./pixels.ts";

const { brick, teal, gold, blue, pink, cream, wood, rock, iron, cliff } = RAMPS;

const BOOK_COLORS: readonly Color[] = [
  brick[2],
  teal[2],
  gold[2],
  blue[2],
  pink[2],
  cream[2],
  brick[1],
];

export function library(roof: Ramp, isOvergrown: boolean): Pixels {
  const p = new Pixels(82, 70);
  drawWall(p, { x: 7, y: 38, width: 68, height: 28 });
  drawBookcase(p, 12);
  drawBookcase(p, 53);
  drawDoor(p, { x: 36, y: 50, width: 10, height: 16 });
  p.rect(5, 64, 72, 4, (x, y) => rock[y === 0 ? 3 : (x + (y > 1 ? 4 : 0)) % 8 === 0 ? 0 : 2]);
  drawRoof(p, { x: 2, y: 16, width: 78, height: 20 }, 14, roof);

  for (let y = 0; y < 24; y++) {
    const half = Math.min(13, y * 0.95 + 1);
    p.rect(Math.trunc(41 - half), 8 + y, Math.trunc(half * 2), 1, (x) =>
      y < 4 || x < 2 || x > half * 2 - 3 ? roof[x < half ? 3 : 1] : cream[2],
    );
  }
  // An open book on the gable.
  p.rect(33, 23, 8, 7, (x, y) =>
    y === 6 || x === 0 ? iron[1] : y % 2 && x > 1 && x < 7 ? cream[1] : WHITE,
  );
  p.rect(41, 23, 8, 7, (x, y) =>
    y === 6 || x === 7 ? iron[1] : y % 2 && x > 0 && x < 6 ? cream[1] : WHITE,
  );
  p.rect(41, 22, 1, 8, iron[1]);
  p.rect(3, 37, 76, 1, roof[0]);
  if (isOvergrown) drawVines(p, 5, 4, 74, 18);
  return p.outline();
}

function drawBookcase(p: Pixels, x: number): void {
  p.rect(x - 1, 42, 18, 19, wood[0]);
  for (let shelf = 0; shelf < 2; shelf++) {
    const foot = 50 + shelf * 9;
    let left = x;
    for (let book = 0; left < x + 16; book++) {
      const width = 2 + (hash(book, shelf, x) > 0.6 ? 1 : 0);
      const height = 6 + Math.trunc(hash(book, shelf, x + 3) * 2);
      const color = BOOK_COLORS[Math.trunc(hash(book, shelf, x + 1) * BOOK_COLORS.length)];
      p.rect(left, foot - height, Math.min(width, x + 16 - left), height, color);
      left += width + (hash(book, shelf, 4) > 0.75 ? 1 : 0);
    }
    p.rect(x - 1, foot, 18, 1, wood[2]);
  }
}

export function forge(roof: Ramp, isOvergrown: boolean): Pixels {
  const p = new Pixels(76, 70);
  p.rect(20, 36, 50, 30, (x, y) => {
    const isJoint = y % 6 === 5 || (x + (Math.trunc(y / 6) % 2) * 5) % 10 === 0;
    return rock[isJoint || y < 3 || x > 45 ? 1 : 2];
  });
  drawRoof(p, { x: 15, y: 16, width: 59, height: 18 }, 9, roof);
  drawChimney(p, { x: 54, y: 2, width: 13, height: 22 });
  p.rect(57, 2, 7, 1, INK);
  drawHearth(p);
  drawDoor(p, { x: 26, y: 51, width: 9, height: 15 });
  drawToolShed(p);
  if (isOvergrown) drawVines(p, 8, 16, 56, 18);
  return p.outline();
}

function drawHearth(p: Pixels): void {
  for (let y = 0; y < 22; y++) {
    for (let x = -13; x < 13; x++) {
      const arch = (x / 13) ** 2 * 8;
      if (y < arch) continue;
      const isStone = y < arch + 3 || Math.abs(x + 0.5) > 10;
      p.set(54.5 + x, 44 + y, isStone ? cliff[(x + y) % 5 === 0 ? 1 : 2] : brick[0]);
    }
  }
  p.rect(46, 62, 17, 4, (x, y) => iron[hash(x >> 1, y >> 1, 3) > 0.5 ? 0 : 1]);
}

function drawToolShed(p: Pixels): void {
  p.rect(2, 36, 20, 4, (x, y) => wood[y === 3 ? 0 : x % 5 === 0 ? 1 : 3]);
  p.rect(3, 40, 2, 26, wood[1]);
  p.rect(6, 45, 13, 1, wood[1]);
  for (const [x, length] of [
    [8, 5],
    [12, 7],
    [16, 4],
  ] as const) {
    p.rect(x, 46, 1, length, wood[2]);
    p.rect(x - 1, 46 + length, 3, 3, iron[2]);
  }
  p.rect(5, 57, 15, 3, (_, y) => wood[y ? 1 : 3]);
  p.rect(7, 60, 2, 6, wood[1]).rect(16, 60, 2, 6, wood[1]);
}

export function lighthouse(roof: Ramp, isOvergrown: boolean): Pixels {
  const p = new Pixels(70, 92);
  drawWall(p, { x: 4, y: 60, width: 38, height: 28 });
  drawRoof(p, { x: 1, y: 42, width: 45, height: 17 }, 7, roof);
  drawDoor(p, { x: 9, y: 72, width: 9, height: 16 });
  drawWindow(p, { x: 26, y: 69, width: 9, height: 8 });

  for (let y = 0; y < 62; y++) {
    const half = 8 + y * 0.075;
    const band = Math.floor(y / 12) % 2 ? brick : cream;
    for (let x = -Math.floor(half); x <= half; x++) {
      p.set(53 + x, 26 + y, band[x > half * 0.35 ? 1 : x < -half * 0.45 ? 3 : 2]);
    }
  }
  p.rect(41, 23, 25, 4, (_, y) => iron[y ? 1 : 3]);
  for (const x of [42, 47, 58, 63]) p.rect(x, 19, 1, 4, iron[1]);
  p.rect(41, 19, 25, 1, iron[2]);
  p.rect(48, 11, 11, 12, (x) => (x === 0 || x === 10 || x === 5 ? iron[1] : cream[1]));
  for (let y = 0; y < 8; y++) p.rect(53 - y, 3 + y, y * 2 + 1, 1, (x) => roof[x < y ? 2 : 1]);
  p.rect(53, 1, 1, 2, gold[2]);
  drawWindow(p, { x: 51, y: 50, width: 4, height: 6 });
  p.rect(49, 75, 8, 13, wood[0]);
  p.rect(50, 76, 6, 12, (x) => wood[x % 3 === 2 ? 1 : 2]);
  if (isOvergrown) drawVines(p, 3, 2, 40, 44);
  return p.outline();
}

export function tent(stripes: Ramp): Pixels {
  const p = new Pixels(36, 30);
  for (let y = 0; y < 26; y++) {
    const half = 1 + y * 0.6;
    p.rect(Math.trunc(18 - half), 3 + y, Math.trunc(half * 2), 1, (x) => {
      const u = (x - half) / half;
      if (Math.abs(x - half) < (y - 9) * 0.32) return INK;
      return (Math.floor((u + 1) * 3) % 2 ? stripes : cream)[u > 0.35 ? 1 : 2];
    });
  }
  return p.rect(17, 1, 2, 3, wood[2]).outline();
}
