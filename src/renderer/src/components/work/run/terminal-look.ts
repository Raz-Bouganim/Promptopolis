import type { TerminalInfo } from "../../../../../shared/run-ipc.ts";

interface TerminalLook {
  readonly mark: string;
  /** A class of `global.css`. */
  readonly look: string;
  readonly says: string;
}

export function terminalName({ command }: TerminalInfo): string {
  return command ?? "Terminal";
}

/** How a terminal's program is doing. */
export function terminalLook({ command, ending }: TerminalInfo): TerminalLook {
  if (ending === null) {
    return command === null
      ? { mark: "›", look: "status-idle", says: "Open" }
      : { mark: "◌", look: "status-thinking", says: "Running" };
  }
  if (ending.wasStopped) return { mark: "■", look: "status-exited", says: "Stopped" };
  if (command === null) return { mark: "■", look: "status-exited", says: "Closed" };
  return ending.exitCode === 0
    ? { mark: "✓", look: "status-working", says: "Finished without an error" }
    : { mark: "✕", look: "status-erroring", says: `Failed, exit code ${ending.exitCode}` };
}
