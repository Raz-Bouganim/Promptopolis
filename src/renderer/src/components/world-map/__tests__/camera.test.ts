import { describe, expect, it } from "vitest";
import { CHART_ZOOM, createCamera, type Camera } from "../camera.ts";

const SEA = { center: { x: 100, y: -50 }, radius: { x: 1500, y: 1100 } };
const ISLAND = { center: { x: 382, y: 318 }, radius: { x: 252, y: 188 } };

function cameraAt(width: number, height: number, density: number): Camera {
  const camera = createCamera();
  camera.setSea(SEA);
  camera.resize(width, height, density);
  camera.place(camera.seaView());
  return camera;
}

const SCREENS: [number, number, number][] = [
  [600, 400, 1],
  [600, 400, 2],
  [1100, 730, 2],
  [320, 210, 1.5],
];

describe("createCamera", () => {
  it.each(SCREENS)(
    "rests on whole screen pixels at %i by %i, density %d",
    (width, height, density) => {
      const camera = cameraAt(width, height, density);
      for (let i = 0; i < 8; i++) {
        const { zoom, left, top } = camera.current();
        const pixel = zoom < CHART_ZOOM ? zoom * 9 : zoom;
        for (const value of [pixel, left, top]) {
          expect(value * density).toBeCloseTo(Math.round(value * density), 6);
        }
        camera.step(1);
        camera.advance(1, false);
      }
    },
  );

  it.each(SCREENS)("shows an island close up at %i by %i, density %d", (width, height, density) => {
    const camera = cameraAt(width, height, density);
    expect(camera.seaView().zoom).toBeLessThan(CHART_ZOOM);
    expect(camera.islandView(ISLAND).zoom).toBeGreaterThan(CHART_ZOOM);
  });

  it("keeps the picture still when something covers the bottom, and centers above it", () => {
    const camera = cameraAt(1100, 730, 2);
    camera.place({ x: 100, y: -50, zoom: 2 });
    const before = camera.current().top;
    camera.cover(300);
    expect(camera.current().top).toBeCloseTo(before);
    camera.place({ x: 100, y: -50, zoom: 2 });
    const { top, y, zoom } = camera.current();
    expect(top + y * zoom).toBeCloseTo((730 - 300) / 2);
  });

  it("starts a flight from what is on screen when the box opens during it", () => {
    const camera = cameraAt(1100, 730, 2);
    camera.place({ x: 100, y: -50, zoom: 2 });
    camera.flyTo({ x: 300, y: 50, zoom: 2 }, 1);
    const before = camera.current().top;
    camera.cover(300);
    camera.advance(0, false);
    expect(camera.current().top).toBeCloseTo(before);
  });

  it("shows the whole sea when there is room", () => {
    const { zoom } = cameraAt(1100, 730, 2).current();
    // A sliver of open water may run off the canvas rather than drop a whole zoom.
    expect(SEA.radius.x * 2 * zoom).toBeLessThanOrEqual(1100 * 1.01);
    expect(SEA.radius.y * 2 * zoom).toBeLessThanOrEqual(730 * 1.01);
  });

  it("keeps the point under the pointer still while zooming", () => {
    const camera = cameraAt(600, 400, 2);
    camera.place(camera.islandView(ISLAND));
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

  it("can't be dragged off the sea", () => {
    const camera = cameraAt(600, 400, 2);
    camera.step(1);
    camera.advance(1, false);
    camera.drag(-100_000, 0);
    expect(camera.current().x).toBeLessThanOrEqual(SEA.center.x + SEA.radius.x);
  });

  it("follows someone no further than the shores of the island", () => {
    const camera = cameraAt(600, 400, 1);
    camera.place(camera.islandView(ISLAND));
    camera.follow({ x: ISLAND.center.x + 200, y: ISLAND.center.y }, ISLAND, Infinity);
    const { x, zoom } = camera.current();
    expect(x + 600 / zoom / 2).toBeLessThanOrEqual(
      Math.max(ISLAND.center.x + ISLAND.radius.x, ISLAND.center.x + 600 / zoom / 2) + 0.001,
    );
  });

  it("arrives where it flies to, at once when motion is reduced", () => {
    const camera = cameraAt(600, 400, 2);
    const to = camera.islandView(ISLAND);
    camera.flyTo(to, 0.5);
    camera.advance(0.01, true);
    expect(camera.isFlying()).toBe(false);
    expect(camera.current()).toMatchObject(to);
  });
});
