import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, it } from "vitest";
import { projectFiles } from "../project-files.ts";

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "files-"));
  for (const folder of ["src", "node_modules"]) mkdirSync(join(dir, folder));
  for (const file of ["src/קופה cart.ts", "node_modules/lib.js", "new.ts", ".env"]) {
    writeFileSync(join(dir, file), "");
  }
});

it("lists what git knows and what is new, without what it ignores", async () => {
  writeFileSync(join(dir, ".gitignore"), "node_modules\n.env\n");
  const git = (...args: string[]): void => void execFileSync("git", ["-C", dir, ...args]);
  git("init", "-q");
  git("add", "src", ".gitignore");
  expect((await projectFiles(dir)).sort()).toEqual([".gitignore", "new.ts", "src/קופה cart.ts"]);
  expect((await projectFiles(dir, true)).sort()).toEqual([".gitignore", "src/קופה cart.ts"]);
  expect(await projectFiles(join(dir, "src"))).toEqual(["קופה cart.ts"]);
});

it("walks a folder without git, past hidden files and packages", async () => {
  expect((await projectFiles(dir)).sort()).toEqual(["new.ts", "src/קופה cart.ts"]);
});

it("has nothing for a folder that isn't there", async () => {
  expect(await projectFiles(join(dir, "gone"))).toEqual([]);
});
