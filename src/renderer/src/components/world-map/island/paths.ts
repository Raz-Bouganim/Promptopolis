export interface Point {
  readonly x: number;
  readonly y: number;
}

const STEPS_PER_LEG = 12;

/** A smooth line through every point. */
export function curveThrough(points: readonly Point[]): Point[] {
  const at = (i: number): Point =>
    points[Math.max(0, Math.min(points.length - 1, i))] ?? { x: 0, y: 0 };
  const curve: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    for (let step = 0; step < STEPS_PER_LEG; step++) {
      const t = step / STEPS_PER_LEG;
      const along = (axis: "x" | "y"): number =>
        catmullRom(at(i - 1)[axis], at(i)[axis], at(i + 1)[axis], at(i + 2)[axis], t);
      curve.push({ x: along("x"), y: along("y") });
    }
  }
  return [...curve, at(points.length - 1)];
}

export function distanceToSegment(x: number, y: number, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1);
  const along = Math.max(0, Math.min(1, t));
  return Math.hypot(x - a.x - dx * along, y - a.y - dy * along);
}

export function lengthOf(points: readonly Point[]): number {
  return points.reduce((sum, p, i) => {
    const previous = points[i - 1];
    return previous ? sum + Math.hypot(p.x - previous.x, p.y - previous.y) : sum;
  }, 0);
}

function catmullRom(a: number, b: number, c: number, d: number, t: number): number {
  return (
    0.5 *
    (2 * b +
      (c - a) * t +
      (2 * a - 5 * b + 4 * c - d) * t * t +
      (3 * b - a - 3 * c + d) * t * t * t)
  );
}
