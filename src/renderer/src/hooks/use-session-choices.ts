import { useEffect, useState } from "react";
import type { SessionChoices } from "../../../core/session-choices.ts";

/** What a message can use. `failed` when Claude Code couldn't say. */
export type ChoicesReading = SessionChoices | "loading" | "failed";

/**
 * @param agentId - who gets the message, while it runs
 * @param isTrusted - whether the project's own commands count, so a change is read again
 */
export function useSessionChoices(
  folder: string,
  { agentId, isTrusted = false }: { agentId?: string | undefined; isTrusted?: boolean },
): ChoicesReading {
  const [read, setRead] = useState<{ folder: string; reading: ChoicesReading } | null>(null);
  useEffect(() => {
    if (!folder || !window.promptopolis) return;
    let isStale = false;
    const keep = (reading: ChoicesReading): void => {
      if (!isStale) setRead({ folder, reading });
    };
    window.promptopolis
      .readChoices({ folder, ...(agentId !== undefined && { agentId }) })
      .then(keep)
      .catch((error: unknown) => {
        console.warn("the commands and models couldn't be read", error);
        keep("failed");
      });
    return () => {
      isStale = true;
    };
  }, [folder, agentId, isTrusted]);
  return read?.folder === folder ? read.reading : "loading";
}
