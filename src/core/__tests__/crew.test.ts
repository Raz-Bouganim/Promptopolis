import { describe, expect, it } from "vitest";
import { crewSummary } from "../crew.ts";
import type { AgentState, AgentStatus } from "../world.ts";

const agent = (id: string, status: AgentStatus): AgentState =>
  ({ id, name: id, status }) as unknown as AgentState;

describe("crewSummary", () => {
  it("counts everyone, sessions outside included", () => {
    const session = { id: "o", project: "/p", name: "o", startedAt: 0, waitingFor: null };
    const outside = [{ ...session, status: "blocked" as const }];
    const agents = [agent("a", "blocked"), agent("b", "working"), agent("c", "exited")];
    expect(crewSummary(agents, outside)).toBe("2 need you, 1 working");
  });

  it("says nothing when nobody is here", () => {
    expect(crewSummary([agent("a", "exited")], [])).toBeNull();
  });
});
