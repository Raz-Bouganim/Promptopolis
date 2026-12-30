/**
 * The event log schema.
 *
 * An event is one line of the append-only NDJSON log that the agent side writes
 * to disk. The reducer (see `reducer.ts`) is the ONLY consumer that turns these
 * into world state, and it does so purely — so everything the map needs to be
 * rebuilt later must be captured here, in the event, at write time.
 *
 * Every field is `readonly`: an event is an immutable historical fact. The
 * reducer reads events and never mutates them.
 *
 * Rules baked into this file:
 *  - `source` is present on every event from day one (attach-mode + repo/CI
 *    events later reuse the same pipeline).
 *  - `ts` is stamped by the writer (agent side), never read by the reducer as
 *    wall-clock. The reducer may store it; time-dependent *decisions* live in
 *    selectors that take `now` explicitly.
 *  - `seq` is a monotonic per-log counter, and de-dup is keyed off it
 *    PER AGENT — never a single world-global counter, since two agents write
 *    two logs that both start at seq 1.
 */

import type { Answers } from "./questions.ts";
import type { Trust } from "./trust.ts";

export const SCHEMA_VERSION = 1 as const;

/** Where an event originated. Only `agent` exists in Phase 0; the rest are
 *  wired through the same reducer so adding them later is data, not plumbing. */
export type EventSource = "agent" | "repo" | "system" | "user";

export type Room = "library" | "forge" | "gym" | "center";
/** `hall` is not a room: agents arrive, wait and idle there, and do work no room covers. */
export type Location = Room | "hall";

/** Raw tool input, as emitted by the SDK. Kept whole and opaque so
 *  classification can improve later without a schema change. */
export type ToolInput = Readonly<Record<string, unknown>>;

export type RateLimitStatus = "allowed" | "allowed_warning" | "rejected";

export interface RateLimitWindow {
  /** 0-1, not 0-100 — the SDK sends a fraction here, unlike its `/usage` response. */
  readonly utilization: number;
  /** Epoch ms. The SDK reports seconds; `translate` converts. */
  readonly resetsAt: number;
}

/** A window is `null` when the SDK didn't report it — API-key, Bedrock and Vertex have none. */
export interface RateLimitReading {
  readonly status: RateLimitStatus;
  readonly fiveHour: RateLimitWindow | null;
  readonly sevenDay: RateLimitWindow | null;
}

interface EventBase {
  readonly v: typeof SCHEMA_VERSION;
  /** Monotonic per-log sequence, assigned by the writer. De-dup keys off this
   *  per agent (see the file header). */
  readonly seq: number;
  /** ISO-8601, stamped by the writer. Never used as `now` by the reducer. */
  readonly ts: string;
  readonly source: EventSource;
  /** Promptopolis's stable id for the sprite. Survives session restarts. */
  readonly agentId: string;
  /** Claude Code's own session id, once known. */
  readonly sessionId: string | null;
}

/** A roster agent (or one-off) has been created as a process we supervise.
 *
 * A subagent (a Task/Agent dispatch) is also an `agent.spawned` — same event,
 * with `parentAgentId` set to the dispatcher. It is NOT a separate process or
 * session: the SDK runs it inside the parent's stream, tagged with
 * `parent_tool_use_id`, and `translate` mints a stable child id from that. */
export interface AgentSpawnedEvent extends EventBase {
  readonly kind: "agent.spawned";
  readonly name: string;
  /** The role, a hard cap on tools. For a subagent its `subagent_type`, such as
   *  `general-purpose`, which limits nothing: it shares its parent's cap. */
  readonly agentClass: string;
  readonly cwd: string;
  /** The folder of the project `cwd` belongs to. Absent in older logs, where it is `cwd`. */
  readonly project?: string;
  /** The roster member it was started as. Absent for a one-off. */
  readonly rosterName?: string;
  /** Set only when this agent is a subagent: the Promptopolis id of the agent that
   *  dispatched it. The renderer tethers the child sprite to this parent and
   *  makes it follow. Absent for a agent the user started. Deep nesting
   *  (a subagent spawning a subagent) tethers to the session root, not the
   *  intermediate agent — `translate` only knows the root. */
  readonly parentAgentId?: string;
}

/** The claude process reported its session id (stream-json `system/init`). */
export interface SessionStartedEvent extends EventBase {
  readonly kind: "agent.session_started";
  readonly sessionId: string;
  /** Where the session really runs: the task's own copy when it has one. Absent in older logs. */
  readonly cwd?: string;
}

/** How the session's calls are decided from now on, as Claude Code reports it. */
export interface PermissionModeSetEvent extends EventBase {
  readonly kind: "permission.mode_set";
  readonly mode: Trust;
}

/** The model the session answers with from now on. */
export interface ModelSetEvent extends EventBase {
  readonly kind: "model.set";
  /** A full id from Claude Code, or with source `user` the short name that was picked. */
  readonly model: string;
}

/** A user turn was handed to the session — the initial task, or a follow-up
 *  sent to a live or idle agent. Recorded so the conversation's
 *  full history and the journal are rebuildable from the log alone
 *  (VISION decision #3). `source` is `"user"`. */
export interface AgentPromptEvent extends EventBase {
  readonly kind: "agent.prompt";
  /** The user's message for this turn, verbatim. `""` when it is only images. */
  readonly text: string;
  /** The names of the images sent with it. Claude Code keeps the images themselves. */
  readonly images?: readonly string[];
}

