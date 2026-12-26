import type { Bitmap, Pixels } from "../art/pixels.ts";
import type { Point } from "./paths.ts";

/** Something standing on the island. */
export interface Thing extends Point {
  readonly sprite: Bitmap;
  readonly shadow: Shadow;
}

/** A building's lies along its foot, `halfWidth` wide; anything else gets an oval. */
export type Shadow =
  | { readonly kind: "none" }
  | { readonly kind: "building"; readonly halfWidth: number }
  | { readonly kind: "oval"; readonly halfWidth: number };

/** Draws each picture once, however often it stands on the island. */
export function pictureBook(): (name: string, draw: () => Pixels) => Pixels {
  const drawn = new Map<string, Pixels>();
  return (name, draw) => {
    const picture = drawn.get(name) ?? draw();
    drawn.set(name, picture);
    return picture;
  };
}

export type Picture = ReturnType<typeof pictureBook>;

export function standing(
  sprite: Pixels,
  x: number,
  y: number,
  halfWidth = sprite.width * 0.36,
): Thing {
  const shadow: Shadow = halfWidth > 0 ? { kind: "oval", halfWidth } : { kind: "none" };
  return { sprite, x: Math.round(x), y: Math.round(y), shadow };
}
