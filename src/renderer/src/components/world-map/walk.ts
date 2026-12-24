import type { Location } from "../../../../core/events.ts";
import type { Facing } from "./art/people-rows.ts";
import type { IslandLayout } from "./island/layout.ts";
import { lengthOf, type Point } from "./island/paths.ts";

/** Where agents stand at each place, from the place itself. */
const STANDING_SPOTS: Readonly<Record<Location, readonly [Point, Point, Point]>> = {
  library: [
    { x: -10, y: 10 },
    { x: 6, y: 15 },
    { x: -24, y: 12 },
  ],
  forge: [
    { x: 16, y: 10 },
    { x: -10, y: 13 },
    { x: 30, y: 13 },
  ],
  gym: [
    { x: 27, y: 7 },
    { x: -18, y: 7 },
    { x: 6, y: 12 },
  ],
  center: [
    { x: -4, y: 11 },
    { x: -22, y: 13 },
    { x: 6, y: 15 },
  ],
  hall: [
    { x: -19, y: 6 },
    { x: 19, y: 4 },
    { x: -4, y: 20 },
  ],
};

/** How far each further row of agents stands from the one before. */
const ROW_STEP: Point = { x: 7, y: 10 };

const FACING_AT: Readonly<Record<Location, Facing>> = {
  library: "up",
  forge: "up",
  gym: "down",
  center: "down",
  hall: "down",
};

const FIRE_FROM_CAMP: Point = { x: 0, y: 6 };
const FIRE_CLEARANCE: Point = { x: 21, y: 16 };

const MIN_SPEED = 70;
const LONGEST_WALK_SECONDS = 2.6;
const STRIDES_PER_SECOND = 7;

export interface Walker {
  readonly position: Point;
  /** Where the agent is, or is walking to. */
  readonly place: Location;
  readonly slot: number;
  /** What is left to walk; empty once there. */
  readonly route: readonly Point[];
  /** Pixels a second. */
  readonly speed: number;
  readonly facing: Facing;
  /** Sideways pictures face right. */
  readonly isFacingLeft: boolean;
  /** Steps taken on this walk; a fraction is part of a step. */
  readonly strides: number;
}

export function standingSpot({ places }: IslandLayout, place: Location, slot: number): Point {
  const spots = STANDING_SPOTS[place];
  const spot = spots[slot % spots.length] ?? spots[0];
  const row = Math.floor(slot / spots.length);
  return {
    x: places[place].x + spot.x + row * ROW_STEP.x,
    y: places[place].y + spot.y + row * ROW_STEP.y,
  };
}

/** The lowest slot at a place that none of `others` has. */
export function freeSlot(place: Location, others: Iterable<Walker>): number {
  const taken = new Set<number>();
  for (const other of others) if (other.place === place) taken.add(other.slot);
  let slot = 0;
  while (taken.has(slot)) slot++;
  return slot;
}

export function standAt(layout: IslandLayout, place: Location, slot: number): Walker {
  return {
    position: standingSpot(layout, place, slot),
    place,
    slot,
    route: [],
    speed: 0,
    facing: FACING_AT[place],
    isFacingLeft: false,
    strides: 0,
  };
}

/** Sends a walker along the paths, also when it is still on its way somewhere else. */
export function walkTo(
  layout: IslandLayout,
  walker: Walker,
  place: Location,
  slot: number,
): Walker {
  const target = standingSpot(layout, place, slot);
  const legs = [...[...legOf(layout, walker.place)].reverse(), ...legOf(layout, place)];
  const isMoving = walker.route.length > 0;
  const route =
    walker.place === place
      ? [target]
      : [...roundTheFire(layout, isMoving ? fromNearest(legs, walker.position) : legs), target];
  const speed = Math.max(MIN_SPEED, lengthOf([walker.position, ...route]) / LONGEST_WALK_SECONDS);
  return { ...walker, place, slot, route, speed };
}

/** Moves a walker on by `seconds`. */
export function advance(walker: Walker, seconds: number): Walker {
  if (walker.route.length === 0) return walker;
  let { position, facing, isFacingLeft } = walker;
  let left = walker.speed * seconds;
  let done = 0;
  for (const next of walker.route) {
    const dx = next.x - position.x;
    const dy = next.y - position.y;
    const distance = Math.hypot(dx, dy);
    if (Math.abs(dx) > Math.abs(dy) * 0.8) {
      facing = "side";
      isFacingLeft = dx < 0;
    } else if (distance > 0.01) {
      facing = dy < 0 ? "up" : "down";
      isFacingLeft = false;
    }
    if (distance > left) {
      position = {
        x: position.x + (dx / distance) * left,
        y: position.y + (dy / distance) * left,
      };
      break;
    }
    position = next;
    left -= distance;
    done++;
  }
  const route = walker.route.slice(done);
  if (route.length === 0) {
    return {
      ...walker,
      position,
      route,
      facing: FACING_AT[walker.place],
      isFacingLeft: false,
      strides: 0,
    };
  }
  const strides = walker.strides + seconds * STRIDES_PER_SECOND;
  return { ...walker, position, route, facing, isFacingLeft, strides };
}

/** The path from the camp to a place. */
function legOf({ paths }: IslandLayout, place: Location): readonly Point[] {
  return place === "hall" ? [] : paths[place];
}

function fromNearest(line: readonly Point[], { x, y }: Point): readonly Point[] {
  let nearest = 0;
  let shortest = Infinity;
  line.forEach((p, i) => {
    const distance = Math.hypot(p.x - x, p.y - y);
    if (distance < shortest) {
      shortest = distance;
      nearest = i;
    }
  });
  return line.slice(nearest);
}

/** Every path meets at the campfire, so push the points that cross it out to its rim. */
function roundTheFire({ places }: IslandLayout, line: readonly Point[]): Point[] {
  const fire = { x: places.hall.x + FIRE_FROM_CAMP.x, y: places.hall.y + FIRE_FROM_CAMP.y };
  const angleOf = (p: Point): number =>
    Math.atan2((p.y - fire.y) / FIRE_CLEARANCE.y, (p.x - fire.x) / FIRE_CLEARANCE.x);
  const isClear = (p: Point): boolean =>
    Math.hypot((p.x - fire.x) / FIRE_CLEARANCE.x, (p.y - fire.y) / FIRE_CLEARANCE.y) > 1;

  const first = line.findIndex((p) => !isClear(p));
  if (first === -1) return [...line];
  const before = line.slice(0, first);
  const after = line.slice(first).filter(isClear);
  const start = before.at(-1);
  const end = after[0];
  if (!start || !end) return [...before, ...after];

  const from = angleOf(start);
  const turn = shortestTurn(from, angleOf(end));
  const steps = Math.ceil(Math.abs(turn) / 0.35);
  const rim = Array.from({ length: Math.max(0, steps - 1) }, (_, i) => {
    const angle = from + (turn * (i + 1)) / steps;
    return {
      x: fire.x + Math.cos(angle) * FIRE_CLEARANCE.x,
      y: fire.y + Math.sin(angle) * FIRE_CLEARANCE.y,
    };
  });
  return [...before, ...rim, ...after];
}

/** Radians from -PI to PI. */
function shortestTurn(from: number, to: number): number {
  const turn = (to - from + Math.PI * 3) % (Math.PI * 2);
  return turn - Math.PI;
}