/** One turn ended. The agent is still there, and may resume by itself while background
 *  work runs, until `agent.stream_closed`. */
export interface AgentTurnFinishedEvent extends EventBase {
  readonly kind: "agent.turn_finished";
  /** Absent when the turn ran to its end. */
  readonly outcome?: "interrupted" | "failed";
  /** Why it failed, in one line. */
  readonly reason?: string;
}

/** Nothing in the session is running any more, background work included. */
export interface AgentStreamClosedEvent extends EventBase {
  readonly kind: "agent.stream_closed";
}

/** The model started a tool call. Drives the walk to a room. */
export interface ToolStartedEvent extends EventBase {
  readonly kind: "tool.started";
  readonly toolCallId: string;
  readonly tool: string;
  readonly input: ToolInput;
}

/** A tool call finished (result or error). */
export interface ToolFinishedEvent extends EventBase {
  readonly kind: "tool.finished";
  readonly toolCallId: string;
  /** The tool name is often not on the result frame; the reducer pairs by
   *  `toolCallId` and does not need it. Present when the writer knows it. */
  readonly tool?: string;
  readonly ok: boolean;
  /** Shell commands only. Absent when the command didn't run to its end in the call. */
  readonly exitCode?: number;
  /** Short human summary for the journal, e.g. "+42 / -7". Optional. */
  readonly summary?: string;
}

/** The model is producing extended-thinking reasoning, no tool in flight. The
 *  bubble-sized summary is all that is kept — the full reasoning is never
 *  written to the log. Visible assistant prose is a separate `agent.message`. */
export interface AgentThinkingEvent extends EventBase {
  readonly kind: "agent.thinking";
  /** One-line thought bubble, if there is text to show. */
  readonly thought?: string;
  /** `reasoning` = an extended-thinking block, the only value emitted now.
   *  `prose` is legacy — visible prose is its own `agent.message` event; old
   *  logs may still carry an `agent.thinking` with this channel. */
  readonly channel?: "reasoning" | "prose";
}

/** One complete block of visible assistant prose — the agent's actual reply,
 *  verbatim. Captured so a multi-turn conversation can be read back in the focus
 *  view and the journal (finding #2 from the Phase 0 pass test); the reducer
 *  also derives the one-line thought bubble from it. Extended-thinking blocks
 *  are NOT carried here — that stays in `agent.thinking`. */
export interface AgentMessageEvent extends EventBase {
  readonly kind: "agent.message";
  /** The assistant's text for this block, verbatim. */
  readonly text: string;
}

/** Compaction ran, so the last `context.measured` no longer holds. */
export interface SessionCompactedEvent extends EventBase {
  readonly kind: "session.compacted";
  readonly trigger?: string;
}

/** How full a session's context is. */
export interface ContextReading {
  readonly usedTokens: number;
  /** Where auto-compaction starts, or the full window when it is off. */
  readonly limitTokens: number;
}

/** Main agent only: the SDK doesn't report a subagent's context. */
export interface ContextMeasuredEvent extends EventBase, ContextReading {
  readonly kind: "context.measured";
}

/** A `canUseTool` request is pending — the agent is paused on the user. */
export interface PermissionRequestedEvent extends EventBase {
  readonly kind: "permission.requested";
  readonly toolCallId: string;
  readonly tool: string;
  readonly input: ToolInput;
}

/** A call was decided: by the user, or with source `system` by auto mode or an interrupt. */
export interface PermissionResolvedEvent extends EventBase {
  readonly kind: "permission.resolved";
  readonly toolCallId: string;
  readonly decision: "allow_once" | "allow_always" | "refuse";
  /** Why auto mode refused it. */
  readonly reason?: string;
  /** What the user answered, when the call was a question. */
  readonly answers?: Answers;
}

/** Account-wide, not per-agent: `agentId` only records which stream carried it. */
export interface RateLimitUpdatedEvent extends EventBase, RateLimitReading {
  readonly kind: "rate_limit.updated";
}

/** The agent's process is gone, but its session can go on later. */
export interface AgentSuspendedEvent extends EventBase {
  readonly kind: "agent.suspended";
  /** What went wrong. Absent when Promptopolis was closed. */
  readonly reason?: string;
}

/** A new process took a suspended session up again. */
export interface AgentResumedEvent extends EventBase {
  readonly kind: "agent.resumed";
}

/** The session ended for good. */
export interface AgentExitedEvent extends EventBase {
  readonly kind: "agent.exited";
  readonly code: number | null;
  /** Why it ended: "stopped" by the user, a subagent's final status, or an error. */
  readonly reason?: string;
}

export type PromptopolisEvent =
  | AgentSpawnedEvent
  | SessionStartedEvent
  | PermissionModeSetEvent
  | ModelSetEvent
  | AgentPromptEvent
  | AgentTurnFinishedEvent
  | AgentStreamClosedEvent
  | ToolStartedEvent
  | ToolFinishedEvent
  | AgentThinkingEvent
  | AgentMessageEvent
  | SessionCompactedEvent
  | ContextMeasuredEvent
  | PermissionRequestedEvent
  | PermissionResolvedEvent
  | RateLimitUpdatedEvent
  | AgentSuspendedEvent
  | AgentResumedEvent
  | AgentExitedEvent;

export type EventKind = PromptopolisEvent["kind"];
