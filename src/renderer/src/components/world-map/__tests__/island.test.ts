import { describe, expect, it } from "vitest";
import { drawIsland } from "../island/draw-island.ts";
import { shapeTerrain } from "../island/terrain.ts";
import { islandLayout } from "../island/layout.ts";

const PROJECTS = ["/code/storefront", "/code/api", "/code/mobile", "C:\\code\\docs", "/a"];

describe("islandLayout", () => {
  it("gives a project the same island every time", () => {
    expect(islandLayout("/code/api")).toEqual(islandLayout("/code/api"));
  });

  it("tells projects apart", () => {
    const seeds = PROJECTS.map((p) => islandLayout(p).seed);
    expect(new Set(seeds).size).toBe(PROJECTS.length);
  });
});

describe("drawIsland", () => {
  it.each(PROJECTS)("puts every place and path of %s on dry land", (project) => {
    const layout = islandLayout(project);
    const { shore } = shapeTerrain(layout);
    for (const { x, y } of Object.values(layout.places)) {
      expect(shore.at(x, y)).toBeGreaterThan(15);
    }
    for (const { x, y } of Object.values(layout.paths).flat()) {
      expect(shore.at(x, y)).toBeGreaterThan(0);
    }
  });

  it.each(PROJECTS)("ends the shallows of %s before the edge of the picture", (project) => {
    const { shore } = shapeTerrain(islandLayout(project));
    // The deepest band starts at 44 pixels, give or take 5.
    const columns = Array.from({ length: shore.width }, (_, x) => x);
    const rows = Array.from({ length: shore.height }, (_, y) => y);
    const edge = [
      ...columns.flatMap((x) => [shore.at(x, 0), shore.at(x, shore.height - 1)]),
      ...rows.flatMap((y) => [shore.at(0, y), shore.at(shore.width - 1, y)]),
    ];
    expect(Math.max(...edge)).toBeLessThan(-50);
  });

  it("keeps the coast when an island becomes overgrown", () => {
    const tended = drawIsland("/code/api", false);
    const overgrown = drawIsland("/code/api", true);
    expect(overgrown.shore.cells).toEqual(tended.shore.cells);
    expect(overgrown.ground.data).not.toEqual(tended.ground.data);
  });
});
