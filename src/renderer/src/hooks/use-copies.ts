import { useEffect, useState } from "react";
import { copyAround, type Copies, type RemoveCopyResult } from "../../../core/copies.ts";
import type { AgentState } from "../../../core/world.ts";
import { pollWhileVisible } from "../poll-while-visible.ts";

/** Each reading runs git in every copy. */
const PAUSE_MS = 10_000;

export interface CopiesModel {
  readonly states: Copies;
  remove: (copy: string) => Promise<RemoveCopyResult>;
}

/** The copies the tasks work in, as git sees them now. */
export function useCopies(agents: readonly AgentState[]): CopiesModel {
  const [states, setStates] = useState<Copies>({});
  const paths = [...new Set(agents.flatMap((a) => copyAround(a.cwd) ?? []))];
  // The array is new on every render; the paths in it rarely change.
  const pathList = JSON.stringify(paths);

  useEffect(() => {
    if (!window.promptopolis || pathList === "[]") return;
    const read = JSON.parse(pathList) as string[];
    return pollWhileVisible(
      () => window.promptopolis.readCopies(read),
      (reading) => setStates(reading ?? {}),
      PAUSE_MS,
    );
  }, [pathList]);

  return {
    states,
    remove: async (copy) => {
      const result = await window.promptopolis.removeCopy(copy);
      if (result.ok) setStates((known) => ({ ...known, [copy]: null }));
      return result;
    },
  };
}
