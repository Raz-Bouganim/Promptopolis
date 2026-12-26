import { describe, expect, it } from "vitest";
import type { PromptopolisEvent } from "../events.ts";
import { replay } from "../reducer.ts";
import { canInterrupt } from "../selectors.ts";
import { initialWorld, type AgentState } from "../world.ts";

/** The agent after these events, each given the next `seq`. */
function agentAfter(...events: Record<string, unknown>[]): AgentState {
  const spawned = { kind: "agent.spawned", name: "a", agentClass: "Scout", cwd: "/r" };
  const log = [spawned, { kind: "agent.prompt", text: "go" }, ...events].map((fields, i) => ({
    v: 1,
    ts: "2026-12-24T07:00:00.000Z",
    source: "agent",
    sessionId: "s",
    agentId: "a",
    seq: i + 1,
    ...fields,
  }));
  return replay(log as unknown as PromptopolisEvent[], initialWorld()).agents["a"]!;
}

const failed = { kind: "agent.turn_finished", outcome: "failed", reason: "API Error: 400" };
const interrupted = { kind: "agent.turn_finished", outcome: "interrupted" };
const quiet = { kind: "agent.stream_closed", source: "system" };
const thinking = { kind: "agent.thinking", thought: "hm" };

describe("how a turn ends", () => {
  it("leaves a failed turn needing the user until they reply", () => {
    expect(agentAfter(failed, quiet)).toMatchObject({
      status: "erroring",
      turnError: "API Error: 400",
    });
    expect(agentAfter(failed, quiet, { kind: "agent.prompt", text: "retry" })).toMatchObject({
      status: "thinking",
      turnError: null,
    });
  });

  it("goes idle after an interrupted turn", () => {
    expect(agentAfter(interrupted, quiet)).toMatchObject({
      status: "idle",
      turnError: null,
      wasInterrupted: true,
    });
    const reply = { kind: "agent.prompt", text: "go on" };
    expect(agentAfter(interrupted, quiet, reply).wasInterrupted).toBe(false);
  });
});

describe("canInterrupt", () => {
  it("offers it only while something in the session runs", () => {
    const failedTool = { kind: "tool.finished", toolCallId: "t", ok: false };
    expect(canInterrupt(agentAfter(thinking))).toBe(true);
    expect(canInterrupt(agentAfter(failedTool))).toBe(true);
    expect(canInterrupt(agentAfter(interrupted))).toBe(true);
    expect(canInterrupt(agentAfter(interrupted, quiet))).toBe(false);
    expect(canInterrupt(agentAfter(failed, quiet))).toBe(false);
  });

  it("is not offered on a subagent, which its parent's session runs", () => {
    expect(canInterrupt({ ...agentAfter(thinking), parentAgentId: "p" })).toBe(false);
  });
});

describe("an answered question", () => {
  it("joins the conversation as the user's turn", () => {
    const asked = { kind: "permission.requested", toolCallId: "q", tool: "AskUserQuestion" };
    const answers = { "Which color?": "Blue" };
    const answered = { kind: "permission.resolved", toolCallId: "q", decision: "allow_once" };
    const agent = agentAfter(asked, { ...answered, answers });
    expect(agent.transcript.at(-1)).toMatchObject({ role: "user", text: "Which color?\nBlue" });
    expect(agent.promptCount).toBe(1);
  });
});
