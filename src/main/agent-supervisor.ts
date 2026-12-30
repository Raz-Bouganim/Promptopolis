/**
 * Owns every agent process, the sessions earlier launches left open, and the outstanding
 * `canUseTool` asks.
 *
 * There is exactly one instance, created in `index.ts` and wired to the IPC
 * channels. It is a class (not loose module state) because it has a real
 * invariant — every pending ask MUST be resolved exactly once, or the SDK's
 * `canUseTool` promise hangs forever — and because that makes it testable by
 * instantiation. Electron is injected via `SupervisorHooks`, never imported
 * here, so the Tauri port only rewrites `index.ts`.
 */

import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { continuationOf } from "../agent/continue-session.ts";
import { appendToLog, logPathOf, readOpenSessions } from "../agent/open-sessions.ts";
import { deleteLogs, measureLogs } from "../agent/saved-logs.ts";
import { hideCopiesFromGit, removeCopy } from "../agent/task-copies.ts";
import { projectRoot } from "../agent/project-root.ts";
import { readRoster } from "../agent/roster.ts";
import { readChoices } from "../agent/session-choices.ts";
import { spawnAgent, type AgentHandle, type SpawnAgentOptions } from "../agent/session.ts";
import type { RemoveCopyResult } from "../core/copies.ts";
import type { PromptopolisEvent } from "../core/events.ts";
import type { RosterMember } from "../core/roster.ts";
import type { Trust } from "../core/trust.ts";
import { parseLog } from "../core/log.ts";
import type { SessionChoices } from "../core/session-choices.ts";
import type { MessageExtras, ReadChoicesRequest } from "../shared/messages-ipc.ts";
import { NO_SAVED_LOGS, type SavedLogs } from "../core/saved-logs.ts";
import type { AskReply } from "../shared/permissions.ts";
import type { FollowUpResult, PermissionAnswer, SpawnRequest, SpawnResult } from "../shared/ipc.ts";
import { copyName, normalizeCwd, slug } from "./spawn-id.ts";

/** How long a permission ask waits for the renderer to confirm receipt before
 *  it is treated as undeliverable and failed closed. A healthy renderer acks in
 *  a single IPC round-trip; this only expires when the renderer has crashed or
 *  never registered a handler. It is NOT a decision deadline — once acked, the
 *  ask waits indefinitely for the user. */
const ACK_DEADLINE_MS = 15_000;

const REFUSED: AskReply = { decision: "refuse" };

/** The channel names the supervisor sends on. Kept as a parameter of `send`
 *  rather than importing `IPC` so the supervisor stays transport-agnostic. */
export interface SupervisorHooks {
  /** Deliver a payload to the renderer. Must be a no-op when no renderer is
   *  present. */
  send: (channel: string, payload: unknown) => void;
  /** Whether a renderer is present and able to answer an encounter. */
  rendererReady: () => boolean;
  /** Absolute directory for this session's NDJSON logs. */
  sessionsDir: string;
  /** What to tell a new agent about the user, or `null`. */
  introduction: () => string | null;
  /** How agents in a project have their calls decided. */
  trustIn: (project: string) => Trust;
  /** Whether agents may load what a project brings along for Claude Code. */
  isTrusted: (project: string) => boolean;
  /** Called for every event of every agent. */
  onEvent: (event: PromptopolisEvent) => void;
  /** IPC channel name for a streamed agent event. */
  agentEventChannel: string;
  /** IPC channel name for a permission ask envelope. */
  permissionAskChannel: string;
}

interface PendingAsk {
  /** Who asked — the root, or a subagent. Fails closed when this agent exits. */
  agentId: string;
  /** The session's root agent. A subagent has no handle, so its asks are
   *  cleaned up when the session handle finishes, keyed off this. */
  sessionAgentId: string;
  resolve: (reply: AskReply) => void;
  /** Fires if the renderer never acks; cleared on ack and on resolution. */
  ackTimer: ReturnType<typeof setTimeout>;
}

