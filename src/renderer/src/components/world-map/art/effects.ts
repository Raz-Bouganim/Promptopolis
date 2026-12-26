import { EMBER, GLOW, hex, RAMPS, RED, WHITE, type Ramp } from "./palette.ts";
import { fromRows, Pixels } from "./pixels.ts";

const FLAMES = [
  [
    "....a.....",
    "...aa..a..",
    "..aab..a..",
    "..abbaaa..",
    ".aabbbba..",
    ".abbccbba.",
    ".abcccbba.",
    "..bcddcb..",
    "...cddc...",
  ],
  [
    ".....a....",
    ".a..aa....",
    ".a..aba...",
    ".aaabba...",
    "..abbbbaa.",
    ".abbccbba.",
    ".abcccbba.",
    "..bcddcb..",
    "...cddc...",
  ],
  [
    "....a.....",
    "....aa..a.",
    "..a.abaa..",
    "..aabbba..",
    ".aabbbba..",
    ".abbcbbba.",
    ".abcccbba.",
    "..bcddcb..",
    "...cddc...",
  ],
  [
    "...a......",
    "...aa.....",
    "..abaa.a..",
    "..abbaaa..",
    "..abbbba..",
    ".abbccbba.",
    ".abbcccba.",
    "..bcddcb..",
    "...cddc...",
  ],
] as const;

export type Frame = 0 | 1 | 2 | 3;

export function flame(frame: Frame): Pixels {
  const colors = { a: RED, b: EMBER, c: hex("ffd257"), d: WHITE };
  const small = fromRows(FLAMES[frame], colors);
  const p = new Pixels(20, 18);
  for (let y = 0; y < p.height; y++) {
    for (let x = 0; x < p.width; x++) {
      const i = ((y >> 1) * small.width + (x >> 1)) * 4;
      const [r = 0, g = 0, b = 0, alpha = 0] = small.data.subarray(i);
      if (alpha > 0) p.set(x, y, [r, g, b]);
    }
  }
  return p;
}

export function flag(frame: Frame, cloth: Ramp): Pixels {
  const p = new Pixels(20, 14);
  for (let x = 0; x < 17; x++) {
    const wave = Math.sin(x * 0.42 - frame * 1.57);
    const drop = Math.round(wave * 1.3 * (x / 16) + 1.4);
    for (let y = 0; y < 9; y++) {
      const isNotch = x > 12 && Math.abs(y - 4) < x - 12;
      if (!isNotch) p.set(1 + x, 1 + y + drop, cloth[y > 6 || wave > 0.6 ? 1 : 2]);
    }
  }
  return p.outline();
}

export const rainCloud = (width: number, height: number): Pixels =>
  cloud(width, height, RAMPS.storm);

export const mistCloud = (width: number, height: number): Pixels =>
  cloud(width, height, RAMPS.mist);

function cloud(width: number, height: number, [dark, shade, base, light]: Ramp): Pixels {
  const p = new Pixels(width, height);
  const puffs = [
    [width * 0.2, height * 0.66, height * 0.26],
    [width * 0.38, height * 0.45, height * 0.36],
    [width * 0.6, height * 0.42, height * 0.38],
    [width * 0.8, height * 0.64, height * 0.27],
    [width * 0.5, height * 0.68, height * 0.27],
  ] as const;
  for (const [x, y, r] of puffs) p.disc(x, y, r * 1.15, dark, r);
  for (const [x, y, r] of puffs) {
    p.disc(x, y - 1, r * 1.1, shade, r - 1).disc(x - 1, y - 2.5, r, base, r * 0.72);
  }
  for (const [x, y, r] of puffs.slice(1, 4)) {
    p.disc(x - r * 0.3, y - r * 0.55, r * 0.4, light, r * 0.22);
  }
  return p;
}

/** The dotted glow around a lit lamp. */
export function lampGlow(): Pixels {
  const p = new Pixels(23, 23);
  for (let y = -11; y <= 11; y++) {
    for (let x = -11; x <= 11; x++) {
      const distance = Math.hypot(x, y);
      const isLit =
        distance < 6 ? (x + y) % 2 !== 0 : distance < 10.5 && x % 3 === 0 && (y + x / 3) % 2 === 0;
      if (isLit) p.set(x + 11, y + 11, GLOW);
    }
  }
  return p;
}

/** The lighthouse beam, pointing right. */
export function lightBeam(): Pixels {
  const p = new Pixels(30, 19);
  for (let x = 0; x < p.width; x++) {
    for (let y = -9; y <= 9; y++) {
      const isLit =
        Math.abs(y) <= 2 + x * 0.24 && (x + y) % 2 !== 0 && (x < 16 || Math.abs(y) % 2 === 0);
      if (isLit) p.set(x, y + 9, GLOW);
    }
  }
  return p;
}

export function smokePuff(radius: number): Pixels {
  const p = new Pixels(radius * 2 + 3, radius * 2 + 3);
  const center = radius + 1;
  for (const [color, r, shift] of [
    [hex("8f98ad"), radius, 0],
    [hex("dfe5e8"), radius - 1, -1],
  ] as const) {
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y + r * 0.5));
      p.rect(center - half + shift, center + y + shift, half * 2 + 1, 1, color);
    }
  }
  return p;
}
