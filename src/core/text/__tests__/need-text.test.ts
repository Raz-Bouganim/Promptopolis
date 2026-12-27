import { describe, expect, it } from "vitest";
import type { AgentState } from "../../world.ts";
import { needContext, needDetail, needHeadline } from "../need-text.ts";

const agent = (fields: Partial<AgentState>): AgentState =>
  ({
    name: "Ada",
    status: "blocked",
    pendingPermissions: [],
    transcript: [],
    turnError: null,
    exitReason: null,
    ...fields,
  }) as unknown as AgentState;

const askingWith = (tool: string, input: Record<string, unknown>): AgentState =>
  agent({ pendingPermissions: [{ toolCallId: "t", tool, input }] });

describe("needHeadline", () => {
  it("names the agent and what happened", () => {
    expect(needHeadline(agent({}), "answer")).toBe("Ada needs you");
    expect(needHeadline(agent({}), "finished")).toBe("Ada finished");
  });
});

describe("needContext", () => {
  it("names the project and the task, which a helper doesn't have", () => {
    expect(needContext(agent({ task: "Fix the cart total" }), "shop")).toBe(
      "shop, Fix the cart total",
    );
    expect(needContext(agent({ task: null }), "shop")).toBe("shop");
  });
});

describe("needDetail", () => {
  it("gives the question itself, or what the agent asks to do", () => {
    const question = { questions: [{ question: "Which color?", options: [] }] };
    expect(needDetail(askingWith("AskUserQuestion", question), "answer")).toBe("Which color?");
    expect(needDetail(askingWith("Bash", { command: "npm test" }), "answer")).toBe(
      "Asks to run a command: npm test",
    );
  });

  it("gives the first sentence of the last reply, or the error", () => {
    const done = agent({
      transcript: [{ seq: 1, role: "assistant", text: "## Done\nThe **cart** works now. More." }],
    });
    expect(needDetail(done, "finished")).toBe("The cart works now.");
    expect(needDetail(agent({}), "finished")).toBe("Ready for more");
    expect(needDetail(agent({ turnError: "API Error: 400" }), "failed")).toBe("API Error: 400");
  });
});
