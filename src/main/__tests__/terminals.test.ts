import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TerminalInfo, TerminalOutput } from "../../shared/run-ipc.ts";
import { Terminals, type TerminalProcess } from "../terminals.ts";

const FOLDER = "/projects/shop";
const TESTS = { program: "npm", args: ["run", "test"] };

class FakeProcess implements TerminalProcess {
  readonly calls: string[] = [];
  say: (text: string) => void = () => {};
  exit: (exit: { exitCode: number; signal?: number }) => void = () => {};
  onData(handler: (text: string) => void): void {
    this.say = handler;
  }
  onExit(handler: (exit: { exitCode: number; signal?: number | undefined }) => void): void {
    this.exit = handler;
  }
  write(text: string): void {
    this.calls.push(`write ${text}`);
  }
  resize(cols: number, rows: number): void {
    this.calls.push(`resize ${cols}x${rows}`);
  }
  pause(): void {
    this.calls.push("pause");
  }
  resume(): void {
    this.calls.push("resume");
  }
  hangUp(): void {
    this.calls.push("hangUp");
  }
  forceEnd(): void {
    this.calls.push("forceEnd");
  }
}

let started: FakeProcess[];
let output: TerminalOutput[];
let changes: TerminalInfo[][];
let terminals: Terminals;

beforeEach(() => {
  vi.useFakeTimers();
  started = [];
  output = [];
  changes = [];
  terminals = new Terminals({
    start: () => {
      const process = new FakeProcess();
      started.push(process);
      return process;
    },
    onChange: (all) => changes.push(all),
    onOutput: (piece) => output.push(piece),
  });
});

afterEach(() => vi.useRealTimers());

describe("a view that opens a terminal", () => {
  it("gets what it missed as new, so questions in it are answered", () => {
    const id = terminals.openShell(FOLDER);
    started[0]!.say("hello");
    terminals.attach(id);
    expect(output).toEqual([
      { id, text: "", kind: "start" },
      { id, text: "hello", kind: "more" },
    ]);
  });

  it("gets what an earlier view had as a repeat", () => {
    const id = terminals.openShell(FOLDER);
    terminals.attach(id);
    started[0]!.say("seen ");
    vi.advanceTimersByTime(20);
    terminals.detach(id);
    started[0]!.say("missed");
    output = [];
    terminals.attach(id);
    expect(output).toEqual([
      { id, text: "seen ", kind: "start" },
      { id, text: "missed", kind: "more" },
    ]);
  });

  it("gets short output whole", () => {
    const id = terminals.openShell(FOLDER);
    started[0]!.say("one\ntwo\nthree");
    terminals.attach(id);
    expect(output.at(-1)?.text).toBe("one\ntwo\nthree");
  });

  it("gets a burst as one piece, and nothing after it left", () => {
    const id = terminals.openShell(FOLDER);
    terminals.attach(id);
    started[0]!.say("a");
    started[0]!.say("b");
    vi.advanceTimersByTime(20);
    terminals.detach(id);
    started[0]!.say("c");
    vi.advanceTimersByTime(20);
    expect(output.map((o) => o.text)).toEqual(["", "ab"]);
  });

  it("gets the last output of a program before its end", () => {
    const id = terminals.run(FOLDER, TESTS);
    terminals.attach(id);
    started[0]!.say("1 failed");
    started[0]!.exit({ exitCode: 1 });
    expect(output.at(-1)?.text).toBe("1 failed");
    expect(terminals.list()[0]?.ending).toEqual({ exitCode: 1, wasStopped: false });
  });

  it("gets only the latest lines of a long output", () => {
    const id = terminals.openShell(FOLDER);
    for (let i = 0; i < 700; i++) started[0]!.say(`${"x".repeat(999)}\n`);
    terminals.attach(id);
    const text = output.at(-1)!.text;
    expect(text.length).toBeLessThanOrEqual(300_000);
    expect(text.length % 1000).toBe(0);
  });
});

