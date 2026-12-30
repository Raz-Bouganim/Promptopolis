import { useCallback, useEffect, useState } from "react";
import type { OpenFileRequest } from "../../../shared/review-ipc.ts";

export interface EditorModel {
  /** `null` for the computer's own text editor. */
  readonly name: string | null;
  /** Why the last file didn't open or the last choice didn't count, or `null`. */
  readonly problem: string | null;
  choose: () => Promise<void>;
  /** Stays the same function. */
  open: (file: OpenFileRequest) => void;
}

/** The app your files open in. */
export function useEditor(): EditorModel {
  const [name, setName] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    window.promptopolis?.review
      .loadEditor()
      .then((editor) => setName(editor?.name ?? null))
      .catch((error: unknown) => console.warn("the editor choice couldn't be read", error));
  }, []);

  const open = useCallback((file: OpenFileRequest): void => {
    setProblem(null);
    window.promptopolis.review
      .openFile(file)
      .then((result) => {
        if (!result.ok) setProblem(result.reason);
      })
      .catch(() => setProblem("The file couldn't be opened."));
  }, []);

  return {
    name,
    problem,
    open,
    choose: async () => {
      setProblem(null);
      const result = await window.promptopolis.review
        .chooseEditor()
        .catch(() => ({ ok: false, reason: "The choice couldn't be saved." }) as const);
      if (result?.ok) setName(result.editor.name);
      else if (result) setProblem(result.reason);
    },
  };
}
