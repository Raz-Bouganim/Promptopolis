// Where islands lie in the sea, in art pixels. The middle of the sea is 0, 0.

import { hash } from "../island/noise.ts";
import type { Point } from "../island/paths.ts";

/** Wide enough apart that no island's shallows reach another island's picture. */
const COLUMN_GAP = 970;
const ROW_GAP = 800;
/** How far an island may lie off the regular pattern. */
const SCATTER: Point = { x: 40, y: 34 };
/** The sea fills up wider than it is tall, like the panel it is shown in. */
const WIDENESS = 1.35;

interface Cell extends Point {
  readonly column: number;
  readonly row: number;
}

/** The middle of the island at a berth. Berths go outward from the middle of the sea. */
export function berthSpot(berth: number): Point {
  const { x, y, column, row } = cellAt(berth);
  return {
    x: x + Math.round((hash(column, row, 11) - 0.5) * 2 * SCATTER.x),
    y: y + Math.round((hash(column, row, 12) - 0.5) * 2 * SCATTER.y),
  };
}

/** Whether nothing lies between two berths. */
export function areBerthsAdjacent(a: number, b: number): boolean {
  const from = cellAt(a);
  const to = cellAt(b);
  const rows = Math.abs(from.row - to.row);
  const across = Math.abs(from.x - to.x);
  return rows === 0 ? across === COLUMN_GAP : rows === 1 && across < COLUMN_GAP;
}

let cells: readonly Cell[] = [];

function cellAt(berth: number): Cell {
  if (berth >= cells.length / 4) cells = cellsAround(Math.ceil(Math.sqrt(berth + 1)) + 4);
  return cells[berth]!;
}

/** Every cell up to `reach` rows and columns out, nearest first. */
function cellsAround(reach: number): Cell[] {
  const all: Cell[] = [];
  for (let row = -reach; row <= reach; row++) {
    for (let column = -reach; column <= reach; column++) {
      const x = (column + (row % 2 === 0 ? 0 : 0.5)) * COLUMN_GAP;
      all.push({ column, row, x, y: row * ROW_GAP });
    }
  }
  const distance = ({ x, y }: Point): number => Math.hypot(x / WIDENESS, y);
  return all.sort((a, b) => distance(a) - distance(b) || a.row - b.row || a.column - b.column);
}