describe("a program that floods the terminal", () => {
  it("is paused until the view caught up", () => {
    const id = terminals.openShell(FOLDER);
    terminals.attach(id);
    started[0]!.say("x".repeat(500_000));
    vi.advanceTimersByTime(20);
    expect(started[0]!.calls).toEqual(["pause"]);
    terminals.shown(id, 300_000);
    expect(started[0]!.calls).toEqual(["pause"]);
    terminals.shown(id, 190_000);
    expect(started[0]!.calls).toEqual(["pause", "resume"]);
  });

  it("goes on when the page showing it is gone", () => {
    const id = terminals.openShell(FOLDER);
    terminals.attach(id);
    started[0]!.say("x".repeat(500_000));
    vi.advanceTimersByTime(20);
    terminals.detachAll();
    expect(started[0]!.calls).toEqual(["pause", "resume"]);
  });
});

describe("run", () => {
  it("shows the run that is still going instead of a second one", () => {
    const id = terminals.run(FOLDER, TESTS);
    expect(terminals.run(FOLDER, TESTS)).toBe(id);
    expect(terminals.run("/projects/other", TESTS)).not.toBe(id);
    expect(started).toHaveLength(2);
  });

  it("puts a new run in the place of one that ended", () => {
    const first = terminals.run(FOLDER, TESTS);
    started[0]!.exit({ exitCode: 0 });
    const second = terminals.run(FOLDER, TESTS);
    expect(second).not.toBe(first);
    expect(terminals.list().map((t) => t.id)).toEqual([second]);
  });
});

describe("sites", () => {
  it("finds an address split over two pieces, and forgets it when the program ends", () => {
    terminals.run(FOLDER, TESTS);
    started[0]!.say("Local: http://localhost:51");
    started[0]!.say("73/\r\n");
    expect(terminals.list()[0]?.sites).toEqual(["http://localhost:5173/"]);
    started[0]!.exit({ exitCode: 0 });
    expect(terminals.list()[0]?.sites).toEqual([]);
  });
});

describe("ending", () => {
  it("asks first, and forces a program that doesn't listen", () => {
    const id = terminals.run(FOLDER, TESTS);
    terminals.stop(id);
    terminals.stop(id);
    vi.advanceTimersByTime(3_000);
    expect(started[0]!.calls).toEqual(["hangUp", "hangUp", "forceEnd", "forceEnd"]);
  });

  it("doesn't force one that listened, and says it was stopped", () => {
    const id = terminals.run(FOLDER, TESTS);
    terminals.stop(id);
    started[0]!.exit({ exitCode: 0, signal: 1 });
    vi.advanceTimersByTime(3_000);
    expect(started[0]!.calls).toEqual(["hangUp"]);
    expect(terminals.list()[0]?.ending?.wasStopped).toBe(true);
  });

  it("types nothing into a program that has ended", () => {
    const id = terminals.run(FOLDER, TESTS);
    started[0]!.exit({ exitCode: 0 });
    terminals.type(id, "x");
    terminals.resize(id, { cols: 90, rows: 20 });
    expect(started[0]!.calls).toEqual([]);
  });

  it("closes everything without reporting a terminal that is gone", () => {
    terminals.openShell(FOLDER);
    terminals.closeAll();
    changes = [];
    started[0]!.exit({ exitCode: 0, signal: 1 });
    expect(changes).toEqual([]);
    expect(terminals.list()).toEqual([]);
  });
});

describe("isRunningIn", () => {
  it("counts folders below, not neighbors or ended programs", () => {
    terminals.run(`${FOLDER}/web`, TESTS);
    expect(terminals.isRunningIn(FOLDER)).toBe(true);
    expect(terminals.isRunningIn("/projects/sho")).toBe(false);
    terminals.openShell("/projects/..odd");
    expect(terminals.isRunningIn("/projects")).toBe(true);
    expect(terminals.isRunningIn(`${FOLDER}/web/src`)).toBe(false);
    started[0]!.exit({ exitCode: 0 });
    expect(terminals.isRunningIn(FOLDER)).toBe(false);
  });
});

describe("resize", () => {
  it("ignores sizes no terminal has", () => {
    const id = terminals.openShell(FOLDER);
    for (const cols of [0, -1, 1.5, NaN, 1e9]) terminals.resize(id, { cols, rows: 10 });
    expect(started[0]!.calls).toEqual([]);
  });
});
