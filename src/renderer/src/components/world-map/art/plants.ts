import { darken, hex, RAMPS, type Color, type Ramp } from "./palette.ts";
import { Pixels } from "./pixels.ts";

const { wood, rock: stone } = RAMPS;

type Clump = readonly [x: number, y: number, radius: number];

const ROUND_CROWNS: readonly (readonly Clump[])[] = [
  [
    [18, 9, 7],
    [10, 12, 6],
    [25, 16, 7],
    [9, 20, 7],
    [17, 24, 7],
    [25, 23, 5],
    [17, 16, 7],
  ],
  [
    [16, 9, 7],
    [9, 14, 7],
    [24, 14, 7],
    [8, 21, 6],
    [25, 21, 6],
    [16, 23, 8],
    [17, 15, 7],
  ],
];

/** Overlapping round clumps of leaves, each with a shaded foot and a lit cap. */
function drawCrown(p: Pixels, clumps: readonly Clump[], [dark, shade, base, light]: Ramp): void {
  for (const [x, y, r] of clumps) p.disc(x, y, r, dark);
  for (const [x, y, r] of clumps) {
    p.disc(x, y, r - 0.6, shade);
    p.disc(x - 0.6, y - 1.2, r - 1.8, base);
    if (r > 3) p.disc(x - r * 0.34, y - r * 0.46, r * 0.36, light);
  }
}

export function roundTree(variant: number, leaves: Ramp): Pixels {
  const p = new Pixels(34, 40);
  p.rect(15, 28, 5, 10, (x) => wood[x < 1 ? 2 : x < 3 ? 1 : 0]);
  p.set(14, 37, wood[1]).set(20, 37, wood[0]);
  drawCrown(p, ROUND_CROWNS[variant % 2] ?? [], leaves);
  return p.outline(darken(leaves[0], 0.55));
}

export function smallTree(_variant: number, leaves: Ramp): Pixels {
  const p = new Pixels(24, 29);
  p.rect(10, 20, 4, 7, (x) => wood[x < 1 ? 2 : 1]);
  const clumps: Clump[] = [
    [12, 7, 5],
    [7, 11, 5],
    [17, 11, 5],
    [8, 17, 4],
    [16, 17, 4],
    [12, 14, 5],
  ];
  drawCrown(p, clumps, leaves);
  return p.outline(darken(leaves[0], 0.55));
}

export function pineTree(variant: number, leaves: Ramp): Pixels {
  const tiers = variant % 2 ? 4 : 3;
  const height = tiers * 8 + 14;
  const p = new Pixels(26, height + 2);
  p.rect(11, height - 7, 4, 7, (x) => wood[x < 1 ? 2 : 1]);
  for (let tier = 0; tier < tiers; tier++) {
    const foot = Math.trunc(height - 6 - tier * 7.6);
    for (let y = 0; y < 12; y++) {
      const half = ((11 - tier * 2.1) * (y + 1)) / 12;
      for (let x = -Math.floor(half); x <= half; x++) {
        const isGap = (x + 20) % 4 < 2;
        if (y === 11 && isGap) continue;
        const isFringe = y > 9 - (isGap ? 1 : 0);
        const shade = isFringe ? 0 : x < -half * 0.35 ? 3 : x < half * 0.3 ? 2 : 1;
        p.set(12.5 + x, foot - 11 + y, leaves[shade]);
      }
    }
  }
  return p.outline(darken(leaves[0], 0.6));
}

const FRONDS = [
  [-15, -3, 9],
  [15, -3, 9],
  [-12, -9, 6],
  [12, -9, 6],
  [-9, 3, 8],
  [9, 3, 8],
  [0, -11, 3],
] as const;

export function palmTree(variant: number): Pixels {
  const leaves = RAMPS.palm;
  const p = new Pixels(38, 42);
  const lean = variant % 2 ? 1 : -1;
  for (let i = 0; i < 26; i++) {
    const x = 19 - lean * 4 + lean * 7 * (i / 26) ** 2;
    for (let j = 0; j < 4; j++) {
      p.set(x + j - 2, 39 - i, wood[i % 5 === 0 ? 0 : j < 1 ? 3 : j < 3 ? 2 : 1]);
    }
  }
  const topX = 19 + lean * 3;
  const topY = 13;
  for (const [reachX, reachY, droop] of FRONDS) {
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = topX + reachX * t;
      const y = topY + reachY * t * 1.4 * (1 - t * 0.5) + droop * t * t;
      const width = Math.sin(Math.min(1, t * 1.15) * 2.75) * 3.2 + 0.6;
      for (let j = 0; j < width; j++) {
        p.set(x, y + j, leaves[j > width - 1.4 ? 0 : j < 1 ? 3 : reachY < 0 ? 2 : 1]);
        if (reachX === 0) p.set(x + j - 1.5, y, leaves[2]);
      }
    }
  }
  p.disc(topX - 2, topY + 3, 1.6, wood[1]).disc(topX + 2, topY + 3, 1.6, wood[2]);
  return p.outline(hex("163f3a"));
}

export function bush(leaves: Ramp, flower?: Color): Pixels {
  const p = new Pixels(20, 14);
  const clumps: Clump[] = [
    [6, 8, 4],
    [14, 8, 4],
    [10, 6, 4.6],
  ];
  drawCrown(p, clumps, leaves);
  for (const [x, y] of [
    [5, 6],
    [10, 4],
    [14, 7],
    [9, 9],
  ] as const) {
    p.set(x, y, flower).set(x + 1, y, flower);
  }
  return p.outline(darken(leaves[0], 0.6));
}

const ROCK_SIZES = [
  [14, 10],
  [20, 14],
  [26, 17],
] as const;

export function rock(size: 0 | 1 | 2): Pixels {
  const [width, height] = ROCK_SIZES[size];
  const p = new Pixels(width + 2, height + 2);
  p.rect(1, 1, width, height, (x, y) => {
    const u = (x - width / 2 + 0.5) / (width / 2);
    const v = y / height;
    const top = 0.12 + Math.abs(u + 0.15) ** 2 * 0.5;
    const isOutside =
      v < top || (Math.abs(u) > 0.86 + v * 0.14 && v < 0.9) || (v > 0.88 && Math.abs(u) > 0.86);
    if (isOutside) return undefined;
    const light = u + 0.55 * v;
    return stone[v > 0.86 ? 0 : light < -0.25 || v < top + 0.16 ? 3 : light < 0.55 ? 2 : 1];
  });
  return p.outline();
}