export class AgentSupervisor {
  private readonly hooks: SupervisorHooks;
  private readonly agents = new Map<string, AgentHandle>();
  /** The log of every session the renderer shows, by its root agent. */
  private readonly logs = new Map<string, string>();
  /** Sessions being continued, so a second message waits for the first. */
  private readonly resuming = new Map<string, Promise<FollowUpResult>>();
  private readonly pendingAsks = new Map<string, PendingAsk>();
  /** The folder of every session that hasn't ended, by its root agent. */
  private readonly foldersInUse = new Map<string, string>();

  /** Until then, an open session's log looks like an ended one's. */
  private isRestored = false;

  constructor(hooks: SupervisorHooks) {
    this.hooks = hooks;
  }

  /**
   * Takes over the sessions earlier launches left open, without starting them.
   *
   * @returns everything that happened in them
   */
  async restore(): Promise<PromptopolisEvent[]> {
    const sessions = await readOpenSessions(this.hooks.sessionsDir);
    const all: PromptopolisEvent[] = [];
    for (const { agentId, logPath, events } of sessions) {
      this.logs.set(agentId, logPath);
      for (const event of events) {
        this.trackFolder(event);
        all.push(event);
      }
    }
    this.isRestored = true;
    return all;
  }

  /**
   * Spawn a new agent from the new agent form.
   *
   * @param req - a `rosterName` brings its own role, whatever the request says
   * @returns the new agent's id, log path and project
   * @throws when the roster member is gone
   */
  async spawn(req: SpawnRequest): Promise<SpawnResult> {
    const agentId = `${slug(req.name)}-${randomUUID().slice(0, 8)}`;
    const logPath = logPathOf(this.hooks.sessionsDir, agentId);
    const cwd = normalizeCwd(req.cwd);
    const project = projectRoot(cwd);
    const { rosterName } = req;
    const member = rosterName === undefined ? null : this.findMember(rosterName, cwd, project);
    if (member === undefined) throw new Error(`no agent file for ${rosterName}`);
    if (req.hasOwnCopy) await hideCopiesFromGit(project);

    this.start({
      agentId,
      name: req.name,
      agentClass: member?.agentClass ?? req.agentClass,
      ...(member && { rosterName: member.name }),
      cwd,
      ...(req.hasOwnCopy && { copyName: copyName(req.prompt, randomUUID().slice(0, 4)) }),
      project,
      prompt: req.prompt,
      ...(req.images && { images: req.images }),
      ...(req.model !== undefined && { model: req.model }),
      logPath,
    });
    return { agentId, logPath, project };
  }

  /** An untrusted project's agents don't count: Claude Code would run a plain agent instead. */
  private findMember(name: string, cwd: string, project: string): RosterMember | undefined {
    return readRoster(this.hooks.isTrusted(project) ? cwd : null).find((m) => m.name === name);
  }

  private start(options: SpawnAgentOptions): void {
    const { agentId, logPath, project, cwd } = options;
    const introduction = this.hooks.introduction();
    const handle = spawnAgent({
      ...options,
      trust: this.hooks.trustIn(project ?? cwd),
      loadsProjectSettings: this.hooks.isTrusted(project ?? cwd),
      ...(introduction !== null && { introduction }),
      onEvent: (event) => this.publish(event),
      requestPermission: (ask) =>
        new Promise<AskReply>((resolve) => {
          if (!this.hooks.rendererReady()) {
            resolve(REFUSED);
            return;
          }
          const id = randomUUID();
          const ackTimer = setTimeout(() => {
            // Renderer never confirmed receipt — undeliverable, fail closed.
            this.discardAsk(id)?.resolve(REFUSED);
          }, ACK_DEADLINE_MS);
          this.pendingAsks.set(id, {
            agentId: ask.agentId,
            sessionAgentId: agentId,
            resolve,
            ackTimer,
          });
          this.hooks.send(this.hooks.permissionAskChannel, { id, ask });
        }),
    });

    this.logs.set(agentId, logPath);
    this.agents.set(agentId, handle);
    void handle.done.finally(() => {
      // Session gone — fail every ask under it, root's and subagents'.
      this.resolveAsksForSession(agentId);
    });
  }

