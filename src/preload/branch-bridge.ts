import { ipcRenderer } from "electron";
import { BRANCH_IPC, type BranchBridge } from "../shared/branch-ipc.ts";

export const branchBridge: BranchBridge = {
  read: (folder) => ipcRenderer.invoke(BRANCH_IPC.read, folder),
  readGitHub: (folder, branch) => ipcRenderer.invoke(BRANCH_IPC.readGitHub, folder, branch),
  commit: (req) => ipcRenderer.invoke(BRANCH_IPC.commit, req),
  push: (folder) => ipcRenderer.invoke(BRANCH_IPC.push, folder),
  openPull: (req) => ipcRenderer.invoke(BRANCH_IPC.openPull, req),
  merge: (req) => ipcRenderer.invoke(BRANCH_IPC.merge, req),
  showPage: (url) => ipcRenderer.send(BRANCH_IPC.showPage, url),
};
