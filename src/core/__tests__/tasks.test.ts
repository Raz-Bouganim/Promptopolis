import { describe, expect, it } from "vitest";
import { taskList, taskTitle } from "../tasks.ts";
import type { AgentState, AgentStatus } from "../world.ts";

const agent = (id: string, status: AgentStatus, parentAgentId: string | null = null): AgentState =>
  ({
    id,
    name: id,
    status,
    parentAgentId,
    task: null,
    pendingPermissions: [],
    transcript: [],
    turnError: null,
    wasInterrupted: false,
  }) as unknown as AgentState;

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
      { ...agent("failed", "erroring"), turnError: "API Error: 400" },
      agent("b", "waiting"),
      agent("helper", "blocked", "b"),
    ]);
    expect(open.map((t) => t.agent.id)).toEqual(["b", "failed", "idle", "a"]);
  });

  it("puts finished work above running work until you have looked at it", () => {
    const agents = [agent("a", "working"), agent("done", "idle")];
    const order = (seen?: ReadonlySet<string>): string[] =>
      taskList(agents, seen).open.map((t) => t.agent.id);
    expect(order()).toEqual(["done", "a"]);
    expect(order(new Set(["done:finished:0"]))).toEqual(["a", "done"]);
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
