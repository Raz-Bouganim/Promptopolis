import { INK, type Color } from "./palette.ts";

/** `undefined` leaves the pixel as it is. */
type Fill = Color | undefined | ((x: number, y: number) => Color | undefined);

/** Finished RGBA pixels, not premultiplied. */
export type Bitmap = Pick<Pixels, "width" | "height" | "data">;

/** A small RGBA picture drawn pixel by pixel. */
export class Pixels {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  /** Rounds to the nearest pixel; outside the picture is ignored. */
  set(x: number, y: number, color: Color | undefined, alpha = 255): this {
    const px = Math.round(x);
    const py = Math.round(y);
    if (!color || px < 0 || py < 0 || px >= this.width || py >= this.height) return this;
    const i = (py * this.width + px) * 4;
    this.data[i] = color[0];
    this.data[i + 1] = color[1];
    this.data[i + 2] = color[2];
    this.data[i + 3] = alpha;
    return this;
  }

  isFilled(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return this.data[(y * this.width + x) * 4 + 3] !== 0;
  }

  /** `fill` gets coordinates relative to the rectangle. */
  rect(x: number, y: number, width: number, height: number, fill: Fill): this {
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) this.set(x + i, y + j, colorAt(fill, i, j));
    }
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, color: Color): this {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= steps; i++) {
      this.set(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, color);
    }
    return this;
  }

  disc(cx: number, cy: number, radius: number, color: Color, radiusY = radius): this {
    for (let y = -Math.ceil(radiusY); y <= radiusY; y++) {
      for (let x = -Math.ceil(radius); x <= radius; x++) {
        if ((x / (radius + 0.3)) ** 2 + (y / (radiusY + 0.3)) ** 2 <= 1) {
          this.set(cx + x, cy + y, color);
        }
      }
    }
    return this;
  }

  stamp(other: Bitmap, left: number, top: number): this {
    for (let y = 0; y < other.height; y++) {
      for (let x = 0; x < other.width; x++) {
        const [r = 0, g = 0, b = 0, alpha = 0] = other.data.subarray((y * other.width + x) * 4);
        if (alpha > 0) this.set(left + x, top + y, [r, g, b], alpha);
      }
    }
    return this;
  }

  /** Draws a one-pixel line just outside the shape. */
  outline(color: Color = INK): this {
    const edge: [number, number][] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const touches =
          this.isFilled(x - 1, y) ||
          this.isFilled(x + 1, y) ||
          this.isFilled(x, y - 1) ||
          this.isFilled(x, y + 1);
        if (touches && !this.isFilled(x, y)) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.set(x, y, color);
    return this;
  }

  /** A copy with one more pixel on each side, for the outline to fit. */
  outlinedCopy(): Pixels {
    return new Pixels(this.width + 2, this.height + 2).stamp(this, 1, 1).outline();
  }
}

function colorAt(fill: Fill, x: number, y: number): Color | undefined {
  return typeof fill === "function" ? fill(x, y) : fill;
}

/** Draws text rows, one letter per pixel. A letter that isn't in `colors` stays clear. */
export function fromRows(rows: readonly string[], colors: Readonly<Record<string, Color>>): Pixels {
  const picture = new Pixels(Math.max(...rows.map((r) => r.length)), rows.length);
  rows.forEach((row, y) => [...row].forEach((letter, x) => picture.set(x, y, colors[letter])));
  return picture;
}
