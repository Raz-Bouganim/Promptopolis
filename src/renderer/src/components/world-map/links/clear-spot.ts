// A free place for a label on the canvas, so no two sit on top of each other.

import type { Point, Rect } from "../island/paths.ts";

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** What labels keep to and keep off, in CSS pixels. */
export interface Room {
  readonly canvas: Size;
  readonly taken: readonly Rect[];
}

/** The box of a label whose bottom middle is at `spot`. */
export function boxAbove(spot: Point, { width, height }: Size): Rect {
  const left = spot.x - width / 2;
  return { left, top: spot.y - height, right: left + width, bottom: spot.y };
}

/** Between a label and the edge of the canvas. */
const EDGE_GAP = 6;

/** The place nearest to `spot` where the label is whole on the canvas. */
export function wholeOn(canvas: Size, { x, y }: Point, { width, height }: Size): Point {
  const side = width / 2 + EDGE_GAP;
  return {
    x: Math.max(side, Math.min(canvas.width - side, x)),
    y: Math.max(height + EDGE_GAP, Math.min(canvas.height - EDGE_GAP, y)),
  };
}

/** The first of `spots` for a label's bottom middle that is free, or `null`. */
export function firstFree(
  spots: readonly Point[],
  size: Size,
  { canvas, taken }: Room,
): Point | null {
  const isFree = (spot: Point): boolean => {
    const box = boxAbove(spot, size);
    return !taken.some((other) => areTouching(box, other));
  };
  return spots.map((spot) => wholeOn(canvas, spot, size)).find(isFree) ?? null;
}

/**
 * The first of `points` where a label fits, over the point, under it or on it, as the label's
 * bottom middle. `null` when every place is taken.
 */
export function clearSpot(points: readonly Point[], size: Size, room: Room): Point | null {
  const spots = points.flatMap(({ x, y }) => [
    { x, y },
    { x, y: y + size.height },
    { x, y: y + Math.round(size.height / 2) },
  ]);
  return firstFree(spots, size, room);
}

function areTouching(a: Rect, b: Rect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}
