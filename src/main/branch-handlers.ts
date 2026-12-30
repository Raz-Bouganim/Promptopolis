import { ipcMain, shell } from "electron";
import {
  BRANCH_IPC,
  type CommitRequest,
  type MergeRequest,
  type OpenPullRequest,
} from "../shared/branch-ipc.ts";
import { BranchWork } from "./branch-work.ts";

/** Answers what the Branch view asks for. */
export function handleBranchChannels(): void {
  const work = new BranchWork();
  ipcMain.handle(BRANCH_IPC.read, (_evt, folder: string) => work.read(folder));
  ipcMain.handle(BRANCH_IPC.readGitHub, (_evt, folder: string, branch: string | null) =>
    work.readGitHub(folder, branch),
  );
  ipcMain.handle(BRANCH_IPC.commit, (_evt, req: CommitRequest) => work.commit(req));
  ipcMain.handle(BRANCH_IPC.push, (_evt, folder: string) => work.push(folder));
  ipcMain.handle(BRANCH_IPC.openPull, (_evt, req: OpenPullRequest) => work.openPull(req));
  ipcMain.handle(BRANCH_IPC.merge, (_evt, req: MergeRequest) => work.merge(req));
  ipcMain.on(BRANCH_IPC.showPage, (_evt, url: string) => {
    if (work.isKnownPage(url)) void shell.openExternal(url);
    else console.warn(`[branch] blocked opening ${url}`);
  });
}
