// A wooden bridge over the water, drawn in pieces so a long one needs little memory.

import { INK, RAMPS, type Color } from "../art/palette.ts";
import { Pixels } from "../art/pixels.ts";
import { post } from "../art/props.ts";
import { resample, type Point } from "../island/paths.ts";
import { tilesAlong, type Tile } from "./tiles.ts";

const { wood, thatch } = RAMPS;

const HALF_WIDTH = 7;
const RAIL = 8;
const RAIL_HEIGHT = 7;
/** How high the deck lies over the water, and how far from its ends it gets there. */
const HEIGHT = 7;
const RAMP = 42;
const POST_SPACING = 16;
const PLANK = 5;
const SPACING = 0.25;
/** How far anything is drawn from the middle line. */
const REACH = 26;
const SHADOW: Color = [16, 52, 84];

interface Step extends Point {
  /** Pixels from the start of the bridge. */
  readonly along: number;
  /** One pixel to its right-hand side. */
  readonly side: Point;
  readonly height: number;
}

/** @param line - the middle of the deck, in sea pixels */
export function drawBridge(line: readonly Point[]): Tile[] {
  const steps = stepsAlong(line);
  const sample = steps.filter((_, i) => i % 32 === 0);
  return tilesAlong(sample, REACH, (picture, corner, isNear) => {
    const near = steps.filter(isNear);
    const at = ({ x, y }: Point): Point => ({
      x: Math.round(x - corner.x),
      y: Math.round(y - corner.y),
    });
    drawShadow(picture, near, at);
    drawDeck(picture, near, at);
    drawRails(picture, near, at);
  });
}

function stepsAlong(line: readonly Point[]): Step[] {
  const points = resample(line, SPACING);
  const length = points.length * SPACING;
  return points.map((p, i) => {
    // Over a few pixels, so the deck's edges don't jitter.
    const before = points[Math.max(0, i - 12)]!;
    const after = points[Math.min(points.length - 1, i + 12)]!;
    const span = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    const along = i * SPACING;
    const ramp = Math.min(1, along / RAMP, Math.max(0, length - along) / RAMP);
    return {
      ...p,
      along,
      side: { x: -(after.y - before.y) / span, y: (after.x - before.x) / span },
      height: Math.round(Math.sin((ramp * Math.PI) / 2) * HEIGHT),
    };
  });
}

type ToPicture = (p: Point) => Point;

function drawShadow(picture: Pixels, steps: readonly Step[], at: ToPicture): void {
  for (const { x, y, side } of steps) {
    for (let across = -HALF_WIDTH; across <= HALF_WIDTH; across += 0.5) {
      const p = at({ x: x + side.x * across + 3, y: y + side.y * across + 5 });
      picture.set(p.x, p.y, SHADOW, 110);
    }
  }
}

function drawDeck(picture: Pixels, steps: readonly Step[], at: ToPicture): void {
  const deck = new Map<string, Point>();
  for (const { x, y, side, height, along } of steps) {
    const isGap = along % PLANK < 1;
    for (let across = -HALF_WIDTH; across <= HALF_WIDTH; across += 0.5) {
      const p = at({ x: x + side.x * across, y: y + side.y * across - height });
      const isShaded = across * (side.y || 1) > HALF_WIDTH / 2;
      picture.set(p.x, p.y, wood[isGap ? 1 : isShaded ? 2 : 3]);
      deck.set(`${p.x},${p.y}`, p);
    }
  }
  for (const { x, y } of deck.values()) {
    for (let below = 1; below <= 3 && !deck.has(`${x},${y + below}`); below++) {
      picture.set(x, y + below, below === 3 ? INK : wood[0]);
    }
  }
}

function drawRails(picture: Pixels, steps: readonly Step[], at: ToPicture): void {
  const wooden = post();
  const parts = steps.flatMap(({ x, y, side, height, along }) =>
    [-RAIL, RAIL].map((across) => {
      const foot = at({ x: x + side.x * across, y: y + side.y * across - height });
      return { ...foot, along };
    }),
  );
  for (const { x, y, along } of parts.sort((a, b) => a.y - b.y)) {
    const toPost = along % POST_SPACING;
    const sag = Math.round(Math.sin((toPost / POST_SPACING) * Math.PI) * 2);
    picture.set(x, y - RAIL_HEIGHT + sag, thatch[3]);
    picture.set(x, y - RAIL_HEIGHT + sag + 1, wood[0]);
    if (toPost < SPACING) picture.stamp(wooden, x - (wooden.width >> 1), y - wooden.height + 2);
  }
}
