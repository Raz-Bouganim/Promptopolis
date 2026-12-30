import { randomUUID } from "node:crypto";
import { isAbsolute, relative, sep } from "node:path";
import { sitesIn } from "../core/local-sites.ts";
import { commandLine, type CommandCall } from "../core/run-commands.ts";
import type {
  TerminalEnding,
  TerminalInfo,
  TerminalOutput,
  TerminalSize,
} from "../shared/run-ipc.ts";

/** A program on a terminal of its own. */
export interface TerminalProcess {
  onData(handler: (text: string) => void): void;
  onExit(handler: (exit: { exitCode: number; signal?: number | undefined }) => void): void;
  write(text: string): void;
  resize(cols: number, rows: number): void;
  pause(): void;
  resume(): void;
  /** Asks it and what it started to end. */
  hangUp(): void;
  forceEnd(): void;
}

/** What to start: a shell for `null`. */
export type StartProcess = (
  folder: string,
  command: CommandCall | null,
  size: TerminalSize,
) => TerminalProcess;

export interface TerminalHooks {
  start: StartProcess;
  onChange: (terminals: TerminalInfo[]) => void;
  onOutput: (output: TerminalOutput) => void;
}

interface Terminal {
  info: TerminalInfo;
  readonly process: TerminalProcess;
  /** The latest output, for a view that opens later. */
  held: string;
  /** How many characters at the end of `held` no view was sent. */
  unsent: number;
  isAttached: boolean;
  /** Characters sent that aren't on screen yet. */
  waiting: number;
  isPaused: boolean;
  flushTimer: ReturnType<typeof setTimeout> | null;
  wasStopped: boolean;
}

const HELD_LIMIT = 300_000;
/** Together they keep a program that floods the terminal from filling the window's memory. */
const PAUSE_ABOVE = 400_000;
const RESUME_BELOW = 50_000;

/** One frame, so a burst is one message. */
const FLUSH_MS = 16;

/** An address can be split over two pieces of output. */
const SITE_OVERLAP = 400;
const SITES_LIMIT = 5;

const HANG_UP_LIMIT_MS = 2_000;

/** Owns every terminal. They outlive the views that show them. */
export class Terminals {
  private readonly hooks: TerminalHooks;
  private readonly terminals = new Map<string, Terminal>();
  /** Of the last view, so a new program starts at the size it will be shown at. */
  private size: TerminalSize = { cols: 100, rows: 30 };

  constructor(hooks: TerminalHooks) {
    this.hooks = hooks;
  }

  list(): TerminalInfo[] {
    return [...this.terminals.values()].map(({ info }) => info);
  }

  /** @returns the new terminal's id */
  openShell(folder: string): string {
    return this.start(folder, null);
  }

  /** Runs a command, unless it still runs in that folder. An earlier run makes way. */
  run(folder: string, command: CommandCall): string {
    const line = commandLine(command);
    const earlier = this.list().find((t) => t.folder === folder && t.command === line);
    if (earlier?.ending === null) return earlier.id;
    const id = this.start(folder, command);
    if (earlier) this.close(earlier.id);
    return id;
  }

  private start(folder: string, command: CommandCall | null): string {
    const id = randomUUID();
    const terminal: Terminal = {
      info: {
        id,
        folder,
        command: command && commandLine(command),
        ending: null,
        sites: [],
      },
      process: this.hooks.start(folder, command, this.size),
      held: "",
      unsent: 0,
      isAttached: false,
      waiting: 0,
      isPaused: false,
      flushTimer: null,
      wasStopped: false,
    };
    this.terminals.set(id, terminal);
    terminal.process.onData((text) => this.take(terminal, text));
    terminal.process.onExit(({ exitCode, signal }) => {
      const wasStopped = terminal.wasStopped || (signal ?? 0) !== 0;
      this.end(terminal, { exitCode, wasStopped });
    });
    this.publish();
    return id;
  }

  private take(terminal: Terminal, text: string): void {
    this.findSites(terminal, text);
    terminal.held += text;
    terminal.unsent += text.length;
    if (terminal.held.length > HELD_LIMIT * 2) this.trim(terminal);
    if (!terminal.isAttached) return;
    terminal.flushTimer ??= setTimeout(() => this.flush(terminal), FLUSH_MS);
  }

