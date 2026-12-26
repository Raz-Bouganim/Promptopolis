// The small map in the corner, on a canvas of its own. Checked by eye.

import type { AgentStatus } from "../../../../../core/world.ts";
import type { Extent } from "../camera.ts";
import type { Point } from "../island/paths.ts";
import type { Chart } from "./chart.ts";
import { CHART_SCALE } from "./chart-soil.ts";

const LAND = [109, 180, 85];
const BEACH = [242, 216, 152];
const SHALLOWS = [92, 186, 196];
const DEEP = [47, 134, 168];
const INK = "#2b2438";
const PAPER = "#fffaea";
const DOT_COLORS: Readonly<Partial<Record<AgentStatus, string>>> = {
  blocked: "#ffe27a",
  erroring: "#ff9c7e",
};

/** So one island alone still looks like an island in a sea. */
const MIN_SCALE = 9;

export interface Dot extends Point {
  readonly status: AgentStatus;
}

export interface SmallMap {
  /** Draws the land anew. */
  chart(chart: Chart, sea: Extent): void;
  /** @param view - the part of the sea on the big map */
  update(view: Extent, dots: readonly Dot[]): void;
  /** The point in the sea under a point of the canvas, which counts from 0 to 1. */
  toSea(share: Point): Point;
}

export function createSmallMap(canvas: HTMLCanvasElement): SmallMap {
  const { width, height } = canvas;
  const context = canvas.getContext("2d")!;
  let land: ImageData | null = null;
  /** Art pixels to one pixel here, and the sea's point in the top left corner. */
  let scale = 1;
  let corner: Point = { x: 0, y: 0 };

  const toMap = ({ x, y }: Point): Point => ({
    x: Math.round((x - corner.x) / scale),
    y: Math.round((y - corner.y) / scale),
  });

  const drawFrame = ({ center, radius }: Extent): void => {
    const start = toMap({ x: center.x - radius.x, y: center.y - radius.y });
    const end = toMap({ x: center.x + radius.x, y: center.y + radius.y });
    context.strokeStyle = PAPER;
    context.strokeRect(start.x + 0.5, start.y + 0.5, end.x - start.x - 1, end.y - start.y - 1);
  };

  return {
    chart({ origin, shore }, sea) {
      scale = Math.max(MIN_SCALE, (sea.radius.x * 2) / width, (sea.radius.y * 2) / height);
      corner = {
        x: sea.center.x - (width / 2) * scale,
        y: sea.center.y - (height / 2) * scale,
      };
      land = context.createImageData(width, height);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const column = Math.floor((corner.x + (x + 0.5) * scale - origin.x) / CHART_SCALE);
          const row = Math.floor((corner.y + (y + 0.5) * scale - origin.y) / CHART_SCALE);
          const isCharted = column >= 0 && row >= 0 && column < shore.width && row < shore.height;
          const color = isCharted ? colorAt(shore.at(column, row)) : DEEP;
          land.data.set([...color, 255], (y * width + x) * 4);
        }
      }
    },
    update(view, dots) {
      if (!land) return;
      context.putImageData(land, 0, 0);
      drawFrame(view);
      for (const dot of dots) {
        const { x, y } = toMap(dot);
        const half = dot.status === "blocked" ? 3 : 2;
        context.fillStyle = INK;
        context.fillRect(x - half, y - half, half * 2, half * 2);
        context.fillStyle = DOT_COLORS[dot.status] ?? PAPER;
        context.fillRect(x - half + 1, y - half + 1, half * 2 - 2, half * 2 - 2);
      }
    },
    toSea: ({ x, y }) => ({
      x: corner.x + x * width * scale,
      y: corner.y + y * height * scale,
    }),
  };
}

/** @param shore - chart pixels to the shore, positive on land */
function colorAt(shore: number): readonly number[] {
  if (shore > 1.5) return LAND;
  if (shore > 0) return BEACH;
  return shore > -2.5 ? SHALLOWS : DEEP;
}
