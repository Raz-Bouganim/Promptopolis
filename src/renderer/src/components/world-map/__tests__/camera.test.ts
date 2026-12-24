import { describe, expect, it } from "vitest";
import { createCamera, type Camera } from "../camera.ts";

const ISLAND = { center: { x: 382, y: 318 }, radius: { x: 252, y: 188 } };

function cameraAt(width: number, height: number, density: number): Camera {
  const camera = createCamera();
  camera.resize(width, height, density);
  camera.frame(ISLAND);
  return camera;
}

describe("createCamera", () => {
  it.each([
    [600, 400, 1],
    [600, 400, 2],
    [1100, 730, 2],
    [320, 210, 1.5],
  ])("rests on whole screen pixels at %i by %i, density %d", (width, height, density) => {
    const camera = cameraAt(width, height, density);
    for (let i = 0; i < 8; i++) {
      const { zoom, left, top } = camera.current();
      for (const value of [zoom, left, top]) {
        expect(value * density).toBeCloseTo(Math.round(value * density), 6);
      }
      camera.step(1);
      camera.advance(1, false);
    }
  });

  it("keeps the point under the pointer still while zooming", () => {
    const camera = cameraAt(600, 400, 2);
    const anchor = { x: 330, y: 180 };
    const pointThere = (): number => {
      const { zoom, left } = camera.current();
      return (anchor.x - left) / zoom;
    };
    const before = pointThere();
    camera.step(1, anchor);
    camera.advance(1, false);
    expect(Math.abs(pointThere() - before)).toBeLessThan(1);
  });

  it("can't be dragged away from the island", () => {
    const camera = cameraAt(600, 400, 2);
    camera.step(1);
    camera.advance(1, false);
    camera.drag(-100_000, 0);
    const { x } = camera.current();
    expect(x).toBeLessThan(ISLAND.center.x + ISLAND.radius.x * 1.25);
  });

  it("shows the whole island again after a resize, if it did before", () => {
    const camera = cameraAt(600, 400, 1);
    camera.resize(1100, 730, 1);
    expect(camera.current().zoom).toBe(cameraAt(1100, 730, 1).current().zoom);
  });
});
