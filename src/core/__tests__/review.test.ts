import { describe, expect, it } from "vitest";
import { patchLines, type FileChange } from "../changes.ts";
import type { Copies } from "../copies.ts";
import {
  currentSpot,
  placeComments,
  reviewMessage,
  spotOf,
  type ReviewComment,
} from "../review-comments.ts";
import { readyForReview } from "../review.ts";
import type { AgentState } from "../world.ts";

const PATCH = [
  "diff --git a/cart.ts b/cart.ts",
  "--- a/cart.ts",
  "+++ b/cart.ts",
  "@@ -10,3 +10,3 @@ function total() {",
  " one",
  "--- two",
  "+2",
  " three",
  "@@ -40 +40,2 @@",
  " same",
  "+",
  "\\ No newline at end of file",
  "",
].join("\n");

const comment = (change: Partial<ReviewComment> = {}): ReviewComment => ({
  id: "1",
  path: "src/cart.ts",
  side: "new",
  line: 11,
  code: "  2",
  text: "Use the constant.",
  ...change,
});

describe("patchLines", () => {
  it("numbers lines on both sides", () => {
    expect(patchLines(PATCH)).toEqual([
      { old: 10, new: 10, text: "one" },
      { old: 11, new: null, text: "-- two" },
      { old: null, new: 11, text: "2" },
      { old: 12, new: 12, text: "three" },
      { old: 40, new: 40, text: "same" },
      { old: null, new: 41, text: "" },
    ]);
  });

  it("reads both patches of a file that became a link", () => {
    const second = "diff --git a/x b/x\n--- /dev/null\n+++ b/x\n@@ -0,0 +1 @@\n+target\n";
    expect(patchLines(PATCH + second).at(-1)).toEqual({ old: null, new: 1, text: "target" });
  });
});

describe("currentSpot", () => {
  const lines = patchLines(PATCH);

  it("follows a line that moved, on its own side", () => {
    expect(currentSpot(comment({ line: 2, code: "three" }), lines)).toEqual({
      side: "new",
      line: 12,
    });
    expect(currentSpot(comment({ side: "old", line: 1, code: "-- two" }), lines)).toEqual({
      side: "old",
      line: 11,
    });
  });

  it("gives up on a line that says something else now", () => {
    expect(currentSpot(comment({ code: "gone" }), lines)).toBeNull();
    expect(currentSpot(comment({ code: "-- two" }), lines)).toBeNull();
  });

  it("puts a comment on a line that stayed in the new file", () => {
    expect(lines.slice(0, 2).map(spotOf)).toEqual([
      { side: "new", line: 10 },
      { side: "old", line: 11 },
    ]);
  });
});

describe("placeComments", () => {
  const file = (path: string, patch: string | null): FileChange => ({
    path,
    oldPath: null,
    added: 1,
    removed: 1,
    isDeleted: false,
    patch,
  });
  const files = [file("b.ts", null), file("src/cart.ts", PATCH)];

  it("orders them as the files are shown, on the lines they are on by now", () => {
    const moved = comment({ line: 3, code: "same" });
    const { onLines, adrift } = placeComments(
      [moved, comment({ id: "2", code: "2" }), comment({ id: "3", path: "b.ts" })],
      files,
    );
    expect(onLines.map((c) => [c.id, c.line])).toEqual([
      ["3", 11],
      ["2", 11],
      ["1", 40],
    ]);
    expect(adrift).toEqual([]);
  });

  it("keeps the ones whose line or file is gone", () => {
    const lost = [comment({ code: "gone" }), comment({ id: "2", path: "gone.ts", code: "2" })];
    expect(placeComments(lost, files)).toEqual({ onLines: [], adrift: lost });
  });
});

it("writes the message for the agent", () => {
  const removed = comment({ side: "old", line: 8, code: "check();", text: "Why?\nKeep it." });
  expect(reviewMessage({ onLines: [comment()], adrift: [removed] })).toBe(
    [
      "I reviewed your changes and have 2 comments:",
      "",
      "1. src/cart.ts, line 11",
      "   > 2",
      "   Use the constant.",
      "",
      "2. src/cart.ts, a line that has changed since, then removed line 8",
      "   > check();",
      "   Why?",
      "   Keep it.",
    ].join("\n"),
  );
});

describe("readyForReview", () => {
  const cwd = "/code/shop/.claude/worktrees/fix-1a2b";
  const agent = (id: string, change: Partial<AgentState> = {}): AgentState =>
    ({
      id,
      cwd,
      status: "idle",
      parentAgentId: null,
      wasInterrupted: false,
      ...change,
    }) as AgentState;
  const copies = (hasChanges: boolean): Copies => ({
    [cwd]: { branch: "b", changedFiles: 0, unsavedCommits: 0, hasChanges, ignored: [] },
  });
  const ready = (agents: AgentState[], hasChanges = true): string[] => [
    ...readyForReview(agents, copies(hasChanges)),
  ];

  it("is a finished task that left changes in its own copy", () => {
    expect(ready([agent("a")])).toEqual(["a"]);
    expect(ready([agent("a")], false)).toEqual([]);
    expect(ready([agent("a", { cwd: "/code/shop" })])).toEqual([]);
  });

  it("isn't one that still works, was cut short or has ended", () => {
    expect(ready([agent("a", { status: "working" })])).toEqual([]);
    expect(ready([agent("a", { wasInterrupted: true })])).toEqual([]);
    expect(ready([agent("a", { status: "exited" })])).toEqual([]);
    const helper = agent("h", { status: "working", parentAgentId: "a", pendingPermissions: [] });
    expect(ready([agent("a"), helper])).toEqual([]);
  });
});
