import { describe, expect, it } from "vitest";
import type { AgentState, AgentStatus } from "../../../../../core/world.ts";
import { Fleet } from "../fleet.ts";
import { islandLayout } from "../island/layout.ts";
import { docksOf, mooringsOf } from "../island/moorings.ts";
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

const NONE: ReadonlySet<string> = new Set();

describe("where boats lie", () => {
  const islands = ["/code/storefront", "/code/api", "/code/mobile", "/code/docs", "/a"].flatMap(
    (project) => (["small", "medium", "large"] as const).map((size) => ({ project, size })),
  );

  it.each(islands)("keeps boats of $project, $size, afloat and clear of each other", (island) => {
    const layout = islandLayout(island);
    const { shore } = shapeTerrain(layout, "tended");
    const docks = docksOf(layout);
    const moorings = mooringsOf(layout);
    expect(docks.length).toBeGreaterThanOrEqual(4);
    expect(moorings.length).toBeGreaterThanOrEqual(8);
    const spots = [...docks, ...moorings];
    for (const [i, { x, y }] of spots.entries()) {
      expect(shore.at(x, y)).toBeLessThan(0);
      for (const other of spots.slice(i + 1)) {
        expect(Math.abs(other.x - x) >= 26 || Math.abs(other.y - y) >= 28).toBe(true);
      }
    }
  });
});

describe("Fleet", () => {
  it("gives each task a boat, and keeps its place until the task ends", () => {
    const fleet = new Fleet();
    fleet.show(
      [agent("a", "working"), agent("b", "working"), agent("helper", "working", "a")],
      NONE,
    );
    expect(fleet.boats.map((b) => [b.agentId, b.slot])).toEqual([
      ["a", 0],
      ["b", 1],
    ]);
    fleet.show([agent("a", "exited"), agent("b", "blocked"), agent("c", "working")], NONE);
    expect(new Map(fleet.boats.map((b) => [b.agentId, b.slot]))).toEqual(
      new Map([
        ["b", 1],
        ["c", 0],
      ]),
    );
  });

  it("docks what is ready to review, with its cargo, and gives its mooring to the next", () => {
    const fleet = new Fleet();
    const agents = [agent("a", "idle"), agent("b", "working")];
    fleet.show(agents, NONE);
    fleet.show([...agents, agent("c", "working")], new Set(["a"]));
    const placed = fleet.boats.map((b) => [b.agentId, b.isDocked, b.slot, b.look.hasCargo]);
    expect(placed).toEqual([
      ["a", true, 0, true],
      ["b", false, 1, false],
      ["c", false, 0, false],
    ]);
    fleet.show(agents, NONE);
    expect(fleet.boats.find((b) => b.agentId === "a")).toMatchObject({ isDocked: false, slot: 0 });
  });

  it("sails while there is work and signals what needs you, helpers included", () => {
    const fleet = new Fleet();
    fleet.show(
      [
        agent("a", "working"),
        agent("b", "idle"),
        agent("c", "waiting"),
        agent("helper", "blocked", "c"),
        agent("retrying", "erroring"),
        { ...agent("failed", "erroring"), turnError: "API Error: 400" },
      ],
      NONE,
    );
    const looks = Object.fromEntries(fleet.boats.map((b) => [b.agentId, b.look]));
    expect(looks["a"]).toMatchObject({ isUnderSail: true, signal: null });
    expect(looks["b"]).toMatchObject({ isUnderSail: false, signal: null });
    expect(looks["c"]).toMatchObject({ isUnderSail: false, signal: "needs-you" });
    expect(looks["retrying"]).toMatchObject({ isUnderSail: true, signal: null });
    expect(looks["failed"]).toMatchObject({ isUnderSail: false, signal: "failed" });
  });
});
