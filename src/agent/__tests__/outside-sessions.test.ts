import { describe, expect, it } from "vitest";
import { outsideSessions } from "../outside-sessions.ts";

// Recorded from `claude agents --json` 2.1.348 with a session open in a terminal.
const terminal = {
  pid: 8907,
  cwd: "/nowhere/proj",
  kind: "interactive",
  startedAt: 1798138602835,
  sessionId: "048250d6-6c15-42dc-aeab-115182a502d1",
  name: "proj-53",
  status: "waiting",
  waitingFor: "permission prompt",
};

const read = (...sessions: object[]): ReturnType<typeof outsideSessions> =>
  outsideSessions(JSON.stringify(sessions), new Set());

describe("outsideSessions", () => {
  it("reads a terminal session that waits for the user", () => {
    expect(read(terminal)).toEqual([
      {
        id: terminal.sessionId,
        name: "proj-53",
        project: "/nowhere/proj",
        startedAt: terminal.startedAt,
        status: "blocked",
        waitingFor: "permission prompt",
      },
    ]);
  });

  it("leaves out Promptopolis's own agents", () => {
    const own = new Set([terminal.sessionId]);
    expect(outsideSessions(JSON.stringify([terminal]), own)).toEqual([]);
  });

  it.each([
    [{ status: "busy" }, "working"],
    [{ status: "idle" }, "idle"],
    [{ status: "idle", state: "working" }, "working"],
    [{ status: "idle", state: "done" }, "idle"],
    [{ state: "blocked" }, "blocked"],
    [{ status: "idle", state: "failed" }, "blocked"],
  ])("reads %j as %s", (fields, status) => {
    const { cwd, startedAt } = terminal;
    expect(read({ cwd, startedAt, id: "7c5d", ...fields })).toMatchObject([
      { id: "7c5d", status, waitingFor: null },
    ]);
  });

  it("skips an entry it can't place, and throws on anything but a list", () => {
    expect(read({ pid: 1 })).toEqual([]);
    expect(() => outsideSessions("'claude agents --json' is disabled", new Set())).toThrow();
    expect(() => outsideSessions("{}", new Set())).toThrow();
  });
});
