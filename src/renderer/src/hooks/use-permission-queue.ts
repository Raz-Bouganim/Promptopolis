/**
 * Subscribes to `canUseTool` asks from main and queues them, so a second
 * agent's encounter can't clobber the first one that is still on screen. The
 * encounter dialog renders `current`; answering it advances the queue.
 */

import { useEffect, useState } from "react";
import type { PermissionAskEnvelope } from "../../../shared/ipc.ts";
import type { WorldState } from "../../../core/world.ts";
import type { AskReply } from "../../../shared/permissions.ts";

export interface PermissionQueue {
  /** The ask to show now, if any. */
  current: PermissionAskEnvelope | undefined;
  /** How many more are waiting behind `current`. */
  waiting: number;
  /** Answer `current` and advance to the next. No-op when the queue is empty. */
  answer: (reply: AskReply) => void;
}

/**
 * @param world - an ask shows only while its agent is still stopped on it
 * @returns the current ask, the backlog count, and an `answer` callback
 */
export function usePermissionQueue(world: WorldState): PermissionQueue {
  const [queue, setQueue] = useState<PermissionAskEnvelope[]>([]);

  useEffect(() => {
    if (!window.promptopolis) return;
    return window.promptopolis.onPermissionAsk((envelope) => {
      setQueue((q) => [...q, envelope]);
    });
  }, []);

  const live = queue.filter(({ ask }) =>
    world.agents[ask.agentId]?.pendingPermissions.some((p) => p.toolCallId === ask.toolCallId),
  );
  const current = live[0];

  const answer = (reply: AskReply): void => {
    if (!current) return;
    window.promptopolis.answerPermission({ id: current.id, ...reply });
    setQueue((q) => q.filter((e) => e.id !== current.id));
  };

  return { current, waiting: Math.max(0, live.length - 1), answer };
}
