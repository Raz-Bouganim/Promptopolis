// The ship's way between islands. Pure.

import { lengthOf, type Point } from "../island/paths.ts";

/** Water the ship keeps out of: an island with its beach and shallows. */
export interface Obstacle {
  readonly center: Point;
  readonly radius: Point;
}

const STEP = 40;
/** Room beside the coast, in art pixels. */
const BERTH_ROOM = 60;
const LONGEST_SEARCH = 20_000;

const NEIGHBORS = [-1, 0, 1].flatMap((dx) =>
  [-1, 0, 1].filter((dy) => dx !== 0 || dy !== 0).map((dy) => ({ dx, dy })),
);

interface Step {
  readonly x: number;
  readonly y: number;
  readonly cost: number;
  readonly from: Step | null;
}

/** A smooth way over open water, or straight there when none is found. */
export function seaRoute(from: Point, to: Point, obstacles: readonly Obstacle[]): Point[] {
  const goal = { x: Math.round(to.x / STEP), y: Math.round(to.y / STEP) };
  const estimate = ({ x, y }: Point): number => Math.hypot(x - goal.x, y - goal.y);
  const isOpen = (x: number, y: number): boolean => {
    const p = { x: x * STEP, y: y * STEP };
    const isMooring = [from, to].some((end) => Math.hypot(end.x - p.x, end.y - p.y) < STEP * 2);
    return isMooring || obstacles.every((o) => !isWithin(p, o));
  };

  const start: Step = {
    x: Math.round(from.x / STEP),
    y: Math.round(from.y / STEP),
    cost: 0,
    from: null,
  };
  const open: Step[] = [start];
  const best = new Map<string, number>([[`${start.x},${start.y}`, 0]]);
  for (let tries = 0; open.length > 0 && tries < LONGEST_SEARCH; tries++) {
    let next = 0;
    open.forEach((s, i) => {
      if (s.cost + estimate(s) < open[next]!.cost + estimate(open[next]!)) next = i;
    });
    const [step] = open.splice(next, 1);
    if (!step) break;
    if (step.x === goal.x && step.y === goal.y) return smooth([from, ...wayTo(step), to]);
    for (const { dx, dy } of NEIGHBORS) {
      const x = step.x + dx;
      const y = step.y + dy;
      const cost = step.cost + Math.hypot(dx, dy);
      if (cost >= (best.get(`${x},${y}`) ?? Infinity) || !isOpen(x, y)) continue;
      best.set(`${x},${y}`, cost);
      open.push({ x, y, cost, from: step });
    }
  }
  return [from, to];
}

/** The point a share (0-1) of the way along a route. */
export function pointAlong(route: readonly Point[], share: number): Point {
  let left = lengthOf(route) * share;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1]!;
    const b = route[i]!;
    const leg = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= leg && leg > 0) {
      return { x: a.x + ((b.x - a.x) * left) / leg, y: a.y + ((b.y - a.y) * left) / leg };
    }
    left -= leg;
  }
  return route.at(-1) ?? { x: 0, y: 0 };
}

function isWithin(p: Point, { center, radius }: Obstacle): boolean {
  const across = (p.x - center.x) / (radius.x + BERTH_ROOM);
  const down = (p.y - center.y) / (radius.y + BERTH_ROOM);
  return across ** 2 + down ** 2 < 1;
}

/** The way to a step, without its first and last cell: the exact ends replace them. */
function wayTo(last: Step): Point[] {
  const way: Point[] = [];
  for (let step = last.from; step?.from; step = step.from) {
    way.unshift({ x: step.x * STEP, y: step.y * STEP });
  }
  return way;
}

/** Cuts the corners off a line, keeping its ends. */
function smooth(line: readonly Point[], rounds = 3): Point[] {
  if (rounds === 0) return [...line];
  const cut = line.slice(1).flatMap((b, i) => {
    const a = line[i]!;
    const at = (t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    return [at(0.25), at(0.75)];
  });
  return smooth([line[0]!, ...cut, line.at(-1)!], rounds - 1);
}
