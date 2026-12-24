import type { Pixels } from "../art/pixels.ts";
import type { Thing } from "./thing.ts";

/** Flat, hard-edged shade on the ground, each pixel darkened at most once. */
export function shadeGround(ground: Pixels, things: readonly Thing[]): void {
  const shaded = new Set<number>();
  const mark = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= ground.width || y >= ground.height) return;
    shaded.add((y * ground.width + x) * 4);
  };
  for (const { x, y, shadow } of things) {
    if (shadow.kind === "building") {
      for (let dy = -8; dy <= 3; dy++) {
        for (let dx = -shadow.halfWidth; dx <= shadow.halfWidth + 7 + dy; dx++)
          mark(x + dx, y + dy);
      }
    } else if (shadow.kind === "oval") {
      const halfWidth = Math.round(shadow.halfWidth);
      const halfHeight = Math.max(2, Math.round(halfWidth * 0.36));
      for (let dy = -halfHeight; dy <= halfHeight; dy++) {
        for (let dx = -halfWidth; dx <= halfWidth; dx++) {
          if ((dx / halfWidth) ** 2 + (dy / halfHeight) ** 2 <= 1) mark(x + 3 + dx, y + dy);
        }
      }
    }
  }
  const { data } = ground;
  for (const i of shaded) {
    if (data[i + 3] !== 255) continue;
    data[i] = (data[i] ?? 0) * 0.7;
    data[i + 1] = (data[i + 1] ?? 0) * 0.78;
    data[i + 2] = (data[i + 2] ?? 0) * 0.88;
  }
}
