/**
 * Owns every agent process this session and the outstanding `canUseTool` asks.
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
import { join } from "node:path";
import { hideCopiesFromGit, removeCopy } from "../agent/task-copies.ts";
import { projectRoot } from "../agent/project-root.ts";
import { readRoster } from "../agent/roster.ts";
import { spawnAgent, type AgentHandle } from "../agent/session.ts";
import type { RemoveCopyResult } from "../core/copies.ts";
import type { PromptopolisEvent } from "../core/events.ts";
import type { Trust } from "../core/trust.ts";
import { parseLog } from "../core/log.ts";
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
  private readonly pendingAsks = new Map<string, PendingAsk>();
  /** The folder of every running session, by its root agent. */
  private readonly foldersInUse = new Map<string, string>();

  constructor(hooks: SupervisorHooks) {
    this.hooks = hooks;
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
    const logPath = join(this.hooks.sessionsDir, `${agentId}.ndjson`);
    const cwd = normalizeCwd(req.cwd);
    const project = projectRoot(cwd);
    const { rosterName } = req;
    const member =
      rosterName === undefined ? null : readRoster(cwd).find((m) => m.name === rosterName);
    if (member === undefined) throw new Error(`no agent file for ${rosterName}`);
    const introduction = this.hooks.introduction();
    if (req.hasOwnCopy) await hideCopiesFromGit(project);

    const handle = spawnAgent({
      agentId,
      name: req.name,
      agentClass: member?.agentClass ?? req.agentClass,
      ...(member && { rosterName: member.name }),
      ...(introduction !== null && { introduction }),
      cwd,
      ...(req.hasOwnCopy && { copyName: copyName(req.prompt, randomUUID().slice(0, 4)) }),
      project,
      trust: this.hooks.trustIn(project),
      prompt: req.prompt,
      logPath,
      onEvent: (event: PromptopolisEvent) => {
        this.hooks.send(this.hooks.agentEventChannel, event);
        if (event.kind === "agent.session_started" && event.cwd !== undefined) {
          this.foldersInUse.set(event.agentId, event.cwd);
        }
        this.hooks.onEvent(event);
        if (event.kind === "agent.exited") {
          this.foldersInUse.delete(event.agentId);
          this.resolveAsksForAgent(event.agentId);
        }
      },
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

    this.agents.set(agentId, handle);
    void handle.done.finally(() => {
      // Session gone — fail every ask under it, root's and subagents'.
      this.resolveAsksForSession(agentId);
    });

    return { agentId, logPath, project };
  }

  /**
   * Hand an agent another message, mid-turn or idle.
   *
   * @param agentId - the target agent
   * @param text    - the follow-up message (trimmed here)
   * @returns whether it was accepted, with a reason when not
   */
  followUp(agentId: string, text: string): FollowUpResult {
    const handle = this.agents.get(agentId);
    if (!handle) return { ok: false, reason: "unknown agent" };
    const trimmed = text.trim();
    if (!trimmed) return { ok: false, reason: "empty message" };
    return handle.followUp(trimmed);
  }

  /** Claude Code's session ids of every agent started here. */
  sessionIds(): ReadonlySet<string> {
    return new Set([...this.agents.values()].map((handle) => handle.sessionId()));
  }

  /** Changes a project's agents that are already running. New ones ask `trustIn`. */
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

  /** End one agent's current turn, keeping its session. */
  interrupt(agentId: string): void {
    void this.agents.get(agentId)?.interrupt();
  }

  /** Stop one agent (flushes and closes its log). */
  stop(agentId: string): void {
    this.agents.get(agentId)?.stop();
  }

  /** Stop every agent — window close / app quit. */
  stopAll(): void {
    for (const handle of this.agents.values()) handle.stop();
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
    for (const handle of this.agents.values()) {
      try {
        all.push(...parseLog(readFileSync(handle.logPath, "utf8")));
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
