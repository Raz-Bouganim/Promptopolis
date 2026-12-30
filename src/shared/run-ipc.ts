/** The main <-> renderer contract for terminals, a project's commands and the website preview. */

import type { RunCommand } from "../core/run-commands.ts";

export interface TerminalInfo {
  readonly id: string;
  readonly folder: string;
  /** The command it runs, or `null` for a shell you type in. */
  readonly command: string | null;
  /** `null` while it runs. */
  readonly ending: TerminalEnding | null;
  /** Sites on this computer it printed. */
  readonly sites: readonly string[];
}

export interface TerminalEnding {
  readonly exitCode: number;
  /** Ended by the user or by another signal, so the code says nothing. */
  readonly wasStopped: boolean;
}

export interface TerminalOutput {
  readonly id: string;
  readonly text: string;
  /**
   * `start` = the first piece after attaching, so whatever is on screen goes. Its text was shown
   * before, so questions in it have been answered.
   */
  readonly kind: "start" | "more";
}

export interface TerminalSize {
  readonly cols: number;
  readonly rows: number;
}

export interface ProjectCommands {
  readonly commands: readonly RunCommand[];
  /** Until then, the project's commands are refused. */
  readonly isTrusted: boolean;
}

export interface RunRequest {
  readonly folder: string;
  /** As it was shown to the user. */
  readonly command: RunCommand;
}

/** `reason` is for the user. */
export type StartResult =
  { readonly ok: true; readonly id: string } | { readonly ok: false; readonly reason: string };

/** In CSS pixels of the window. */
export interface SiteBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The page in the preview. There is one at most. */
export interface SiteState {
  readonly folder: string;
  readonly url: string;
  readonly isLoading: boolean;
  readonly canGoBack: boolean;
  /** Why there is no page to see, for the user. */
  readonly problem: string | null;
  /** An address elsewhere that the page wanted to go to. */
  readonly blocked: string | null;
}

export type SiteAction = "back" | "reload" | "inspect" | "browser" | "close";

export const RUN_IPC = {
  /** renderer -> main, invoke: folder -> ProjectCommands */
  readCommands: "run:commands",
  /** renderer -> main, invoke: RunRequest -> StartResult */
  runCommand: "run:start",
  /** renderer -> main, invoke: folder -> StartResult */
  openShell: "terminal:open",
  /** renderer -> main, invoke: TerminalInfo[] */
  listTerminals: "terminal:list",
  /** main -> renderer, send: TerminalInfo[], after every change */
  terminals: "terminal:changed",
  /** renderer -> main, send: id. Its output follows until `detach`. */
  attach: "terminal:attach",
  detach: "terminal:detach",
  /** main -> renderer, send: TerminalOutput */
  output: "terminal:output",
  /** renderer -> main, send: id, how many characters are on screen */
  shown: "terminal:shown",
  /** renderer -> main, send: id, text */
  type: "terminal:type",
  /** renderer -> main, send: id, TerminalSize */
  resize: "terminal:resize",
  /** renderer -> main, send: id. Its output stays. */
  stop: "terminal:stop",
  /** renderer -> main, send: id. Stops it too. */
  close: "terminal:close",
  /** renderer -> main, invoke: folder, address -> whether it is one the preview opens */
  openSite: "site:open",
  /** renderer -> main, send: SiteBounds, or `null` to hide it */
  placeSite: "site:place",
  /** renderer -> main, send: SiteAction */
  siteAction: "site:action",
  /** renderer -> main, invoke: SiteState, or `null` without a page */
  readSite: "site:read",
  /** main -> renderer, send: SiteState | null, after every change */
  site: "site:changed",
  /** main -> renderer, send: a key for the app that was pressed in the page */
  appKey: "site:key",
} as const;

export interface RunBridge {
  readCommands(folder: string): Promise<ProjectCommands>;
  runCommand(req: RunRequest): Promise<StartResult>;
  openShell(folder: string): Promise<StartResult>;
  listTerminals(): Promise<TerminalInfo[]>;
  /** @returns stops the calls */
  onTerminals(handler: (terminals: TerminalInfo[]) => void): () => void;
  /** Sends what a terminal printed so far and all that follows. @returns stops it */
  attachTerminal(id: string, handler: (output: TerminalOutput) => void): () => void;
  /** Without this, a terminal that prints a lot is paused. */
  terminalShown(id: string, characters: number): void;
  typeInTerminal(id: string, text: string): void;
  resizeTerminal(id: string, size: TerminalSize): void;
  stopTerminal(id: string): void;
  closeTerminal(id: string): void;
  /** @returns false for an address that isn't on this computer */
  openSite(folder: string, address: string): Promise<boolean>;
  placeSite(bounds: SiteBounds | null): void;
  siteAction(action: SiteAction): void;
  readSite(): Promise<SiteState | null>;
  /** @returns stops the calls */
  onSite(handler: (site: SiteState | null) => void): () => void;
  /** Gets the digit or letter, pressed with Command or Ctrl. @returns stops the calls */
  onAppKey(handler: (key: string) => void): () => void;
}
