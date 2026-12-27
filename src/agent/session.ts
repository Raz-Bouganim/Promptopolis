/**
 * Runs ONE `claude` session and turns its stream into event-log lines. With its
 * helpers in this folder, the only place that knows the Agent SDK: everything
 * downstream sees the NDJSON log.
 *
 * One `query()` stays open for the whole session and reads the user's messages from a
 * queue, so a message can arrive mid-turn and a turn can be interrupted.
 */

import { randomUUID } from "node:crypto";
import { query, type Query } from "@anthropic-ai/claude-agent-sdk";
import type { PromptopolisEvent } from "../core/events.ts";
import { hasOpenShell, toolsForClass } from "../core/agent-class/registry.ts";
import type { AskReply, PermissionAsk } from "../shared/permissions.ts";
import { contextMeter } from "./context-meter.ts";
import { EventLog } from "./event-log.ts";
import { promptQueue } from "./prompt-queue.ts";
import { quietWatch } from "./quiet-watch.ts";
import { toolCallOwners } from "./tool-call-owners.ts";
import { toolGate } from "./tool-gate.ts";
import { translate, type EventDraft } from "./translate.ts";

export interface SpawnAgentOptions {
  agentId: string;
  name: string;
  agentClass: string;
  cwd: string;
  /** The session to continue, in the log it has. Starts a new one when left out. */
  resume?: string;
  /** Has Claude Code run it in a copy of the project with this name, on a branch of its own. */
  copyName?: string;
  /** The project `cwd` belongs to, for it and its subagents. Defaults to `cwd`. */
  project?: string;
  prompt: string;
  /** The `.claude/agents` name to run as. Claude Code runs a plain agent when it finds none. */
  rosterName?: string;
  /** Added to the system prompt. */
  introduction?: string;
  /** Absolute path for this session's NDJSON log. */
  logPath: string;
  /** The encounter screen. Defaults to allow-once, which skips questions. */
  requestPermission?: (ask: PermissionAsk) => Promise<AskReply>;
  /** Called for every event as it is appended — the live feed for a renderer. */
  onEvent?: (event: PromptopolisEvent) => void;
}

export interface FollowUpResult {
  ok: boolean;
  /** Why the follow-up was rejected, when `ok` is false. */
  reason?: string;
}

export interface AgentHandle {
  agentId: string;
  logPath: string;
  /** Claude Code's id for the session, known before it starts. */
  sessionId: () => string;
  /** Whether a process still runs the session. */
  isRunning: () => boolean;
  /** Resolves when the process is done and the log has flushed. A quiet agent awaiting a
   *  message has NOT resolved this. */
  done: Promise<void>;
  /** Hand the session another message. Mid-turn, the agent reads it at its next step.
   *  Rejected only once the process is done. */
  followUp: (text: string) => FollowUpResult;
  /** End the current turn and its background work, keeping the session. */
  interrupt: () => Promise<void>;
  /** End the session: writes a clean `agent.exited`, then flushes and closes the log. */
  stop: () => void;
  /** End the process but not the session, which `resume` continues. */
  suspend: () => void;
}

/** What Claude Code printed before it stopped says more than the exit code before it. */
function failureReason(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return (message.split("stderr:").at(-1) ?? message).trim();
}

