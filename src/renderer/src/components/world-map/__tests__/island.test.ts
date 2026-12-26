import { describe, expect, it } from "vitest";
import { drawIsland } from "../island/draw-island.ts";
import { islandLayout } from "../island/layout.ts";
import type { IslandLook } from "../island/look.ts";
import { shapeTerrain } from "../island/terrain.ts";

const PROJECTS = ["/code/storefront", "/code/api", "/code/mobile", "C:\\code\\docs", "/a"];
const SIZES = ["small", "medium", "large"] as const;
const ISLANDS = PROJECTS.flatMap((project) => SIZES.map((size) => ({ project, size })));

const look = (fields: Partial<IslandLook> = {}): IslandLook => ({
  project: "/code/api",
  size: "small",
  stage: "tended",
  ...fields,
});

describe("islandLayout", () => {
  it("gives a project the same island every time", () => {
    expect(islandLayout(look())).toEqual(islandLayout(look()));
  });

  it("tells projects apart", () => {
    const seeds = PROJECTS.map((project) => islandLayout(look({ project })).seed);
    expect(new Set(seeds).size).toBe(PROJECTS.length);
  });

  it("keeps an island's character when it grows", () => {
    const { roof, tent, woodland, radius } = islandLayout(look());
    const grown = islandLayout(look({ size: "large" }));
    expect(grown).toMatchObject({ roof, tent, woodland });
    expect(grown.radius.x).toBeGreaterThan(radius.x);
  });
});

describe("drawIsland", () => {
  it.each(ISLANDS)("puts every place and path of $project, $size, on dry land", (island) => {
    const layout = islandLayout(island);
    const { shore } = shapeTerrain(layout, "tended");
    for (const { x, y } of Object.values(layout.places)) {
      expect(shore.at(x, y)).toBeGreaterThan(15);
    }
    for (const { x, y } of Object.values(layout.paths).flat()) {
      expect(shore.at(x, y)).toBeGreaterThan(0);
    }
  });

  it.each(ISLANDS)("ends the shallows of $project, $size, before the picture does", (island) => {
    const { shore } = shapeTerrain(islandLayout(island), "tended");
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
    const tended = drawIsland(look());
    const overgrown = drawIsland(look({ stage: "overgrown" }));
    expect(overgrown.shore.cells).toEqual(tended.shore.cells);
    expect(overgrown.ground.data).not.toEqual(tended.ground.data);
  });

  it("builds nothing but the pier on a bare island", () => {
    const { things } = drawIsland(look({ stage: "bare" }));
    expect(things.filter((t) => t.shadow.kind === "building")).toEqual([]);
    expect(things.filter((t) => t.shadow.kind === "none")).toHaveLength(4);
  });
});
