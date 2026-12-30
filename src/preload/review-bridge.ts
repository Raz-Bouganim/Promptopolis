import { ipcRenderer } from "electron";
import { REVIEW_IPC, type ReviewBridge } from "../shared/review-ipc.ts";

export const reviewBridge: ReviewBridge = {
  readChanges: (req) => ipcRenderer.invoke(REVIEW_IPC.readChanges, req),
  openFile: (req) => ipcRenderer.invoke(REVIEW_IPC.openFile, req),
  loadEditor: () => ipcRenderer.invoke(REVIEW_IPC.loadEditor),
  chooseEditor: () => ipcRenderer.invoke(REVIEW_IPC.chooseEditor),
};
