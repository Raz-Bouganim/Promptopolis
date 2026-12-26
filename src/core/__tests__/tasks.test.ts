import { describe, expect, it } from "vitest";
import { taskList, taskTitle } from "../tasks.ts";
import type { AgentState, AgentStatus } from "../world.ts";

const agent = (id: string, status: AgentStatus, parentAgentId: string | null = null): AgentState =>
  ({ id, name: id, status, parentAgentId, task: null }) as unknown as AgentState;

describe("taskList", () => {
  it("makes one task of an agent and the helpers still at work", () => {
    const { open } = taskList([
      agent("a", "working"),
      agent("done", "exited", "a"),
      agent("helper", "working", "a"),
    ]);
    expect(open).toHaveLength(1);
    expect(open[0]?.helpers.map((h) => h.id)).toEqual(["helper"]);
  });

  it("puts a task first when one of its helpers asks", () => {
    const { open } = taskList([
      agent("idle", "idle"),
      agent("a", "working"),
      agent("failed", "erroring"),
      agent("b", "waiting"),
      agent("helper", "blocked", "b"),
    ]);
    expect(open.map((t) => t.agent.id)).toEqual(["b", "failed", "a", "idle"]);
  });

  it("keeps ended tasks apart, the latest first", () => {
    const list = taskList([agent("a", "exited"), agent("b", "idle"), agent("c", "exited")]);
    expect(list.open.map((t) => t.agent.id)).toEqual(["b"]);
    expect(list.ended.map((t) => t.agent.id)).toEqual(["c", "a"]);
  });
});

describe("taskTitle", () => {
  it("is the first sentence of the request, or the name before there is one", () => {
    const rowan = agent("Rowan", "idle");
    expect(taskTitle(rowan)).toBe("Rowan");
    expect(taskTitle({ ...rowan, task: "Fix the cart total. It ignores discounts." })).toBe(
      "Fix the cart total.",
    );
  });
});
