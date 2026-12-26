import { describe, expect, it } from "vitest";
import { QUESTION_TOOL } from "../../questions.ts";
import type { AgentState } from "../../world.ts";
import { agentActivity } from "../agent-activity.ts";

const agent = (fields: Partial<AgentState>): AgentState =>
  ({
    activeTools: [],
    recentTools: [],
    pendingPermissions: [],
    turnError: null,
    ...fields,
  }) as unknown as AgentState;

const working = (tool: string, target: string | null): AgentState =>
  agent({
    status: "working",
    activeTools: [{ toolCallId: "t", tool }],
    recentTools: [{ toolCallId: "t", tool, target, ok: null }],
  });

describe("agentActivity", () => {
  it.each([
    ["Edit", "cart.ts", "Editing cart.ts"],
    ["Bash", "npm test", "Running npm test"],
    ["Grep", null, "Searching"],
    ["Glob", "*", "Looking for files: *"],
    ["mcp__x__y", "z", "Using mcp__x__y"],
  ])("names what %s works on", (tool, target, text) => {
    expect(agentActivity(working(tool, target))).toBe(text);
  });

  it("says what an agent asks for", () => {
    const ask = (tool: string, input: Record<string, unknown>): AgentState =>
      agent({ status: "blocked", pendingPermissions: [{ toolCallId: "t", tool, input }] });
    expect(agentActivity(ask("Bash", { command: "git push" }))).toBe(
      "Asks to run a command: git push",
    );
    expect(agentActivity(ask(QUESTION_TOOL, {}))).toBe("Has a question for you");
  });

  it("tells an interrupted agent from one that finished", () => {
    const idle = agent({ status: "idle" });
    expect(agentActivity(idle)).toBe("Idle, ready for more");
    expect(agentActivity({ ...idle, wasInterrupted: true })).toBe("Interrupted, ready for more");
  });

  it("says what failed", () => {
    const failed = { toolCallId: "t", tool: "Bash", target: "npm test", ok: false };
    expect(agentActivity(agent({ status: "erroring", recentTools: [failed] }))).toBe(
      "npm test failed",
    );
    expect(agentActivity(agent({ status: "erroring", turnError: "no credit" }))).toBe(
      "Stopped: no credit",
    );
  });
});
