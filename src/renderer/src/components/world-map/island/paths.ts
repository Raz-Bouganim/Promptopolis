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
  return Math.sqrt(squaredDistance(x, y, a, b));
}

export function distanceToLine(x: number, y: number, line: readonly Point[]): number {
  let nearest = Infinity;
  for (let i = 1; i < line.length; i++) {
    nearest = Math.min(nearest, squaredDistance(x, y, line[i - 1]!, line[i]!));
  }
  return Math.sqrt(nearest);
}

function squaredDistance(x: number, y: number, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1);
  const along = Math.max(0, Math.min(1, t));
  return (x - a.x - dx * along) ** 2 + (y - a.y - dy * along) ** 2;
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

export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export function boundsOf(line: readonly Point[]): Rect {
  const xs = line.map((p) => p.x);
  const ys = line.map((p) => p.y);
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  };
}

export function widened({ left, top, right, bottom }: Rect, by: number): Rect {
  return { left: left - by, top: top - by, right: right + by, bottom: bottom + by };
}

/** Points along a line at even distances. */
export function resample(line: readonly Point[], spacing: number): Point[] {
  const points: Point[] = [];
  let next = 0;
  let walked = 0;
  line.forEach((b, i) => {
    const a = line[i - 1];
    if (!a) return;
    const leg = Math.hypot(b.x - a.x, b.y - a.y);
    for (; next <= walked + leg && leg > 0; next += spacing) {
      const share = (next - walked) / leg;
      points.push({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });
    }
    walked += leg;
  });
  return [...points, ...line.slice(-1)];
}
