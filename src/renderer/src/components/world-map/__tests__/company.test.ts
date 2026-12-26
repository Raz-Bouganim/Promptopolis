import { describe, expect, it } from "vitest";
import type { Location } from "../../../../../core/events.ts";
import type { AgentState } from "../../../../../core/world.ts";
import { Company } from "../company.ts";
import { islandLayout } from "../island/layout.ts";

const agent = (id: string, location: Location): AgentState => ({ id, location }) as AgentState;

function companyOf(...agents: AgentState[]): Company {
  const company = new Company(islandLayout({ project: "/code/api", size: "medium" }));
  company.show(agents);
  return company;
}

describe("Company", () => {
  it("gives agents at one place their own spots", () => {
    const { members } = companyOf(agent("a", "forge"), agent("b", "forge"));
    expect(members.map((m) => m.walker.slot)).toEqual([0, 1]);
    expect(members.every((m) => m.walker.route.length === 0)).toBe(true);
  });

  it("sends an agent walking, and counts a place as busy only once it arrives", () => {
    const company = companyOf(agent("a", "hall"));
    company.show([agent("a", "gym")]);
    expect(company.busyPlaces).toEqual(new Set());
    company.advance(3);
    expect(company.busyPlaces).toEqual(new Set(["gym"]));
  });

  it("lets go of agents that left, and frees their spot", () => {
    const company = companyOf(agent("a", "forge"), agent("b", "forge"));
    company.show([agent("b", "forge"), agent("c", "forge")]);
    expect(company.members.map((m) => [m.agent.id, m.walker.slot])).toEqual([
      ["b", 1],
      ["c", 0],
    ]);
  });
});
