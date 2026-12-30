import { useCallback, useEffect, useRef, useState } from "react";
import type { RosterDraft, RosterMember } from "../../../core/roster.ts";
import type { SaveToRosterResult } from "../../../shared/ipc.ts";

export interface Roster {
  members: readonly RosterMember[];
  /** Why the agent files couldn't be read, or `null`. */
  problem: string | null;
  save: (draft: RosterDraft, project: string | null) => Promise<SaveToRosterResult>;
}

/**
 * The agents saved for a folder. Read again whenever the window gets the focus back, because
 * the files are also edited outside the app.
 *
 * @param folder    - `null` for only the user's own
 * @param isTrusted - whether the folder's agents count, so a change is read again
 */
export function useRoster(folder: string | null, isTrusted: boolean): Roster {
  const [members, setMembers] = useState<readonly RosterMember[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const latestRead = useRef(0);

  const read = useCallback(async (): Promise<void> => {
    if (!window.promptopolis) return;
    const turn = ++latestRead.current;
    try {
      const found = await window.promptopolis.loadRoster(folder);
      if (turn !== latestRead.current) return;
      setMembers(found);
      setProblem(null);
    } catch (error) {
      console.error("the roster couldn't be read", error);
      if (turn === latestRead.current) setProblem("Your saved agents couldn't be read.");
    }
  }, [folder]);

  useEffect(() => {
    const reread = (): void => void read();
    reread();
    window.addEventListener("focus", reread);
    return () => window.removeEventListener("focus", reread);
  }, [read, isTrusted]);

  return {
    members,
    problem,
    save: async (draft, project) => {
      const result = await window.promptopolis
        .saveToRoster({ draft, project })
        .catch((): SaveToRosterResult => ({ ok: false, reason: "It couldn't be saved." }));
      if (result.ok) await read();
      return result;
    },
  };
}
