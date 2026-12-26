// A free place for a label on the canvas, so no two sit on top of each other.

import type { Point, Rect } from "../island/paths.ts";

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** The box of a label whose bottom middle is at `spot`. */
export function boxAbove(spot: Point, { width, height }: Size): Rect {
  const left = spot.x - width / 2;
  return { left, top: spot.y - height, right: left + width, bottom: spot.y };
}

/**
 * The first of `points` where a label fits, over the point, under it or on it, as the label's
 * bottom middle. `null` when every place is taken.
 */
export function clearSpot(
  points: readonly Point[],
  size: Size,
  taken: readonly Rect[],
): Point | null {
  for (const { x, y } of points) {
    for (const spot of [
      { x, y },
      { x, y: y + size.height },
      { x, y: y + Math.round(size.height / 2) },
    ]) {
      const box = boxAbove(spot, size);
      if (!taken.some((other) => areTouching(box, other))) return spot;
    }
  }
  return null;
}

function areTouching(a: Rect, b: Rect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}
