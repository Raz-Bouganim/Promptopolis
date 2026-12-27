import { describe, expect, it } from "vitest";
import { attentionRank, needOf, nextNeed, openNeeds } from "../needs.ts";
import type { AgentState } from "../world.ts";

const agent = (id: string, fields: Partial<AgentState>): AgentState =>
  ({
    id,
    name: id,
    parentAgentId: null,
    pendingPermissions: [],
    transcript: [{ seq: 3, role: "assistant", text: "done" }],
    turnError: null,
    wasInterrupted: false,
    exitReason: null,
    ...fields,
  }) as unknown as AgentState;

const asking = (id: string, toolCallId = "t"): AgentState =>
  agent(id, { status: "blocked", pendingPermissions: [{ toolCallId, tool: "Bash", input: {} }] });
const failed = agent("failed", { status: "erroring", turnError: "API Error: 400" });
const finished = agent("finished", { status: "idle" });
const working = agent("working", { status: "working" });

describe("needOf", () => {
  it("ignores a failed tool call the agent works past", () => {
    expect(needOf(agent("a", { status: "erroring" }))).toBeNull();
    expect(needOf(failed)?.kind).toBe("failed");
  });

  it("doesn't call it finished when the user cut it short, or when a helper is done", () => {
    expect(needOf(agent("a", { status: "idle", wasInterrupted: true }))).toBeNull();
    expect(needOf(agent("a", { status: "idle", parentAgentId: "root" }))).toBeNull();
    expect(needOf(agent("a", { status: "exited", parentAgentId: "root" }))).toBeNull();
  });

  it("counts a session that broke off, not one the user stopped", () => {
    const ended = { status: "exited" } as const;
    expect(needOf(agent("a", { ...ended, exitReason: "ended unexpectedly" }))?.kind).toBe("failed");
    expect(needOf(agent("a", { ...ended, exitReason: "stopped" }))).toBeNull();
  });

  it("lets a helper ask", () => {
    expect(needOf({ ...asking("helper"), parentAgentId: "root" })?.kind).toBe("answer");
  });

  it("gets a new key for a new ask and a new reply, not for the same one", () => {
    expect(needOf(asking("a", "t1"))?.key).not.toBe(needOf(asking("a", "t2"))?.key);
    const measured = { ...finished, lastSeq: 9 };
    expect(needOf(measured)?.key).toBe(needOf(finished)?.key);
    const replied = { ...finished, transcript: [{ seq: 9, role: "assistant", text: "" }] as const };
    expect(needOf(replied)?.key).not.toBe(needOf(finished)?.key);
  });
});

describe("the order of what needs the user", () => {
  const seen = new Set([needOf(finished)!.key, needOf(failed)!.key]);

  it("is an answer, a failure, unseen work, then the rest", () => {
    const agents = [working, finished, failed, asking("a"), asking("b")];
    expect(openNeeds(agents).map((n) => n.agentId)).toEqual(["a", "b", "failed", "finished"]);
    const byRank = [...agents].sort((x, y) => attentionRank(x) - attentionRank(y));
    expect(byRank.map((x) => x.id)).toEqual(["a", "b", "failed", "finished", "working"]);
  });

  it("drops finished work once seen, but keeps a failure until the user replies", () => {
    expect(openNeeds([finished, failed], seen).map((n) => n.agentId)).toEqual(["failed"]);
    expect(attentionRank(finished, seen)).toBeGreaterThan(attentionRank(working, seen));
  });
});

describe("nextNeed", () => {
  const needs = openNeeds([asking("a"), asking("b"), failed]);

  it("starts at the most urgent and goes round", () => {
    const from = (id: string | null): string | undefined => nextNeed(needs, id)?.agentId;
    expect([from(null), from("a"), from("b"), from("failed")]).toEqual(["a", "b", "failed", "a"]);
    expect(from("working")).toBe("a");
  });

  it("has nowhere to go when nothing needs the user", () => {
    expect(nextNeed([], "a")).toBeNull();
  });
});
