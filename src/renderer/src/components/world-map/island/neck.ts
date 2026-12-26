import { smoothNoise } from "./noise.ts";
import { boundsOf, distanceToLine, widened, type Point } from "./paths.ts";

export const OPEN_WATER = -200;

const HALF_WIDTH = 36;
/** How far its coast wanders. */
const WANDER = 22;

/** A strip of land from one island to another with a road along it, in sea pixels. */
export interface Neck {
  readonly road: readonly Point[];
  /** Both islands are. */
  readonly isOvergrown: boolean;
}

/** Beyond this from the road there is only water. */
export const NECK_REACH = HALF_WIDTH + WANDER;

/** Above 0 on the neck. Made from the place in the sea, so every picture of it agrees. */
export function neckLand({ road }: Neck): (x: number, y: number) => number {
  const { left, top, right, bottom } = widened(boundsOf(road), NECK_REACH * 2);
  return (x, y) => {
    if (x < left || x > right || y < top || y > bottom) return OPEN_WATER;
    const wander = (salt: number): number => (smoothNoise(x / 34, y / 34, salt) - 0.5) * WANDER;
    return HALF_WIDTH - distanceToLine(x + wander(11), y + wander(12), road);
  };
}
