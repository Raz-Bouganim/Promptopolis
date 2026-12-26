import type { CanUseTool, HookCallback } from "@anthropic-ai/claude-agent-sdk";
import { toolVerdict } from "../core/agent-class/registry.ts";
import type { ToolInput } from "../core/events.ts";
import { QUESTION_TOOL } from "../core/questions.ts";
import type { AskReply, PermissionAsk } from "../shared/permissions.ts";
import type { ToolCallOwners } from "./tool-call-owners.ts";
import type { EventDraft } from "./translate.ts";

interface ToolGateOptions {
  agentClass: string;
  owners: ToolCallOwners;
  emit: (draft: EventDraft) => void;
  sessionId: () => string | null;
  requestPermission: (ask: PermissionAsk) => Promise<AskReply>;
}

export interface ToolGate {
  /** Class limits. A hook, because a call the user's settings already allow never
   *  reaches `canUseTool`. */
  enforceClass: HookCallback;
  /** The user's say, including their answer to an agent's question. */
  canUseTool: CanUseTool;
}

/** Refuses once the call is gone, such as when its turn was interrupted. */
function withdrawn(signal: AbortSignal): Promise<AskReply> {
  return new Promise((resolve) => {
    const refuse = (): void => resolve({ decision: "refuse" });
    if (signal.aborted) refuse();
    else signal.addEventListener("abort", refuse, { once: true });
  });
}

/** Everything that decides whether a session's tool call runs. */
export function toolGate(opts: ToolGateOptions): ToolGate {
  const { agentClass, owners, emit, requestPermission } = opts;

  const enforceClass: HookCallback = async (hook) => {
    if (hook.hook_event_name !== "PreToolUse") return {};
    const input = (hook.tool_input ?? {}) as ToolInput;
    const verdict = toolVerdict(agentClass, hook.tool_name, input);
    if (verdict.kind === "pass") return {};

    if (verdict.kind === "deny") {
      // Logged as an ask the class answered, so the refusal doesn't read as a failure.
      const call = {
        agentId: owners.resolve(hook.tool_use_id).id,
        sessionId: opts.sessionId(),
        toolCallId: hook.tool_use_id,
      };
      emit({
        ...call,
        kind: "permission.requested",
        source: "agent",
        tool: hook.tool_name,
        input,
      });
      emit({ ...call, kind: "permission.resolved", source: "system", decision: "refuse" });
    }
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: verdict.kind,
        permissionDecisionReason: verdict.reason,
      },
    };
  };

  const canUseTool: CanUseTool = async (tool, input, options) => {
    const { toolUseID, title, decisionReason, suggestions, signal } = options;
    const asker = owners.resolve(toolUseID);
    const call = { agentId: asker.id, sessionId: opts.sessionId(), toolCallId: toolUseID };
    emit({ ...call, kind: "permission.requested", source: "agent", tool, input });

    const isQuestion = tool === QUESTION_TOOL;
    const asked = requestPermission({
      agentId: asker.id,
      agentName: asker.name,
      toolCallId: toolUseID,
      tool,
      input,
      // The class asks again next time, so "Always" would be a false promise.
      canRemember:
        (suggestions?.length ?? 0) > 0 && toolVerdict(agentClass, tool, input).kind !== "ask",
      ...(title ? { title } : {}),
      ...(decisionReason ? { reason: decisionReason } : {}),
    });
    const reply = await Promise.race([asked, withdrawn(signal)]);
    // A question allowed without an answer would reach the agent as an empty one.
    const decision = isQuestion && !reply.answers ? "refuse" : reply.decision;
    const answers = isQuestion && decision !== "refuse" ? reply.answers : undefined;

    emit({
      ...call,
      kind: "permission.resolved",
      source: signal.aborted ? "system" : "user",
      decision,
      ...(answers ? { answers } : {}),
    });

    if (decision === "refuse") {
      const message = isQuestion
        ? "The user skipped this question."
        : "Refused in the encounter screen.";
      return { behavior: "deny", message };
    }
    return {
      behavior: "allow",
      updatedInput: answers ? { ...input, answers } : input,
      ...(decision === "allow_always" ? { updatedPermissions: suggestions ?? [] } : {}),
    };
  };

  return { enforceClass, canUseTool };
}
