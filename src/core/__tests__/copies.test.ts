import { expect, it } from "vitest";
import { copyAround, originalOf, unsavedWork } from "../copies.ts";

it("finds the copy around a folder and the project it came from", () => {
  const copy = "/code/shop/.claude/worktrees/fix-cart-1a2b";
  expect(copyAround(`${copy}/src/app`)).toBe(copy);
  expect(copyAround(copy)).toBe(copy);
  expect(originalOf(copy)).toBe("/code/shop");
  for (const folder of ["/code/shop", "/code/shop/.claude/worktrees", "/code/worktrees/a"]) {
    expect(copyAround(folder), folder).toBeNull();
  }
});

it("says what would be lost with a copy", () => {
  const clean = {
    branch: "b",
    changedFiles: 0,
    unsavedCommits: 0,
    hasChanges: false,
    ignored: [".env"],
  };
  expect(unsavedWork(clean)).toBeNull();
  expect(unsavedWork({ ...clean, changedFiles: 1 })).toBe("1 changed file");
  expect(unsavedWork({ ...clean, changedFiles: 2, unsavedCommits: 1 })).toBe(
    "2 changed files and 1 commit",
  );
});
