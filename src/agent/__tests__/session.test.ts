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

type Hook = (input: object) => Promise<object>;
interface SeenOptions {
  hooks: { PreToolUse: [{ hooks: [Hook]; onFailure: string }] };
}
let seenOptions: SeenOptions | undefined;

vi.mock("@anthropic-ai/claude-agent-sdk", () => ({
  query: ({ options }: { options: SeenOptions }) => {
    seenOptions = options;
    const stream = (async function* () {
      for (const msg of streamed) {
        yield msg;
        await new Promise((r) => setImmediate(r));
      }
    })();
    return Object.assign(stream, {
      getContextUsage: () =>
        Promise.resolve({
          totalTokens: 50_000,
          maxTokens: 400_000,
          categories: [{ tokens: 33_000, kind: "buffer" }],
        }),
    });
  },
}));

const { spawnAgent } = await import("../session.ts");

function start(
  agentClass = "Builder",
  project?: string,
): {
  events: PromptopolisEvent[];
  handle: ReturnType<typeof spawnAgent>;
} {
  const events: PromptopolisEvent[] = [];
  const handle = spawnAgent({
    agentId: "root",
    name: "root",
    agentClass,
    cwd: "/repo",
    ...(project !== undefined && { project }),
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
    const lifecycle = events.map((e) => e.kind).filter((k) => k !== "context.measured");
    expect(lifecycle.slice(-3)).toEqual([
      "agent.turn_finished",
      "agent.exited",
      "agent.stream_closed",
    ]);
    handle.stop();
    await handle.done;
  });

  it("puts the agent and its subagents in the same project", async () => {
    const { events, handle } = start("Builder", "/main-checkout");
    await settle();
    const spawned = events.filter((e) => e.kind === "agent.spawned");
    expect(spawned.map((e) => e.project)).toEqual(["/main-checkout", "/main-checkout"]);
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

describe("spawnAgent — context", () => {
  it("logs one reading for a turn whose context did not change", async () => {
    const { events, handle } = start();
    await settle();
    expect(events.filter((e) => e.kind === "context.measured")).toMatchObject([
      { agentId: "root", source: "system", usedTokens: 50_000, limitTokens: 367_000 },
    ]);
    handle.stop();
    await handle.done;
  });
});

describe("spawnAgent — class limits", () => {
  const bash = (command: string): object => ({
    hook_event_name: "PreToolUse",
    tool_name: "Bash",
    tool_input: { command },
    tool_use_id: "toolu_9",
  });

  it("denies in a hook that fails closed, and logs the refusal as the class's", async () => {
    const { events, handle } = start("Runner");
    await settle();
    const [{ hooks, onFailure }] = seenOptions!.hooks.PreToolUse;
    expect(onFailure).toBe("block");
    expect(await hooks[0](bash("npm test"))).toEqual({});
    expect(await hooks[0](bash("rm -rf src"))).toMatchObject({
      hookSpecificOutput: { permissionDecision: "deny" },
    });
    expect(events.slice(-2)).toMatchObject([
      { kind: "permission.requested", toolCallId: "toolu_9" },
      { kind: "permission.resolved", source: "system", decision: "refuse" },
    ]);
    handle.stop();
    await handle.done;
  });
});
