import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PromptopolisEvent } from "../../core/events.ts";
import { parseLog } from "../../core/log.ts";
import { reduce, replay } from "../../core/reducer.ts";
import { initialWorld } from "../../core/world.ts";
import type { Trust } from "../../core/trust.ts";
import type { AskReply } from "../../shared/permissions.ts";

const state = (s: "running" | "idle"): object => ({
  type: "system",
  subtype: "session_state_changed",
  state: s,
});
const tasks = (...ids: string[]): object => ({
  type: "system",
  subtype: "background_tasks_changed",
  tasks: ids.map((task_id) => ({ task_id })),
});

// A background-subagent run as the SDK streams it: the root's turn ends, the
// child reports after, and only then is nothing left running.
const backgroundRun: readonly object[] = [
  { type: "system", subtype: "init", session_id: "sess-1" },
  state("running"),
  tasks("t1"),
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
  tasks(),
  state("idle"),
];

let streamed: readonly object[] = backgroundRun;
/** Whether the process is still there once `streamed` is through. */
let staysOpen = true;
/** Whether everything in `streamed` has been read. */
let isStreamRead = false;
const sent: unknown[] = [];
const interrupt = vi.fn(() => Promise.resolve());
/** What the session was told after it started, in order. */
const changes: unknown[] = [];

type CanUseTool = (
  tool: string,
  input: object,
  o: { toolUseID: string; signal: AbortSignal },
) => Promise<object>;
type Hook = (input: object) => Promise<object>;
interface SeenOptions {
  resume?: string;
  sessionId?: string;
  abortController: AbortController;
  canUseTool: CanUseTool;
  settings?: object;
  permissionMode?: string;
  askWhenAutoModeCannotCheck?: boolean;
  systemPrompt?: object;
  agent?: string;
  model?: string;
  cwd?: string;
  extraArgs?: object;
  projectConfigRoot?: string;
  hooks: { PreToolUse: [{ hooks: [Hook]; onFailure: string }] };
}
let seenOptions: SeenOptions | undefined;

vi.mock("@anthropic-ai/claude-agent-sdk", () => ({
  query: ({
    prompt,
    options,
  }: {
    prompt: AsyncIterable<{ message: { content: unknown } }>;
    options: SeenOptions;
  }) => {
    seenOptions = options;
    void (async () => {
      for await (const m of prompt) sent.push(m.message.content);
    })();
    const stream = (async function* () {
      for (const msg of streamed) {
        yield msg;
        await new Promise((r) => setImmediate(r));
      }
      isStreamRead = true;
      if (!staysOpen) return;
      await new Promise((_, reject) => {
        options.abortController.signal.addEventListener("abort", () =>
          reject(new Error("aborted")),
        );
      });
    })();
    return Object.assign(stream, {
      interrupt,
      applyFlagSettings: (settings: object) => Promise.resolve(void changes.push(settings)),
      setModel: (model: string) =>
        model === "gone"
          ? Promise.reject(new Error("no such model"))
          : Promise.resolve(void changes.push(model)),
      setPermissionMode: (mode: string) => Promise.resolve(void changes.push(mode)),
      getContextUsage: () =>
        Promise.resolve({
          totalTokens: 50_000,
          maxTokens: 400_000,
          autoCompactThreshold: 367_000,
        }),
    });
  },
}));

const { spawnAgent } = await import("../session.ts");

function start(
  agentClass = "Worker",
  project?: string,
  reply?: AskReply,
  trust?: Trust,
  copyName?: string,
): {
  events: PromptopolisEvent[];
  handle: ReturnType<typeof spawnAgent>;
} {
  isStreamRead = false;
  const events: PromptopolisEvent[] = [];
  const handle = spawnAgent({
    agentId: "root",
    name: "root",
    agentClass,
    cwd: "/repo",
    ...(project !== undefined && { project }),
    ...(trust && { trust }),
    ...(copyName !== undefined && { copyName }),
    ...(reply && { requestPermission: () => Promise.resolve(reply) }),
    prompt: "go",
    logPath: join(mkdtempSync(join(tmpdir(), "session-")), "log.ndjson"),
    onEvent: (e) => events.push(e),
  });
  return { events, handle };
}

beforeEach(() => {
  streamed = backgroundRun;
  staysOpen = true;
  interrupt.mockClear();
  changes.length = 0;
});

/** Waits until the session has read the whole stream and handled what follows from it. */
async function settle(): Promise<void> {
  await vi.waitFor(() => expect(isStreamRead).toBe(true), { timeout: 4000, interval: 1 });
  await new Promise((r) => setImmediate(r));
}

