import { hash } from "../island/noise.ts";
import { EMBER, GLOW, hex, WHITE } from "./palette.ts";
import type { Frame } from "./effects.ts";
import { Pixels } from "./pixels.ts";

const FLAME_YELLOW = hex("ffd257");

/** The fire in the forge's hearth, with sparks above it. */
export function hearthFire(frame: Frame): Pixels {
  const p = new Pixels(19, 17);
  p.rect(0, 8, 19, 9, EMBER);
  p.rect(3, 11 - (frame % 2), 13, 6, FLAME_YELLOW).rect(7, 14, 5, 3, WHITE);
  for (let i = 0; i < 4; i++) {
    p.set(Math.trunc(hash(i, frame, 1) * 18), Math.trunc(hash(i, frame, 2) * 8), FLAME_YELLOW);
  }
  return p;
}

export function litLamp(): Pixels {
  return new Pixels(6, 6).rect(0, 0, 6, 6, GLOW).rect(1, 1, 4, 4, WHITE);
}

export function litLantern(): Pixels {
  return new Pixels(9, 9).rect(0, 0, 9, 9, GLOW).rect(2, 1, 5, 7, WHITE);
}

export function litWindow(): Pixels {
  return new Pixels(9, 8).rect(0, 0, 9, 8, GLOW).rect(4, 0, 1, 8, hex("7c4f3c"));
}

/** Warm light on the library's bookcases. */
export function litShelves(): Pixels {
  const p = new Pixels(16, 17);
  for (let y = 0; y < p.height; y++) {
    for (let x = 0; x < p.width; x++) p.set(x, y, FLAME_YELLOW, 80);
  }
  return p;
}
