import { RAMPS, WHITE, type Color } from "../art/palette.ts";
import { distanceToLine, type Point } from "../island/paths.ts";
import { tilesAlong, type Tile } from "./tiles.ts";

const HALF_WIDTH = 24;

export interface SandbarPlan {
  /** Its middle, in sea pixels. */
  readonly line: readonly Point[];
  readonly isLand: (p: Point) => boolean;
}

/**
 * A dotted strip where land could rise: sand in the middle, foam along the edges.
 *
 * @param inside - pixels to the edge of the strip, positive inside
 */
export function sandbarColor(inside: number, x: number, y: number): Color | undefined {
  if (inside <= 0) return undefined;
  if (inside < 2) return Math.abs(Math.floor((x + y) / 3)) % 2 === 0 ? WHITE : undefined;
  return inside > 3 && (x + y) % 4 === 0 && (x - y) % 4 === 0 ? RAMPS.sand[2] : undefined;
}

/** Close up it is drawn in pixels twice the size, or it would look like a haze. */
const GRAIN = 2;

/** @param line - in sea pixels */
export function drawSandbar({ line, isLand }: SandbarPlan): Tile[] {
  return tilesAlong(line, HALF_WIDTH, (picture, corner, isNear) => {
    const near = line.filter(isNear);
    for (let row = 0; row < picture.height; row++) {
      for (let column = 0; column < picture.width; column++) {
        const x = corner.x + column;
        const y = corner.y + row;
        const inside = (HALF_WIDTH - distanceToLine(x, y, near)) / GRAIN;
        const color = sandbarColor(inside, Math.floor(x / GRAIN), Math.floor(y / GRAIN));
        if (color && !isLand({ x, y })) picture.set(column, row, color);
      }
    }
  });
}
