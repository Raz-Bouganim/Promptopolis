export type Color = readonly [red: number, green: number, blue: number];

/** Dark, shade, base, light. */
export type Ramp = readonly [Color, Color, Color, Color];

export function hex(code: string): Color {
  const channel = (i: number): number => parseInt(code.slice(i, i + 2), 16);
  return [channel(0), channel(2), channel(4)];
}

/** `share` 0-1 of the color's brightness. */
export function darken([r, g, b]: Color, share: number): Color {
  return [Math.round(r * share), Math.round(g * share), Math.round(b * share)];
}

/** `share` 0-1 of `b` in the mix. */
export function blend(a: Color, b: Color, share: number): Color {
  const mix = (x: number, y: number): number => Math.round(x + (y - x) * share);
  return [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])];
}

const ramp = (dark: string, shade: string, base: string, light: string): Ramp => [
  hex(dark),
  hex(shade),
  hex(base),
  hex(light),
];

export const INK = hex("2b2438");
export const WHITE = hex("fffaea");
export const RED = hex("d94b45");
export const EMBER = hex("f58b3c");
export const GLOW = hex("ffe27a");

export const RAMPS = {
  grass: ramp("2f6b46", "4c9150", "6db455", "93d160"),
  oldGrass: ramp("25564a", "3f7a50", "5f9a55", "6f9f57"),
  sand: ramp("b98a58", "ddb878", "f2d898", "fdeebd"),
  dirt: ramp("8f6844", "bb905c", "d9b27a", "ecd09a"),
  cliff: ramp("5a3f45", "87604f", "b58663", "d9b183"),
  rock: ramp("4a4a62", "74768c", "a3a6b4", "d3d5d8"),
  wood: ramp("4d3038", "7c4f3c", "ab7548", "d6a266"),
  leaf: ramp("1f4f45", "2f7a4b", "55a550", "9ad45f"),
  pine: ramp("1c3f4a", "27625a", "3f8b62", "7cbf6c"),
  bloom: ramp("8a3d66", "c9688f", "f09db0", "ffd6cf"),
  gold: ramp("8a4a2c", "c97a2e", "efb13c", "ffe27a"),
  palm: ramp("1f5a48", "2f8a4f", "62b84f", "b2e063"),
  dark: ramp("1a3a3e", "25564a", "3f7a50", "6f9f57"),
  teal: ramp("1d4a5a", "2b7480", "48a39c", "8fd6bd"),
  brick: ramp("6e2a38", "a8403c", "d96a4a", "f7a56c"),
  blue: ramp("2c3a6b", "41609f", "6594d0", "a6cbee"),
  thatch: ramp("7a5230", "b5873f", "dcb45a", "f7de8c"),
  pink: ramp("8a3f6e", "c4668f", "ea96ab", "ffcfca"),
  cream: ramp("a08a78", "d8c39a", "f6e8c4", "fffaea"),
  iron: ramp("2c2e44", "4d5270", "7f869c", "c3c9d0"),
  mist: ramp("9fc3cf", "c4dde2", "e6f3f1", "ffffff"),
  storm: ramp("3f4a66", "5d6b86", "8493a8", "b4c0cc"),
} as const satisfies Record<string, Ramp>;

export type RampName = keyof typeof RAMPS;