  private publish(event: PromptopolisEvent): void {
    this.hooks.send(this.hooks.agentEventChannel, event);
    this.trackFolder(event);
    this.hooks.onEvent(event);
    if (event.kind === "agent.exited" || event.kind === "agent.suspended") {
      this.resolveAsksForAgent(event.agentId);
    }
  }

  private trackFolder(event: PromptopolisEvent): void {
    if (event.kind === "agent.exited") this.foldersInUse.delete(event.agentId);
    if (event.kind === "agent.spawned" && event.parentAgentId === undefined) {
      this.foldersInUse.set(event.agentId, event.cwd);
    }
    if (event.kind === "agent.session_started" && event.cwd !== undefined) {
      this.foldersInUse.set(event.agentId, event.cwd);
    }
  }

  /**
   * Hand an agent another message, mid-turn or idle. Continues its session when no process
   * runs it.
   *
   * @param agentId - the target agent
   * @param text    - the follow-up message (trimmed here)
   * @param extras  - images can go without a text
   * @returns whether it was accepted, with a reason when not
   */
  async followUp(
    agentId: string,
    text: string,
    extras: MessageExtras = {},
  ): Promise<FollowUpResult> {
    const trimmed = text.trim();
    if (!trimmed && !extras.images?.length) return { ok: false, reason: "empty message" };
    const earlier = this.resuming.get(agentId);
    if (earlier) {
      await earlier;
      return this.followUp(agentId, trimmed, extras);
    }
    const handle = this.agents.get(agentId);
    if (handle?.isRunning()) return handle.followUp(trimmed, extras);
    const resuming = this.resume(agentId, trimmed, extras);
    this.resuming.set(agentId, resuming);
    return resuming.finally(() => this.resuming.delete(agentId));
  }

  private async resume(
    agentId: string,
    prompt: string,
    extras: MessageExtras,
  ): Promise<FollowUpResult> {
    const logPath = this.logs.get(agentId);
    if (logPath === undefined) return { ok: false, reason: "unknown agent" };
    await this.agents.get(agentId)?.done;
    const events = parseLog(readFileSync(logPath, "utf8"));
    const continuation = continuationOf(agentId, events);
    if (!continuation.ok) return continuation;
    const { rosterName, cwd, project = cwd } = continuation.options;
    const isLeftOut = rosterName !== undefined && !this.findMember(rosterName, cwd, project);
    if (isLeftOut && !this.hooks.isTrusted(project)) {
      const reason = `${rosterName} is saved in a project you haven't trusted. Trust it under New task first.`;
      return { ok: false, reason };
    }
    this.start({ ...continuation.options, ...extras, prompt, logPath });
    return { ok: true };
  }

  /**
   * What a message can use. A running agent answers for itself, because it keeps what it
   * started with when the user changes their mind about the project.
   */
  async choicesFor({ folder, agentId }: ReadChoicesRequest): Promise<SessionChoices> {
    const handle = agentId === undefined ? undefined : this.agents.get(agentId);
    try {
      if (handle?.isRunning()) return await handle.choices();
    } catch (error) {
      console.warn(`[agent] ${agentId} couldn't list its commands`, error);
    }
    return readChoices(folder, this.hooks.isTrusted(projectRoot(folder)));
  }

  /** Claude Code's session ids of every agent started here. */
  sessionIds(): ReadonlySet<string> {
    return new Set([...this.agents.values()].map((handle) => handle.sessionId()));
  }

  /** Changes a project's agents that are already running. New and continued ones ask `trustIn`. */
  setTrust(project: string, trust: Trust): void {
    for (const handle of this.agents.values()) {
      if (handle.project === project) handle.setTrust(trust);
    }
  }

  /** Removes a task's copy, unless an agent works in it or something in it would be lost. */
  async removeCopy(path: string): Promise<RemoveCopyResult> {
    if ([...this.foldersInUse.values()].includes(path)) {
      return { ok: false, reason: "An agent still works in it. End its session first." };
    }
    return removeCopy(path);
  }