describe("spawnAgent — who it runs as", () => {
  const spawn = (who: { rosterName?: string; introduction?: string }): PromptopolisEvent[] => {
    const events: PromptopolisEvent[] = [];
    spawnAgent({
      agentId: "root",
      name: "root",
      agentClass: "Lookout",
      cwd: "/repo",
      prompt: "go",
      logPath: join(mkdtempSync(join(tmpdir(), "session-")), "log.ndjson"),
      onEvent: (e) => events.push(e),
      ...who,
    }).stop();
    return events;
  };

  it("gives a one-off Claude Code's own instructions", () => {
    const [spawned] = spawn({});
    expect(seenOptions?.systemPrompt).toEqual({ type: "preset", preset: "claude_code" });
    expect(seenOptions).not.toHaveProperty("agent");
    expect(spawned).not.toHaveProperty("rosterName");
  });

  it("runs a roster member by name and introduces the user", () => {
    const [spawned] = spawn({ rosterName: "Rowan", introduction: "Raz" });
    expect(seenOptions).toMatchObject({ agent: "Rowan", systemPrompt: { append: "Raz" } });
    expect(spawned).toMatchObject({ kind: "agent.spawned", rosterName: "Rowan" });
  });
});

describe("spawnAgent — its own copy", () => {
  const COPY = "/repo/.claude/worktrees/fix-1a2b";

  it("has Claude Code make the copy and logs where the session and its helpers work", async () => {
    const [init, ...rest] = backgroundRun;
    streamed = [{ ...init, cwd: COPY }, ...rest];
    const { events, handle } = start("Worker", undefined, undefined, undefined, "fix-1a2b");
    await settle();
    handle.stop();
    expect(seenOptions).toMatchObject({
      cwd: "/repo",
      extraArgs: { worktree: "fix-1a2b" },
      projectConfigRoot: "/repo",
    });
    const world = replay(events, initialWorld());
    expect(world.agents["root"]).toMatchObject({ cwd: COPY, project: "/repo" });
    expect(world.agents["sub-toolu_1"]).toMatchObject({ cwd: COPY, project: "/repo" });
  });

  it("asks for none otherwise", () => {
    start().handle.stop();
    expect(seenOptions).not.toHaveProperty("extraArgs");
    expect(seenOptions).not.toHaveProperty("projectConfigRoot");
  });
});

describe("spawnAgent — closing and continuing", () => {
  const COPY = "/repo/.claude/worktrees/fix-1a2b";
  const options = {
    agentId: "root",
    name: "root",
    agentClass: "Worker",
    cwd: "/repo",
    copyName: "fix-1a2b",
    logPath: "",
  };
  beforeEach(() => {
    options.logPath = join(mkdtempSync(join(tmpdir(), "session-")), "log.ndjson");
    const [init, ...rest] = backgroundRun;
    streamed = [{ ...init, cwd: COPY, permissionMode: "default" }, ...rest];
  });
  const saved = (): PromptopolisEvent[] => parseLog(readFileSync(options.logPath, "utf8"));

  it("goes on in the same log, session and copy", async () => {
    const first = spawnAgent({ ...options, prompt: "go" });
    await settle();
    first.suspend();
    await first.done;
    expect(first.isRunning()).toBe(false);
    expect(replay(saved(), initialWorld()).agents["root"]).toMatchObject({
      status: "idle",
      isSuspended: true,
    });

    isStreamRead = false;
    const second = spawnAgent({ ...options, prompt: "and now?", resume: "sess-1" });
    await settle();
    second.stop();
    await second.done;
    expect(seenOptions).toMatchObject({ resume: "sess-1", projectConfigRoot: "/repo" });
    expect(seenOptions).not.toHaveProperty("sessionId");
    expect(seenOptions).not.toHaveProperty("extraArgs");
    const events = saved();
    expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => i + 1));
    expect(events.filter((e) => e.kind === "agent.spawned" && !e.parentAgentId)).toHaveLength(1);
    expect(events.filter((e) => e.kind === "permission.mode_set")).toHaveLength(2);
    expect(replay(events, initialWorld()).agents["root"]).toMatchObject({
      task: "go",
      promptCount: 2,
      cwd: COPY,
      status: "exited",
    });
  });

  it("can go on after its process died, and after going on failed", async () => {
    staysOpen = false;
    const first = spawnAgent({ ...options, prompt: "go" });
    await first.done;
    expect(saved().at(-1)).toMatchObject({ kind: "agent.suspended", reason: "ended unexpectedly" });

    streamed = [];
    const second = spawnAgent({ ...options, prompt: "again", resume: "sess-1" });
    await second.done;
    expect(saved().at(-1)).toMatchObject({ kind: "agent.suspended", sessionId: "sess-1" });
  });

  it("ends for good when closed before the session started", async () => {
    streamed = [];
    const handle = spawnAgent({ ...options, prompt: "go" });
    handle.suspend();
    await handle.done;
    expect(saved().at(-1)).toMatchObject({ kind: "agent.exited" });
  });
});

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
    const { events, handle } = start("Worker", "/main-checkout");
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
    await settle();
    expect(sent.slice(-2)).toEqual(["go", "again"]);
    handle.stop();
    await handle.done;
    expect(await handle.followUp("late")).toMatchObject({ ok: false });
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
    staysOpen = false;
    const { events, handle } = start();
    await handle.done;
    expect(events.at(-1)).toMatchObject({ kind: "agent.exited", code: null });
  });
});

