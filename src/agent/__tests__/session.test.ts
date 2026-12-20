import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { PromptopolisEvent } from "../../core/events.ts";

// A background-subagent run as the SDK streams it: the root's turn ends, the
// child reports after, and the stream closes.
const backgroundRun: readonly object[] = [
  { type: "system", subtype: "init", session_id: "sess-1" },
  {
    type: "system",
    subtype: "task_started",
    tool_use_id: "toolu_1",
    task_type: "local_agent",
    description: "count",
    session_id: "sess-1",
  },
  { type: "result", subtype: "success", session_id: "sess-1" },
  {
    type: "system",
    subtype: "task_notification",
    tool_use_id: "toolu_1",
    status: "completed",
    session_id: "sess-1",
  },
];

let streamed: readonly object[] = backgroundRun;

vi.mock("@anthropic-ai/claude-agent-sdk", () => ({
  query: () =>
    (async function* () {
      for (const msg of streamed) yield msg;
    })(),
}));

const { spawnAgent } = await import("../session.ts");

function start(): { events: PromptopolisEvent[]; handle: ReturnType<typeof spawnAgent> } {
  const events: PromptopolisEvent[] = [];
  const handle = spawnAgent({
    agentId: "root",
    name: "root",
    agentClass: "builder",
    cwd: "/repo",
    prompt: "go",
    logPath: join(mkdtempSync(join(tmpdir(), "session-")), "log.ndjson"),
    onEvent: (e) => events.push(e),
  });
  return { events, handle };
}

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 20));

describe("spawnAgent — background subagents", () => {
  it("logs the stream closing after the subagent reports", async () => {
    const { events, handle } = start();
    await settle();
    expect(events.map((e) => e.kind).slice(-3)).toEqual([
      "agent.turn_finished",
      "agent.exited",
      "agent.stream_closed",
    ]);
    handle.stop();
    await handle.done;
  });

  it("stays open for a follow-up after a subagent's own exit", async () => {
    const { handle } = start();
    await settle();
    expect(await handle.followUp("again")).toEqual({ ok: true });
    handle.stop();
    await handle.done;
  });

  it("writes a clean exit when stopped once the stream has closed", async () => {
    const { events, handle } = start();
    await settle();
    handle.stop();
    await handle.done;
    expect(events.at(-1)).toMatchObject({ kind: "agent.exited", agentId: "root", code: 0 });
  });
  it("exits, not idles, when the stream ends before the session starts", async () => {
    streamed = [];
    const { events, handle } = start();
    await handle.done;
    streamed = backgroundRun;
    expect(events.at(-2)).toMatchObject({ kind: "agent.exited", code: null });
    expect(events.at(-1)?.kind).toBe("agent.stream_closed");
  });
});
