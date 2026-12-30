import { dialog, ipcMain, type OpenDialogOptions } from "electron";
import { readChanges } from "../agent/task-changes.ts";
import {
  REVIEW_IPC,
  type ChooseEditorResult,
  type Editor,
  type OpenFileRequest,
  type ReadChangesRequest,
} from "../shared/review-ipc.ts";
import { appName, isTerminal, openInEditor } from "./editor.ts";
import { readSavedJson, writeSavedJson } from "./saved-json.ts";

const APP_PICKER: OpenDialogOptions =
  process.platform === "darwin"
    ? {
        defaultPath: "/Applications",
        properties: ["openFile"],
        filters: [{ name: "Apps", extensions: ["app"] }],
      }
    : { properties: ["openFile"] };

/**
 * Answers the renderer's review channels.
 *
 * @param editorFile - where the user's choice of editor is saved
 */
export function handleReview(editorFile: string): void {
  /** The renderer never names the app: only the user's own pick is ever started. */
  const chosenApp = (): string | null => {
    const saved = readSavedJson(editorFile) as { app?: unknown } | null;
    return typeof saved?.app === "string" ? saved.app : null;
  };

  const chooseEditor = async (): Promise<ChooseEditorResult | null> => {
    const [app] = (await dialog.showOpenDialog(APP_PICKER)).filePaths;
    if (app === undefined) return null;
    const name = appName(app);
    if (isTerminal(name)) {
      return { ok: false, reason: `${name} would run your files instead of showing them.` };
    }
    writeSavedJson(editorFile, { app });
    return { ok: true, editor: { name } };
  };

  ipcMain.handle(REVIEW_IPC.readChanges, (_evt, { folder, whole }: ReadChangesRequest) =>
    readChanges(folder, whole),
  );
  ipcMain.handle(REVIEW_IPC.openFile, (_evt, req: OpenFileRequest) =>
    openInEditor(chosenApp(), req),
  );
  ipcMain.handle(REVIEW_IPC.loadEditor, (): Editor | null => {
    const app = chosenApp();
    return app === null ? null : { name: appName(app) };
  });
  ipcMain.handle(REVIEW_IPC.chooseEditor, chooseEditor);
}
