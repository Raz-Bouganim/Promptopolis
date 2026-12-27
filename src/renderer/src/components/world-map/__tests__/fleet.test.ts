import { describe, expect, it } from "vitest";
import type { AgentState, AgentStatus } from "../../../../../core/world.ts";
import { Fleet } from "../fleet.ts";
import { islandLayout } from "../island/layout.ts";
import { mooringsOf } from "../island/moorings.ts";
import { shapeTerrain } from "../island/terrain.ts";

const agent = (id: string, status: AgentStatus, parentAgentId: string | null = null): AgentState =>
  ({
    id,
    status,
    parentAgentId,
    rosterName: null,
    agentClass: "Builder",
    pendingPermissions: [],
    transcript: [],
    turnError: null,
  }) as unknown as AgentState;

describe("mooringsOf", () => {
  const islands = ["/code/storefront", "/code/api", "/code/mobile", "/code/docs", "/a"].flatMap(
    (project) => (["small", "medium", "large"] as const).map((size) => ({ project, size })),
  );

  it.each(islands)("keeps boats of $project, $size, afloat and clear of each other", (island) => {
    const layout = islandLayout(island);
    const { shore } = shapeTerrain(layout, "tended");
    const moorings = mooringsOf(layout);
    expect(moorings.length).toBeGreaterThanOrEqual(8);
    for (const [i, { x, y }] of moorings.entries()) {
      expect(shore.at(x, y)).toBeLessThan(0);
      for (const other of moorings.slice(i + 1)) {
        expect(Math.abs(other.x - x) >= 26 || Math.abs(other.y - y) >= 28).toBe(true);
      }
    }
  });
});

describe("Fleet", () => {
  it("gives each task a boat, and keeps its place until the task ends", () => {
    const fleet = new Fleet();
    fleet.show([agent("a", "working"), agent("b", "working"), agent("helper", "working", "a")]);
    expect(fleet.boats.map((b) => [b.agentId, b.slot])).toEqual([
      ["a", 0],
      ["b", 1],
    ]);
    fleet.show([agent("a", "exited"), agent("b", "blocked"), agent("c", "working")]);
    expect(new Map(fleet.boats.map((b) => [b.agentId, b.slot]))).toEqual(
      new Map([
        ["b", 1],
        ["c", 0],
      ]),
    );
  });

  it("sails while there is work and signals what needs you, helpers included", () => {
    const fleet = new Fleet();
    fleet.show([
      agent("a", "working"),
      agent("b", "idle"),
      agent("c", "waiting"),
      agent("helper", "blocked", "c"),
      agent("retrying", "erroring"),
      { ...agent("failed", "erroring"), turnError: "API Error: 400" },
    ]);
    const looks = Object.fromEntries(fleet.boats.map((b) => [b.agentId, b.look]));
    expect(looks["a"]).toMatchObject({ isUnderSail: true, signal: null });
    expect(looks["b"]).toMatchObject({ isUnderSail: false, signal: null });
    expect(looks["c"]).toMatchObject({ isUnderSail: false, signal: "needs-you" });
    expect(looks["retrying"]).toMatchObject({ isUnderSail: true, signal: null });
    expect(looks["failed"]).toMatchObject({ isUnderSail: false, signal: "failed" });
  });
});
