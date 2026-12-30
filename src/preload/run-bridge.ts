import { ipcRenderer } from "electron";
import { RUN_IPC, type RunBridge, type TerminalOutput } from "../shared/run-ipc.ts";

function listen<T>(channel: string, handler: (payload: T) => void): () => void {
  const listener = (_e: unknown, payload: T): void => handler(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.off(channel, listener);
}

export const runBridge: RunBridge = {
  readCommands: (folder) => ipcRenderer.invoke(RUN_IPC.readCommands, folder),
  runCommand: (req) => ipcRenderer.invoke(RUN_IPC.runCommand, req),
  openShell: (folder) => ipcRenderer.invoke(RUN_IPC.openShell, folder),

  listTerminals: () => ipcRenderer.invoke(RUN_IPC.listTerminals),
  onTerminals: (handler) => listen(RUN_IPC.terminals, handler),
  attachTerminal: (id, handler) => {
    const stop = listen(RUN_IPC.output, (output: TerminalOutput) => {
      if (output.id === id) handler(output);
    });
    ipcRenderer.send(RUN_IPC.attach, id);
    return () => {
      stop();
      ipcRenderer.send(RUN_IPC.detach, id);
    };
  },
  terminalShown: (id, characters) => ipcRenderer.send(RUN_IPC.shown, id, characters),
  typeInTerminal: (id, text) => ipcRenderer.send(RUN_IPC.type, id, text),
  resizeTerminal: (id, size) => ipcRenderer.send(RUN_IPC.resize, id, size),
  stopTerminal: (id) => ipcRenderer.send(RUN_IPC.stop, id),
  closeTerminal: (id) => ipcRenderer.send(RUN_IPC.close, id),

  openSite: (folder, address) => ipcRenderer.invoke(RUN_IPC.openSite, folder, address),
  placeSite: (bounds) => ipcRenderer.send(RUN_IPC.placeSite, bounds),
  siteAction: (action) => ipcRenderer.send(RUN_IPC.siteAction, action),
  readSite: () => ipcRenderer.invoke(RUN_IPC.readSite),
  onSite: (handler) => listen(RUN_IPC.site, handler),
  onAppKey: (handler) => listen(RUN_IPC.appKey, handler),
};
