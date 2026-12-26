import { describe, expect, it } from "vitest";
import { crewList, crewSummary } from "../crew.ts";
import type { AgentState, AgentStatus } from "../world.ts";

const agent = (id: string, status: AgentStatus): AgentState =>
  ({ id, name: id, status }) as unknown as AgentState;

describe("crewList", () => {
  it("puts whoever needs you first and keeps the rest in order", () => {
    const { present } = crewList([
      agent("idle", "idle"),
      agent("a", "working"),
      agent("failed", "erroring"),
      agent("b", "thinking"),
      agent("asks", "blocked"),
    ]);
    expect(present.map((a) => a.id)).toEqual(["asks", "failed", "a", "b", "idle"]);
  });

  it("keeps ended sessions apart, the latest first", () => {
    const list = crewList([agent("a", "exited"), agent("b", "idle"), agent("c", "exited")]);
    expect(list.present.map((a) => a.id)).toEqual(["b"]);
    expect(list.gone.map((a) => a.id)).toEqual(["c", "a"]);
  });
});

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
