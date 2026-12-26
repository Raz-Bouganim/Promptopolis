import { useEffect, useState } from "react";
import type { WorldState } from "../../../core/world.ts";
import type { PermissionAskEnvelope } from "../../../shared/ipc.ts";
import type { AskReply } from "../../../shared/permissions.ts";

export interface Asks {
  /** What agents are stopped on, oldest first. */
  readonly open: readonly PermissionAskEnvelope[];
  answer: (id: string, reply: AskReply) => void;
}

/** An ask is open only while its agent is still stopped on it. */
export function useAsks(world: WorldState): Asks {
  const [received, setReceived] = useState<readonly PermissionAskEnvelope[]>([]);

  useEffect(() => {
    if (!window.promptopolis) return;
    return window.promptopolis.onPermissionAsk((envelope) => {
      setReceived((all) => [...all, envelope]);
    });
  }, []);

  return {
    open: received.filter(({ ask }) =>
      world.agents[ask.agentId]?.pendingPermissions.some((p) => p.toolCallId === ask.toolCallId),
    ),
    answer(id, reply) {
      window.promptopolis.answerPermission({ id, ...reply });
      setReceived((all) => all.filter((e) => e.id !== id));
    },
  };
}
