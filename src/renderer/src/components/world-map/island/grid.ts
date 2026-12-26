import type { Point } from "./paths.ts";

/** A number for any point. */
export interface Field {
  at(x: number, y: number): number;
}

/** One number per pixel. Reading outside the grid reads its edge. */
export class Grid implements Field {
  readonly width: number;
  readonly height: number;
  readonly cells: Float32Array;

  constructor(width: number, height: number, fill = 0) {
    this.width = width;
    this.height = height;
    this.cells = new Float32Array(width * height).fill(fill);
  }

  at(x: number, y: number): number {
    const column = Math.max(0, Math.min(this.width - 1, Math.round(x)));
    const row = Math.max(0, Math.min(this.height - 1, Math.round(y)));
    return this.cells[row * this.width + column] ?? 0;
  }

  /** The part of the grid that starts at a point. */
  cut(left: number, top: number, width: number, height: number): Grid {
    const part = new Grid(width, height);
    for (let row = 0; row < height; row++) {
      const start = (top + row) * this.width + left;
      part.cells.set(this.cells.subarray(start, start + width), row * width);
    }
    return part;
  }

  /** Replaces every cell within `reach` of the point. */
  update(
    { x, y }: Point,
    reach: Point,
    next: (value: number, x: number, y: number) => number,
  ): void {
    const right = Math.min(this.width - 1, Math.ceil(x + reach.x));
    const bottom = Math.min(this.height - 1, Math.ceil(y + reach.y));
    for (let row = Math.max(0, Math.floor(y - reach.y)); row <= bottom; row++) {
      for (let column = Math.max(0, Math.floor(x - reach.x)); column <= right; column++) {
        const i = row * this.width + column;
        this.cells[i] = next(this.cells[i] ?? 0, column, row);
      }
    }
  }
}
