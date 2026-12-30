import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PromptopolisEvent } from "../../core/events.ts";
import { parseLog } from "../../core/log.ts";
import { replay } from "../../core/reducer.ts";
import type { Trust } from "../../core/trust.ts";
import { initialWorld, type AgentState } from "../../core/world.ts";

interface SeenOptions {
  abortController: AbortController;
  sessionId?: string;
  resume?: string;
  permissionMode?: string;
  settingSources?: string[];
}

/** The sessions Claude Code still has. */
const kept = new Set<string>();
const started: SeenOptions[] = [];

vi.mock("@anthropic-ai/claude-agent-sdk", () => ({
  getSessionInfo: (id: string) => Promise.resolve(kept.has(id) ? { sessionId: id } : undefined),
  query: ({ options }: { options: SeenOptions }) => {
    started.push(options);
    const session_id = options.resume ?? options.sessionId!;
    kept.add(session_id);
    const messages = (async function* () {
      yield { type: "system", subtype: "init", session_id };
      await new Promise((_, reject) => {
        options.abortController.signal.addEventListener("abort", () => reject(new Error("gone")));
      });
    })();
    return Object.assign(messages, {
      supportedCommands: () => Promise.resolve([]),
      supportedModels: () => Promise.resolve([]),
    });
  },
}));

const { AgentSupervisor } = await import("../agent-supervisor.ts");
type Supervisor = InstanceType<typeof AgentSupervisor>;

let dir: string;
let project: string;
let trust: Trust;
let isTrusted: boolean;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "supervisor-"));
  project = join(dir, "shop");
  mkdirSync(project);
  trust = "ask";
  isTrusted = true;
  kept.clear();
  started.length = 0;
});

function launch(): Supervisor {
  return new AgentSupervisor({
    send: () => undefined,
    rendererReady: () => true,
    sessionsDir: join(dir, "sessions"),
    introduction: () => null,
    trustIn: () => trust,
    isTrusted: () => isTrusted,
    onEvent: () => undefined,
    agentEventChannel: "event",
    permissionAskChannel: "ask",
  });
}

const request = { name: "Ada", agentClass: "Worker", prompt: "Fix the cart", hasOwnCopy: false };

async function startIn(supervisor: Supervisor): Promise<{ agentId: string; logPath: string }> {
  const { agentId, logPath } = await supervisor.spawn({ ...request, cwd: project });
  await vi.waitFor(() => expect(logOf(logPath).some(isStart)).toBe(true));
  return { agentId, logPath };
}

const logOf = (path: string): PromptopolisEvent[] => parseLog(readFileSync(path, "utf8"));
const isStart = (e: PromptopolisEvent): boolean => e.kind === "agent.session_started";
const agentIn = (supervisor: Supervisor, id: string): AgentState | undefined =>
  replay(supervisor.snapshot(), initialWorld()).agents[id];

async function close(supervisor: Supervisor): Promise<void> {
  supervisor.suspendAll();
  await supervisor.settled();
}

