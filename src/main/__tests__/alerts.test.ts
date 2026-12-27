import { describe, expect, it, vi, type Mock } from "vitest";
import type { PromptopolisEvent } from "../../core/events.ts";
import { Alerts, type AlertHooks } from "../alerts.ts";

type Fields = Record<string, unknown>;

interface SetUp {
  alerts: Alerts;
  state: { isLooking: boolean };
  feed: (...events: Fields[]) => void;
  notify: Mock<AlertHooks["notify"]>;
  takeBack: Mock<() => void>;
  setBadge: Mock<AlertHooks["setBadge"]>;
}

/** Feeds events for agent "a", each given the next `seq`. */
function setUp({ isLooking = false } = {}): SetUp {
  const state = { isLooking };
  const takeBack = vi.fn<() => void>();
  const notify = vi.fn<AlertHooks["notify"]>(() => takeBack);
  const setBadge = vi.fn<AlertHooks["setBadge"]>();
  const alerts = new Alerts({ isUserLooking: () => state.isLooking, notify, setBadge });
  let seq = 0;
  const feed = (...events: Fields[]): void => {
    for (const fields of events) {
      const event = { v: 1, ts: "t", source: "agent", sessionId: "s", agentId: "a", ...fields };
      alerts.observe({ ...event, seq: ++seq } as unknown as PromptopolisEvent);
    }
  };
  feed(
    { kind: "agent.spawned", name: "Ada", agentClass: "Scout", cwd: "/work/shop" },
    { kind: "agent.prompt", text: "Fix the cart total" },
  );
  return { alerts, state, feed, notify, takeBack, setBadge };
}

const ask = (toolCallId: string): Fields => ({
  kind: "permission.requested",
  toolCallId,
  tool: "Bash",
  input: { command: "npm test" },
});
const answer = (toolCallId: string): Fields => ({
  kind: "permission.resolved",
  toolCallId,
  decision: "allow_once",
});
const reply = { kind: "agent.message", text: "The cart works now." };
const turnEnd = { kind: "agent.turn_finished", outcome: "completed" };
const quiet = { kind: "agent.stream_closed" };

describe("Alerts", () => {
  it("stays quiet when the user closes Promptopolis, but counts the work that was cut off", () => {
    const { feed, notify, setBadge } = setUp();
    feed({ kind: "agent.suspended" });
    expect(notify).not.toHaveBeenCalled();
    expect(setBadge).toHaveBeenLastCalledWith(1);
  });

  it("notifies when an agent's process dies by itself", () => {
    const { feed, notify } = setUp();
    feed({ kind: "agent.suspended", reason: "ended unexpectedly" });
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Ada stopped", body: "ended unexpectedly" }),
    );
  });

  it("notifies once for an ask, and takes it back once it is answered", () => {
    const { feed, notify, takeBack, setBadge } = setUp();
    feed(ask("t1"), { kind: "agent.thinking", thought: "hm" });
    expect(notify.mock.calls).toEqual([
      [
        {
          agentId: "a",
          title: "Ada needs you",
          context: "shop, Fix the cart total",
          body: "Asks to run a command: npm test",
        },
      ],
    ]);
    expect(setBadge).toHaveBeenLastCalledWith(1);
    feed(answer("t1"));
    expect(takeBack).toHaveBeenCalledOnce();
    expect(setBadge).toHaveBeenLastCalledWith(0);
  });

  it("notifies for finished work when nothing runs any more, without a badge", () => {
    const { feed, notify, setBadge } = setUp();
    feed(reply, turnEnd);
    expect(notify).not.toHaveBeenCalled();
    feed(quiet, { kind: "context.measured", usedTokens: 1, limitTokens: 2 });
    expect(notify).toHaveBeenCalledOnce();
    expect(notify.mock.calls[0]?.[0]).toMatchObject({
      title: "Ada finished",
      body: "The cart works now.",
    });
    expect(setBadge).not.toHaveBeenCalled();
  });

  it("stays quiet while the user looks, and doesn't catch up afterwards", () => {
    const { feed, state, notify, setBadge } = setUp({ isLooking: true });
    feed(ask("t1"));
    state.isLooking = false;
    feed({ kind: "agent.thinking", thought: "hm" });
    expect(notify).not.toHaveBeenCalled();
    expect(setBadge).toHaveBeenLastCalledWith(1);
    feed(answer("t1"), ask("t2"));
    expect(notify).toHaveBeenCalledOnce();
  });

  it("takes everything back when the user returns", () => {
    const { alerts, feed, takeBack } = setUp();
    feed(reply, turnEnd, quiet);
    alerts.clear();
    alerts.clear();
    expect(takeBack).toHaveBeenCalledOnce();
  });
});
