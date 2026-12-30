import { ipcMain } from "electron";
import { projectFiles } from "../agent/project-files.ts";
import { fileMatches } from "../core/file-matches.ts";
import type { SessionChoices } from "../core/session-choices.ts";
import {
  MESSAGES_IPC,
  type FindFilesRequest,
  type ReadChoicesRequest,
} from "../shared/messages-ipc.ts";
import type { AgentSupervisor } from "./agent-supervisor.ts";

const MAX_FILES = 8;

export function handleMessages(supervisor: AgentSupervisor): void {
  ipcMain.handle(
    MESSAGES_IPC.findFiles,
    async (_evt, { folder, query, onlyCommitted }: FindFilesRequest): Promise<string[]> =>
      fileMatches(await projectFiles(folder, onlyCommitted), query, MAX_FILES),
  );
  ipcMain.handle(
    MESSAGES_IPC.readChoices,
    (_evt, req: ReadChoicesRequest): Promise<SessionChoices> => supervisor.choicesFor(req),
  );
}