  private findSites(terminal: Terminal, text: string): void {
    const { info } = terminal;
    const found = sitesIn(terminal.held.slice(-SITE_OVERLAP) + text);
    const sites = [...new Set([...info.sites, ...found])].slice(0, SITES_LIMIT);
    if (sites.length === info.sites.length) return;
    terminal.info = { ...info, sites };
    this.publish();
  }

  /** Cuts at a line, because half an escape sequence would show as text. */
  private trim(terminal: Terminal): void {
    const start = terminal.held.length - HELD_LIMIT;
    if (start <= 0) return;
    const line = terminal.held.indexOf("\n", start);
    terminal.held = terminal.held.slice(line === -1 ? start : line + 1);
    terminal.unsent = Math.min(terminal.unsent, terminal.held.length);
  }

  private flush(terminal: Terminal): void {
    if (terminal.flushTimer) clearTimeout(terminal.flushTimer);
    terminal.flushTimer = null;
    if (!terminal.isAttached || terminal.unsent === 0) return;
    const text = terminal.held.slice(-terminal.unsent);
    terminal.unsent = 0;
    terminal.waiting += text.length;
    this.hooks.onOutput({ id: terminal.info.id, text, kind: "more" });
    if (terminal.waiting > PAUSE_ABOVE && !terminal.isPaused) {
      terminal.isPaused = true;
      terminal.process.pause();
    }
  }

  private end(terminal: Terminal, ending: TerminalEnding): void {
    this.flush(terminal);
    terminal.info = { ...terminal.info, ending, sites: [] };
    if (this.terminals.has(terminal.info.id)) this.publish();
  }

  attach(id: string): void {
    const terminal = this.terminals.get(id);
    if (!terminal) return;
    this.trim(terminal);
    terminal.isAttached = true;
    this.hooks.onOutput({
      id,
      text: terminal.held.slice(0, terminal.held.length - terminal.unsent),
      kind: "start",
    });
    this.catchUp(terminal);
    this.flush(terminal);
  }

  detach(id: string): void {
    const terminal = this.terminals.get(id);
    if (!terminal) return;
    terminal.isAttached = false;
    this.catchUp(terminal);
  }

  /** For a page that is gone, and can't say so. */
  detachAll(): void {
    for (const id of this.terminals.keys()) this.detach(id);
  }

  /** The view has drawn this many characters. */
  shown(id: string, characters: number): void {
    const terminal = this.terminals.get(id);
    if (!terminal) return;
    terminal.waiting = Math.max(0, terminal.waiting - characters);
    if (terminal.waiting < RESUME_BELOW) this.resume(terminal);
  }

  private catchUp(terminal: Terminal): void {
    terminal.waiting = 0;
    this.resume(terminal);
  }

  private resume(terminal: Terminal): void {
    if (!terminal.isPaused) return;
    terminal.isPaused = false;
    terminal.process.resume();
  }

  type(id: string, text: string): void {
    const terminal = this.terminals.get(id);
    if (terminal?.info.ending === null) terminal.process.write(text);
  }

  resize(id: string, { cols, rows }: TerminalSize): void {
    if (!isCount(cols) || !isCount(rows)) return;
    this.size = { cols, rows };
    const terminal = this.terminals.get(id);
    if (terminal?.info.ending === null) terminal.process.resize(cols, rows);
  }

  /** Ends the program, and keeps what it printed. */
  stop(id: string): void {
    const terminal = this.terminals.get(id);
    if (terminal?.info.ending !== null) return;
    terminal.wasStopped = true;
    // A paused program never gets to its end.
    this.resume(terminal);
    terminal.process.hangUp();
    setTimeout(() => {
      if (terminal.info.ending === null) terminal.process.forceEnd();
    }, HANG_UP_LIMIT_MS).unref();
  }

  close(id: string): void {
    this.stop(id);
    if (this.terminals.delete(id)) this.publish();
  }

  closeAll(): void {
    for (const id of [...this.terminals.keys()]) this.close(id);
  }

  /** Whether a program still runs in a folder or below it. */
  isRunningIn(folder: string): boolean {
    return this.list().some((t) => t.ending === null && isInside(folder, t.folder));
  }

  private publish(): void {
    this.hooks.onChange(this.list());
  }
}

function isCount(value: number): boolean {
  return Number.isInteger(value) && value > 0 && value < 10_000;
}

function isInside(folder: string, path: string): boolean {
  const way = relative(folder, path);
  return way.split(sep)[0] !== ".." && !isAbsolute(way);
}
