import { describe, expect, it } from "vitest";
import type { PromptopolisEvent } from "../events.ts";
import { needOf } from "../needs.ts";
import { replay } from "../reducer.ts";
import { agentActivity } from "../text/agent-activity.ts";
import { initialWorld, type AgentState } from "../world.ts";

type Fields = Record<string, unknown>;

function agentAfter(...events: Fields[]): AgentState {
  const all = [
    { kind: "agent.spawned", name: "Ada", agentClass: "Builder", cwd: "/work/shop" },
    { kind: "agent.session_started", sessionId: "s" },
    { kind: "agent.prompt", text: "Fix the cart total" },
    ...events,
  ].map((fields, i) => ({ v: 1, ts: "t", source: "agent", agentId: "a", seq: i + 1, ...fields }));
  return replay(all as unknown as PromptopolisEvent[], initialWorld()).agents["a"]!;
}

const done = [{ kind: "agent.message", text: "Fixed." }, { kind: "agent.stream_closed" }];
const running = { kind: "tool.started", toolCallId: "t1", tool: "Bash", input: { command: "ls" } };
const asking = { kind: "permission.requested", toolCallId: "t1", tool: "Bash", input: {} };
const closed = { kind: "agent.suspended" };

describe("a suspended session", () => {
  it("is ready for more when its work was done, without asking for attention again", () => {
    const agent = agentAfter(...done, closed);
    expect(agent).toMatchObject({ status: "idle", isSuspended: true, turnError: null });
    expect(needOf(agent)).toBeNull();
  });

  it.each([[running], [asking], [{ kind: "agent.turn_finished" }]])(
    "needs the user when it was cut off after %o",
    (last) => {
      const agent = agentAfter(last, closed);
      expect(agent).toMatchObject({ status: "erroring", activeTools: [], pendingPermissions: [] });
      expect(needOf(agent)?.kind).toBe("failed");
      expect(agentActivity(agent)).toBe("Stopped: Promptopolis was closed before it finished");
    },
  );

  it("doesn't leave a call running that was cut off", () => {
    const agent = agentAfter(running, closed);
    expect(agent.recentTools[0]?.ok).toBe(false);
    expect(agent.journal[0]).toMatchObject({ ok: false, summary: "cut off" });
  });

  it("keeps the reason an earlier turn failed", () => {
    const failed = { kind: "agent.turn_finished", outcome: "failed", reason: "rate limited" };
    expect(agentAfter(failed, { kind: "agent.stream_closed" }, closed).turnError).toBe(
      "rate limited",
    );
  });

  it("works again once it is resumed, with its conversation", () => {
    const again = [
      { kind: "agent.resumed" },
      { kind: "agent.prompt", text: "Go on" },
      { kind: "agent.message", text: "On it." },
    ];
    const agent = agentAfter(running, closed, ...again);
    expect(agent).toMatchObject({ status: "thinking", isSuspended: false, turnError: null });
    expect(agent.transcript.map((t) => t.text)).toEqual(["Fix the cart total", "Go on", "On it."]);
  });
});
