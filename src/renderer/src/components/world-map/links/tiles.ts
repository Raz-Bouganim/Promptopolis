import { Pixels } from "../art/pixels.ts";
import type { Point } from "../island/paths.ts";

const SIZE = 160;

/** A piece of a drawing; `x` and `y` are its top left corner in the sea. */
export interface Tile extends Point {
  readonly picture: Pixels;
}

/**
 * Covers a line with pictures, leaving out the empty sea around it.
 *
 * @param reach - how far from the line anything is drawn
 */
export function tilesAlong(
  line: readonly Point[],
  reach: number,
  draw: (picture: Pixels, corner: Point, isNear: (p: Point) => boolean) => void,
): Tile[] {
  const corners = new Map<string, Point>();
  for (const { x, y } of line) {
    for (const dx of [-reach, reach]) {
      for (const dy of [-reach, reach]) {
        const corner = {
          x: Math.floor((x + dx) / SIZE) * SIZE,
          y: Math.floor((y + dy) / SIZE) * SIZE,
        };
        corners.set(`${corner.x},${corner.y}`, corner);
      }
    }
  }
  return [...corners.values()].map((corner) => {
    const picture = new Pixels(SIZE, SIZE);
    draw(picture, corner, ({ x, y }) => {
      const isBeside = x < corner.x - reach || x > corner.x + SIZE + reach;
      return !isBeside && y >= corner.y - reach && y <= corner.y + SIZE + reach;
    });
    return { ...corner, picture };
  });
}