describe("AgentSupervisor across launches", () => {
  it("shows a closed session again without starting it, and continues it on a message", async () => {
    const before = launch();
    const { agentId } = await startIn(before);
    await close(before);

    const after = launch();
    await after.restore();
    expect(started).toHaveLength(1);
    expect(agentIn(after, agentId)).toMatchObject({ task: "Fix the cart", isSuspended: true });

    // Sent together: only one process may run the session.
    expect(
      await Promise.all([after.followUp(agentId, "Go on"), after.followUp(agentId, "And test")]),
    ).toEqual([{ ok: true }, { ok: true }]);
    expect(started).toHaveLength(2);
    expect(started[1]).toMatchObject({ resume: started[0]!.sessionId });
    await close(after);
    expect(agentIn(after, agentId)?.promptCount).toBe(3);
  });

  it("continues a session right after its window was closed", async () => {
    const supervisor = launch();
    const { agentId, logPath } = await startIn(supervisor);
    supervisor.suspendAll();
    expect(await supervisor.followUp(agentId, "Go on")).toEqual({ ok: true });
    await close(supervisor);
    const seqs = logOf(logPath).map((e) => e.seq);
    expect(seqs).toEqual(seqs.map((_, i) => i + 1));
  });

  it("continues with the project's permissions as they are now", async () => {
    const supervisor = launch();
    const { agentId } = await startIn(supervisor);
    await close(supervisor);
    trust = "auto";
    await supervisor.followUp(agentId, "Go on");
    expect(started.map((o) => o.permissionMode)).toEqual(["default", "auto"]);
    await close(supervisor);
  });

  it("closes the log of a session a crash cut off, once", async () => {
    const before = launch();
    const { agentId, logPath } = await startIn(before);
    const cutOff = readFileSync(logPath, "utf8") + '{"kind":"agent.mes';
    await close(before);
    writeFileSync(logPath, cutOff);

    await launch().restore();
    const again = launch();
    await again.restore();
    expect(logOf(logPath).filter((e) => e.kind === "agent.suspended")).toHaveLength(1);
    expect(agentIn(again, agentId)?.status).toBe("erroring");
  });

  it("leaves out what the user ended and what Claude Code no longer has", async () => {
    const before = launch();
    const ended = await startIn(before);
    await startIn(before);
    await before.stop(ended.agentId);
    await close(before);
    kept.delete(started[1]!.sessionId!);

    expect(await launch().restore()).toEqual([]);
  });

  it("deletes the logs of ended sessions only, once it knows which are open", async () => {
    const before = launch();
    const ended = await startIn(before);
    const closed = await startIn(before);
    await before.stop(ended.agentId);
    await close(before);

    const after = launch();
    await expect(after.deleteEndedLogs()).rejects.toThrow();
    await after.restore();
    const running = await startIn(after);
    expect(await after.endedLogs()).toMatchObject({ sessions: 1 });
    await after.deleteEndedLogs();
    expect(await after.endedLogs()).toEqual({ sessions: 0, bytes: 0 });
    const left = [ended, closed, running].map(({ logPath }) => existsSync(logPath));
    expect(left).toEqual([false, true, true]);
    await close(after);
  });

  it("ends a closed session for good", async () => {
    const before = launch();
    const { agentId } = await startIn(before);
    await close(before);

    const after = launch();
    await after.restore();
    await after.stop(agentId);
    expect(agentIn(after, agentId)?.status).toBe("exited");
    expect(await after.followUp(agentId, "Go on")).toMatchObject({ ok: false });
    expect(await launch().restore()).toEqual([]);
  });

  it("refuses to go on in the project itself when the task's copy is gone", async () => {
    const before = launch();
    const { agentId, logPath } = await startIn(before);
    await close(before);
    const copy = join(project, ".claude", "worktrees", "fix-1a2b");
    const inCopy = logOf(logPath).map((e) => (isStart(e) ? { ...e, cwd: copy } : e));
    writeFileSync(logPath, inCopy.map((e) => JSON.stringify(e) + "\n").join(""));

    const after = launch();
    await after.restore();
    expect(await after.removeCopy(copy)).toMatchObject({ ok: false });
    expect(await after.followUp(agentId, "Go on")).toMatchObject({ ok: false });
    expect(started).toHaveLength(1);

    mkdirSync(copy, { recursive: true });
    expect(await after.followUp(agentId, "Go on")).toEqual({ ok: true });
    await close(after);
    rmSync(dir, { recursive: true });
  });
});

describe("AgentSupervisor in a project the user hasn't trusted", () => {
  const saveMember = (): void => {
    const agents = join(project, ".claude", "agents");
    mkdirSync(agents, { recursive: true });
    writeFileSync(join(agents, "rowan.md"), "---\nname: Rowan\ndescription: Reads\n---\n");
  };

  it("loads the project's settings only once it is trusted, also in a continued session", async () => {
    isTrusted = false;
    const supervisor = launch();
    const { agentId } = await startIn(supervisor);
    await close(supervisor);
    isTrusted = true;
    await supervisor.followUp(agentId, "Go on");
    expect(started.map((o) => o.settingSources)).toEqual([["user"], undefined]);
    await close(supervisor);
  });

  it("lists the project's commands for a new agent once it is trusted, not for one from before", async () => {
    mkdirSync(join(project, ".claude", "commands"), { recursive: true });
    isTrusted = false;
    const supervisor = launch();
    const { agentId } = await startIn(supervisor);
    const forNew = { folder: project };
    expect(await supervisor.choicesFor(forNew)).toMatchObject({ leavesOutProject: true });
    expect(started.at(-1)?.settingSources).toEqual(["user"]);

    isTrusted = true;
    expect(await supervisor.choicesFor(forNew)).toMatchObject({ leavesOutProject: false });
    expect(started.at(-1)?.settingSources).toBeUndefined();
    expect(started).toHaveLength(3);
    expect(await supervisor.choicesFor({ ...forNew, agentId })).toMatchObject({
      leavesOutProject: true,
    });
    expect(started).toHaveLength(3);
    await close(supervisor);
  });

  it("neither starts nor continues an agent saved in the project", async () => {
    saveMember();
    const supervisor = launch();
    const member = { ...request, cwd: project, rosterName: "Rowan" };
    const { agentId, logPath } = await supervisor.spawn(member);
    await vi.waitFor(() => expect(logOf(logPath).some(isStart)).toBe(true));
    await close(supervisor);

    isTrusted = false;
    await expect(supervisor.spawn(member)).rejects.toThrow("Rowan");
    expect(await supervisor.followUp(agentId, "Go on")).toMatchObject({ ok: false });
    expect(started).toHaveLength(1);
  });
});