describe("spawnAgent — what a message carries", () => {
  const image = { name: "cart.png", mediaType: "image/png", data: "aGk=" } as const;
  const block = {
    type: "image",
    source: { type: "base64", media_type: "image/png", data: "aGk=" },
  };

  it("sends images before the text, and logs only their names", async () => {
    const { events, handle } = start();
    await settle();
    await handle.followUp("look", { images: [image] });
    await handle.followUp("", { images: [image] });
    await settle();
    expect(sent.slice(-2)).toEqual([[block, { type: "text", text: "look" }], [block]]);
    expect(events.at(-1)).toMatchObject({ kind: "agent.prompt", text: "", images: ["cart.png"] });
    expect(JSON.stringify(events)).not.toContain("aGk=");
    handle.stop();
    await handle.done;
  });

  it("switches the model before the message, and keeps a message whose model is refused", async () => {
    const { events, handle } = start();
    await settle();
    expect(await handle.followUp("hi", { model: "haiku" })).toEqual({ ok: true });
    expect(changes).toEqual(["haiku"]);
    expect(events.slice(-2)).toMatchObject([
      { kind: "model.set", source: "user", model: "haiku" },
      { kind: "agent.prompt", text: "hi" },
    ]);
    expect(await handle.followUp("lost?", { model: "gone" })).toMatchObject({ ok: false });
    expect(events.at(-1)).toMatchObject({ text: "hi" });
    handle.stop();
    await handle.done;
  });

  it("logs the model Claude Code reports once until it changes", async () => {
    const init = { type: "system", subtype: "init", session_id: "sess-1" };
    streamed = [
      { ...init, model: "claude-opus-5-5" },
      { ...init, model: "claude-opus-5-5" },
      { ...init, model: "claude-haiku-5-5" },
    ];
    const { events, handle } = start();
    await settle();
    expect(events.flatMap((e) => (e.kind === "model.set" ? [e.model] : []))).toEqual([
      "claude-opus-5-5",
      "claude-haiku-5-5",
    ]);
    expect(replay(events, initialWorld()).agents["root"]?.model).toBe("claude-haiku-5-5");
    handle.stop();
    await handle.done;
  });
});

describe("spawnAgent — a turn in progress", () => {
  it("stays busy while a background shell outlives an idle session", async () => {
    streamed = [state("running"), tasks("shell"), state("idle")];
    const { events, handle } = start();
    await settle();
    expect(events.some((e) => e.kind === "agent.stream_closed")).toBe(false);
    handle.stop();
    await handle.done;
    expect(events.at(-1)).toMatchObject({ kind: "agent.exited", code: null });
  });

  it("interrupts a running turn, and leaves a quiet session alone", async () => {
    streamed = [state("running")];
    const busy = start().handle;
    await settle();
    await busy.interrupt();
    expect(interrupt).toHaveBeenCalledTimes(1);
    busy.stop();

    streamed = backgroundRun;
    const quiet = start().handle;
    await settle();
    await quiet.interrupt();
    expect(interrupt).toHaveBeenCalledTimes(1);
    quiet.stop();
    await Promise.all([busy.done, quiet.done]);
  });

  it("announces the same session once", async () => {
    const init = { type: "system", subtype: "init", session_id: "sess-1" };
    streamed = [init, init];
    const { events, handle } = start();
    await settle();
    expect(events.filter((e) => e.kind === "agent.session_started")).toHaveLength(1);
    handle.stop();
    await handle.done;
  });
});

