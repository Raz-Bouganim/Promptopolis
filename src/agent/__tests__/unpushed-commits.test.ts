import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { readUnpushed } from "../unpushed-commits.ts";

const code = mkdtempSync(join(tmpdir(), "promptopolis-unpushed-"));

function git(folder: string, ...args: string[]): void {
  const identity = ["-c", "user.name=t", "-c", "user.email=t@example.com"];
  execFileSync("git", [...identity, ...args], { cwd: folder, stdio: "ignore" });
}

function repository(name: string): string {
  const folder = join(code, name);
  mkdirSync(folder);
  git(folder, "init");
  return folder;
}

const commit = (folder: string): void => git(folder, "commit", "--allow-empty", "-m", "more");

it("counts the commits no remote has, also on a branch that was never pushed", async () => {
  const server = join(code, "server.git");
  mkdirSync(server);
  git(server, "init", "--bare");
  const shared = repository("shared");
  git(shared, "remote", "add", "origin", server);
  commit(shared);
  git(shared, "push", "origin", "HEAD:main");
  expect(await readUnpushed([shared])).toEqual({});
  git(shared, "switch", "-c", "idea");
  commit(shared);
  commit(shared);
  expect(await readUnpushed([shared])).toEqual({ [shared]: 2 });
});

it("counts the commits in tasks' copies, and no other branch", async () => {
  const shop = repository("shop");
  git(shop, "remote", "add", "origin", join(code, "nowhere.git"));
  commit(shop);
  git(shop, "update-ref", "refs/remotes/origin/main", "HEAD");
  for (const branch of ["worktree-fix-1a2b", "old-idea"]) {
    git(shop, "worktree", "add", "-b", branch, join(code, branch));
    commit(join(code, branch));
  }
  expect(await readUnpushed([shop])).toEqual({ [shop]: 1 });
});

it("counts everything before the first push", async () => {
  const fresh = repository("fresh");
  git(fresh, "remote", "add", "origin", join(code, "nowhere.git"));
  commit(fresh);
  expect(await readUnpushed([fresh])).toEqual({ [fresh]: 1 });
});

it("leaves out projects with nowhere to push or nothing to count", async () => {
  const local = repository("local");
  commit(local);
  const empty = repository("empty");
  const plain = join(code, "plain");
  mkdirSync(plain);
  expect(await readUnpushed([local, empty, plain, join(code, "missing")])).toEqual({});
});
