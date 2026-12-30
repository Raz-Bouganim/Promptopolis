import type { ChangesReading } from "../core/changes.ts";

export interface ReadChangesRequest {
  /** Where the task works. */
  folder: string;
  /** Paths of long changes to give anyway. */
  whole: readonly string[];
}

export interface OpenFileRequest {
  /** The top folder of the repository. */
  root: string;
  /** From `root`. */
  path: string;
  /** From 1. */
  line: number;
}

/** `reason` is for the user. */
export type OpenFileResult = { ok: true } | { ok: false; reason: string };

/** The app the user opens files in. */
export interface Editor {
  name: string;
}

/** `reason` is for the user. */
export type ChooseEditorResult = { ok: true; editor: Editor } | { ok: false; reason: string };

export const REVIEW_IPC = {
  /** renderer -> main, invoke: ReadChangesRequest -> ChangesReading */
  readChanges: "review:changes",
  /** renderer -> main, invoke: OpenFileRequest -> OpenFileResult */
  openFile: "review:open-file",
  /** renderer -> main, invoke: Editor, or null for the computer's own text editor */
  loadEditor: "review:editor",
  /** renderer -> main, invoke: opens the app picker -> ChooseEditorResult, or null */
  chooseEditor: "review:choose-editor",
} as const;

export interface ReviewBridge {
  readChanges(req: ReadChangesRequest): Promise<ChangesReading>;
  /** Opens a file in the user's editor, at the line where the editor can. */
  openFile(req: OpenFileRequest): Promise<OpenFileResult>;
  /** `null` until the user chooses one: then the computer's own text editor opens. */
  loadEditor(): Promise<Editor | null>;
  /** Lets the user pick an app; `null` when they cancel. */
  chooseEditor(): Promise<ChooseEditorResult | null>;
}