  /** The logs of ended sessions, which nothing needs any more. */
  async endedLogs(): Promise<SavedLogs> {
    if (!this.isRestored) return NO_SAVED_LOGS;
    return measureLogs(this.hooks.sessionsDir, (path) => this.isOpenLog(path));
  }

  /** @throws when the open sessions aren't known, or a log can't be deleted */
  async deleteEndedLogs(): Promise<void> {
    if (!this.isRestored) throw new Error("the open sessions aren't known");
    const deleted = new Set(
      await deleteLogs(this.hooks.sessionsDir, (path) => this.isOpenLog(path)),
    );
    for (const [agentId, path] of this.logs) if (deleted.has(path)) this.logs.delete(agentId);
  }

  private isOpenLog(logPath: string): boolean {
    return [...this.logs].some(([id, path]) => path === logPath && this.foldersInUse.has(id));
  }

  /** End one agent's current turn, keeping its session. */
  interrupt(agentId: string): void {
    void this.agents.get(agentId)?.interrupt();
  }

  /** End one agent's session for good, whether or not a process runs it. */
  async stop(agentId: string): Promise<void> {
    await this.resuming.get(agentId);
    const handle = this.agents.get(agentId);
    if (handle?.isRunning()) {
      handle.stop();
      return;
    }
    const logPath = this.logs.get(agentId);
    // Already ended.
    if (logPath === undefined || !this.foldersInUse.has(agentId)) return;
    await handle?.done;
    const ending = { kind: "agent.exited", source: "user", agentId, sessionId: null } as const;
    this.publish(await appendToLog(logPath, { ...ending, code: 0, reason: "stopped" }));
  }

  /** End every process but no session — window close / app quit. */
  suspendAll(): void {
    for (const handle of this.agents.values()) handle.suspend();
  }

  /** Resolves when every ended process is gone and its log is on disk. */
  async settled(): Promise<void> {
    await Promise.all([...this.agents.values()].map((handle) => handle.done));
  }

  /** The renderer confirmed receipt of an ask: cancel the undeliverable timer
   *  and wait for the user as long as it takes. */
  ackAsk(id: string): void {
    const entry = this.pendingAsks.get(id);
    if (entry) clearTimeout(entry.ackTimer);
  }

  /** The user answered an ask in the encounter screen. */
  answer({ id, ...reply }: PermissionAnswer): void {
    this.discardAsk(id)?.resolve(reply);
  }

  /** Fail every outstanding ask closed — the renderer is gone (window closed or
   *  crashed) so nothing can answer them. */
  failAllAsks(): void {
    for (const id of [...this.pendingAsks.keys()]) {
      this.discardAsk(id)?.resolve(REFUSED);
    }
  }

  /**
   * Every event from every known session log, for the renderer's on-mount
   * replay.
   *
   * @returns the concatenated events (order across logs does not matter — de-dup
   *          is per agent)
   */
  snapshot(): PromptopolisEvent[] {
    const all: PromptopolisEvent[] = [];
    for (const logPath of this.logs.values()) {
      try {
        for (const event of parseLog(readFileSync(logPath, "utf8"))) all.push(event);
      } catch {
        // Missing/unreadable log — skip.
      }
    }
    return all;
  }

  private discardAsk(id: string): PendingAsk | undefined {
    const entry = this.pendingAsks.get(id);
    if (!entry) return undefined;
    clearTimeout(entry.ackTimer);
    this.pendingAsks.delete(id);
    return entry;
  }

  private resolveAsksForAgent(agentId: string): void {
    for (const [id, entry] of this.pendingAsks) {
      if (entry.agentId === agentId) this.discardAsk(id)?.resolve(REFUSED);
    }
  }

  private resolveAsksForSession(sessionAgentId: string): void {
    for (const [id, entry] of this.pendingAsks) {
      if (entry.sessionAgentId === sessionAgentId) this.discardAsk(id)?.resolve(REFUSED);
    }
  }
}
