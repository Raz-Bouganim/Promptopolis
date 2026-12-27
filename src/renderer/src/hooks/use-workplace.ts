import { useEffect, useState } from "react";
import { canChangeFiles } from "../../../core/agent-class/registry.ts";

/** Where a new task does its work. */
export interface Workplace {
  /** Why it can only be the project folder, or `null` when the user can choose. */
  readonly onlyFolderBecause: string | null;
  readonly wantsCopy: boolean;
  setWantsCopy: (wantsCopy: boolean) => void;
  /** The final answer, also when the folder was still being checked. */
  hasOwnCopy: () => Promise<boolean>;
}

export function useWorkplace(folder: string, agentClass: string): Workplace {
  const [wantsCopy, setWantsCopy] = useState(true);
  /** The latest folder found to be without git history. */
  const [bareFolder, setBareFolder] = useState<string | null>(null);

  useEffect(() => {
    if (!folder || !window.promptopolis) return;
    let isStale = false;
    window.promptopolis
      .canBeCopied(folder)
      .then((canBe) => {
        if (!isStale) setBareFolder(canBe ? null : folder);
      })
      .catch((error: unknown) => console.warn("a folder couldn't be checked for git", error));
    return () => {
      isStale = true;
    };
  }, [folder]);

  const isReadOnly = !canChangeFiles(agentClass);
  return {
    onlyFolderBecause: isReadOnly
      ? "It can't change files, so it reads the project folder itself."
      : folder !== "" && bareFolder === folder
        ? "A copy needs a git repository with a commit, so it works in the folder itself."
        : null,
    wantsCopy,
    setWantsCopy,
    hasOwnCopy: async () =>
      wantsCopy && !isReadOnly && (await window.promptopolis.canBeCopied(folder)),
  };
}