export function spawnAgent(opts: SpawnAgentOptions): AgentHandle {
  const abort = new AbortController();
  const prompts = promptQueue();
  const owners = toolCallOwners(opts.agentId, opts.name);
  let stream: Query | null = null;
  const firstSessionId = opts.resume ?? randomUUID();
  /** `null` until the session starts. */
  let sessionId: string | null = null;
  /** Changes when the session starts in its own copy. */
  let workFolder = opts.cwd;
  let isQuiet = false;
  let isOver = false;

  const log = new EventLog(opts.logPath, (err) => {
    // Without a log the session can't be persisted, so it ends.
    exit(null, `log write failed: ${err.message}`);
    abort.abort();
  });

  const emit = (draft: EventDraft): void => {
    if (isOver) return;
    // Each turn announces the same session again.
    if (draft.kind === "agent.session_started" && draft.sessionId === sessionId) return;
    const event = log.append(
      draft.kind === "agent.spawned" ? { ...draft, project: opts.project ?? opts.cwd } : draft,
    );
    if (event.kind === "agent.session_started") {
      sessionId = event.sessionId;
      workFolder = event.cwd ?? workFolder;
    }
    owners.track(event);
    opts.onEvent?.(event);
  };

  const exit = (code: number | null, reason: string): void => {
    emit({
      kind: "agent.exited",
      source: "system",
      agentId: opts.agentId,
      sessionId,
      code,
      reason,
    });
    isOver = true;
  };

  const suspend = (reason?: string): void => {
    emit({
      kind: "agent.suspended",
      source: "system",
      agentId: opts.agentId,
      sessionId: sessionId ?? firstSessionId,
      ...(reason !== undefined && { reason }),
    });
    isOver = true;
  };

  /** Before a session starts there is nothing to continue. */
  const canContinue = (): boolean => sessionId !== null || opts.resume !== undefined;

  const fail = (reason: string): void => {
    if (canContinue()) suspend(reason);
    else exit(null, reason);
  };

  const end = (): void => {
    prompts.close();
    abort.abort();
  };

  const send = (text: string): void => {
    isQuiet = false;
    emit({ kind: "agent.prompt", source: "user", agentId: opts.agentId, sessionId, text });
    prompts.push(text);
  };

  const { enforceClass, canUseTool } = toolGate({
    agentClass: opts.agentClass,
    owners,
    emit,
    sessionId: () => sessionId,
    requestPermission:
      opts.requestPermission ?? (() => Promise.resolve({ decision: "allow_once" })),
  });

  const run = async (): Promise<void> => {
    const classTools = toolsForClass(opts.agentClass);
    stream = query({
      prompt: prompts,
      options: {
        cwd: opts.cwd,
        ...(opts.copyName !== undefined && {
          // A continued session goes back to its copy by itself.
          ...(opts.resume === undefined && { extraArgs: { worktree: opts.copyName } }),
          // A copy holds only committed files, so agents and settings are read from the original.
          projectConfigRoot: opts.cwd,
        }),
        ...(opts.resume === undefined ? { sessionId: firstSessionId } : { resume: opts.resume }),
        abortController: abort,
        // Without the preset the SDK sends almost no instructions.
        systemPrompt: {
          type: "preset",
          preset: "claude_code",
          ...(opts.introduction !== undefined && { append: opts.introduction }),
        },
        // Its tools and the class's are both limits: only what is in both is left.
        ...(opts.rosterName !== undefined && { agent: opts.rosterName }),
        // Replaces the whole environment, so it has to carry the user's.
        env: { ...process.env, CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS: "1" },
        // Classes are permissions, not costumes: a hard cap on the built-in tool
        // set, applied before the model sees it.
        ...(classTools ? { tools: classTools } : {}),
        // Commands embedded in a skill run without passing the `PreToolUse` hook.
        ...(hasOpenShell(opts.agentClass)
          ? {}
          : { settings: { disableSkillShellExecution: true } }),
        // A subagent's prose too, not just its tool calls, so it gets a thought bubble.
        forwardSubagentText: true,
        canUseTool,
        hooks: { PreToolUse: [{ hooks: [enforceClass], onFailure: "block" }] },
      },
    });

    const measureContext = contextMeter(stream, (reading) => {
      emit({
        kind: "context.measured",
        source: "system",
        agentId: opts.agentId,
        sessionId,
        ...reading,
      });
    });
    const watchQuiet = quietWatch();

    for await (const msg of stream) {
      if (isOver) return;
      for (const draft of translate(msg, opts.agentId, sessionId, workFolder)) emit(draft);

      const isMainReply = msg.type === "assistant" && msg.parent_tool_use_id === null;
      if (isMainReply || msg.type === "result") void measureContext();

      const change = watchQuiet(msg);
      if (change) isQuiet = change === "quiet";
      if (change === "quiet") {
        emit({ kind: "agent.stream_closed", source: "system", agentId: opts.agentId, sessionId });
      }
    }
    fail(sessionId === null ? "ended before the session started" : "ended unexpectedly");
  };

  if (opts.resume === undefined) {
    emit({
      kind: "agent.spawned",
      source: "agent",
      agentId: opts.agentId,
      sessionId: null,
      name: opts.name,
      agentClass: opts.agentClass,
      ...(opts.rosterName !== undefined && { rosterName: opts.rosterName }),
      cwd: opts.cwd,
    });
  } else {
    emit({
      kind: "agent.resumed",
      source: "user",
      agentId: opts.agentId,
      sessionId: opts.resume,
    });
  }
  send(opts.prompt);

  const done = run()
    .catch((err: unknown) => fail(failureReason(err)))
    .then(() => log.close())
    .catch(() => {});

  return {
    agentId: opts.agentId,
    logPath: opts.logPath,
    sessionId: () => sessionId ?? firstSessionId,
    isRunning: () => !isOver,
    done,

    followUp(text) {
      if (isOver) return { ok: false, reason: "the agent has finished" };
      send(text);
      return { ok: true };
    },

    async interrupt() {
      if (isOver || isQuiet) return;
      try {
        await stream?.interrupt();
      } catch {
        // Rejects only when the process is gone, which `run` reports.
      }
    },

    stop() {
      exit(isQuiet ? 0 : null, "stopped");
      end();
    },

    suspend() {
      if (canContinue()) suspend();
      else exit(null, "closed before the session started");
      end();
    },
  };
}