describe("spawnAgent — questions", () => {
  const input = { questions: [{ question: "Which color?", options: [{ label: "Blue" }] }] };
  const ask = (signal = new AbortController().signal): Promise<object> =>
    seenOptions!.canUseTool("AskUserQuestion", input, { toolUseID: "q1", signal });

  it("hands the user's answers to the agent and logs them", async () => {
    const answers = { "Which color?": "Blue" };
    const { events, handle } = start("Lookout", undefined, { decision: "allow_once", answers });
    await settle();
    expect(await ask()).toEqual({ behavior: "allow", updatedInput: { ...input, answers } });
    expect(events.at(-1)).toMatchObject({ kind: "permission.resolved", answers });
    handle.stop();
    await handle.done;
  });

  it("withdraws a question whose turn was interrupted", async () => {
    const { events, handle } = start("Lookout", undefined, { decision: "allow_once" });
    await settle();
    expect(await ask(AbortSignal.abort())).toMatchObject({ behavior: "deny" });
    expect(events.at(-1)).toMatchObject({ source: "system", decision: "refuse" });
    handle.stop();
    await handle.done;
  });

  it("skips a question allowed without an answer", async () => {
    const { handle } = start("Lookout", undefined, { decision: "allow_once" });
    await settle();
    expect(await ask()).toMatchObject({ behavior: "deny" });
    handle.stop();
    await handle.done;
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

describe("spawnAgent — permissions", () => {
  const limits = {
    permissions: {
      blockReadsOutsideWorkingDirectories: true,
      blockWritesOutsideWorkingDirectories: true,
    },
  };
  const end = async (handle: ReturnType<typeof spawnAgent>): Promise<void> => {
    handle.stop();
    await handle.done;
  };

  it("asks by default, whatever mode the user's settings name", async () => {
    const { handle } = start();
    expect(seenOptions).toMatchObject({ permissionMode: "default", settings: {} });
    expect(seenOptions?.askWhenAutoModeCannotCheck).toBe(false);
    await end(handle);
  });

  it("keeps an agent in auto mode inside its project", async () => {
    const { handle } = start("Worker", undefined, { decision: "refuse" }, "auto");
    expect(seenOptions).toMatchObject({
      permissionMode: "auto",
      settings: limits,
      askWhenAutoModeCannotCheck: true,
    });
    await end(handle);
  });

  it("changes a running agent, limits before auto mode", async () => {
    const { handle } = start();
    handle.setTrust("auto");
    await settle();
    expect(changes).toEqual([limits, "auto"]);
    handle.setTrust("ask");
    expect(changes.at(-1)).toBe("default");
    await end(handle);
  });

  it("stays on asking when the user changes back at once", async () => {
    const { handle } = start();
    handle.setTrust("auto");
    handle.setTrust("ask");
    await settle();
    expect(changes).not.toContain("auto");
    await end(handle);
  });

  it("asks before a push in a hook that fails closed", async () => {
    const { handle } = start();
    const [{ hooks, onFailure }] = seenOptions!.hooks.PreToolUse;
    const bash = (command: string): object => ({
      hook_event_name: "PreToolUse",
      tool_name: "Bash",
      tool_input: { command },
      tool_use_id: "toolu_9",
    });
    expect(onFailure).toBe("block");
    expect(await hooks[0](bash("npm test"))).toEqual({});
    expect(await hooks[0](bash("git push"))).toMatchObject({
      hookSpecificOutput: { permissionDecision: "ask" },
    });
    await end(handle);
  });

  it("logs the mode once, and what auto mode refused as no failure of the agent", async () => {
    const init = { type: "system", subtype: "init", session_id: "s", permissionMode: "auto" };
    streamed = [
      init,
      init,
      {
        type: "assistant",
        message: { content: [{ type: "tool_use", id: "t1", name: "Bash", input: {} }] },
        parent_tool_use_id: null,
      },
      {
        type: "system",
        subtype: "permission_denied",
        tool_use_id: "t1",
        decision_reason: "Production Deploy",
        message: "no",
      },
    ];
    const { events, handle } = start("Worker", undefined, undefined, "auto");
    await settle();
    expect(events.filter((e) => e.kind.startsWith("permission."))).toMatchObject([
      { kind: "permission.mode_set", mode: "auto" },
      { source: "system", decision: "refuse", reason: "Blocked: Production Deploy" },
    ]);
    const world = events.reduce(reduce, initialWorld());
    expect(world.agents["root"]).toMatchObject({
      permissionMode: "auto",
      journal: [{ summary: "Blocked: Production Deploy" }],
      refusedToolCallIds: ["t1"],
    });
    await end(handle);
  });

  it("turns off commands embedded in skills for a role without a shell", async () => {
    const { handle } = start("Lookout");
    expect(seenOptions!.settings).toEqual({ disableSkillShellExecution: true });
    await end(handle);
  });
});
