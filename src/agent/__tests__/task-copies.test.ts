import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { canBeCopied, hideCopiesFromGit, readCopies, removeCopy } from "../task-copies.ts";

let project: string;
let copy: string;
const BRANCH = "worktree-fix-1a2b";

function git(folder: string, ...args: string[]): string {
  const identity = ["-c", "user.name=t", "-c", "user.email=t@example.com"];
  return execFileSync("git", [...identity, ...args], { cwd: folder, stdio: "pipe" }).toString();
}

const commit = (folder: string): string => git(folder, "commit", "--allow-empty", "-m", "more");
const branches = (): string => git(project, "branch", "--format=%(refname:short)");

/** As Claude Code makes one. */
beforeEach(() => {
  project = join(realpathSync(mkdtempSync(join(tmpdir(), "promptopolis-copies-"))), "shop");
  mkdirSync(project);
  git(project, "init", "-b", "main");
  writeFileSync(join(project, ".gitignore"), ".env\n");
  git(project, "add", ".");
  commit(project);
  copy = join(project, ".claude/worktrees/fix-1a2b");
  git(project, "worktree", "add", "-b", BRANCH, copy);
});

describe("canBeCopied", () => {
  it("needs a repository with a commit", async () => {
    expect(await canBeCopied(project)).toBe(true);
    const plain = mkdtempSync(join(tmpdir(), "promptopolis-plain-"));
    expect(await canBeCopied(plain)).toBe(false);
    git(plain, "init");
    expect(await canBeCopied(plain)).toBe(false);
  });
});

describe("hideCopiesFromGit", () => {
  it("keeps copies out of the project's own changes, once", async () => {
    expect(git(project, "status", "--porcelain")).toContain(".claude/");
    await hideCopiesFromGit(project);
    await hideCopiesFromGit(project);
    expect(git(project, "status", "--porcelain")).toBe("");
  });
});

describe("readCopies", () => {
  it("counts what is only in the copy", async () => {
    writeFileSync(join(copy, "new.ts"), "");
    writeFileSync(join(copy, ".env"), "");
    commit(copy);
    expect(await readCopies([copy])).toEqual({
      [copy]: {
        branch: BRANCH,
        changedFiles: 1,
        unsavedCommits: 1,
        hasChanges: true,
        ignored: [".env"],
      },
    });
  });

  it("tells changes from commits, until the project has them", async () => {
    commit(copy);
    expect(await readCopies([copy])).toMatchObject({ [copy]: { hasChanges: false } });
    writeFileSync(join(copy, "new.ts"), "");
    git(copy, "add", ".");
    commit(copy);
    expect(await readCopies([copy])).toMatchObject({ [copy]: { hasChanges: true } });
    git(project, "merge", BRANCH);
    expect(await readCopies([copy])).toMatchObject({ [copy]: { hasChanges: false } });
  });

  it("knows changes that were merged as one new commit", async () => {
    for (const name of ["one.ts", "two.ts"]) {
      writeFileSync(join(copy, name), name);
      git(copy, "add", ".");
      commit(copy);
    }
    git(project, "merge", "--squash", BRANCH);
    commit(project);
    expect(await readCopies([copy])).toMatchObject({ [copy]: { hasChanges: false } });
    writeFileSync(join(copy, "three.ts"), "");
    git(copy, "add", ".");
    commit(copy);
    expect(await readCopies([copy])).toMatchObject({ [copy]: { hasChanges: true } });
  });

  it("counts commits on no branch at all", async () => {
    git(copy, "switch", "--detach");
    commit(copy);
    expect(await readCopies([copy])).toMatchObject({
      [copy]: { branch: null, unsavedCommits: 1 },
    });
  });

  it("tells a copy that is gone from one it can't read", async () => {
    const gone = `${copy}-gone`;
    const broken = `${copy}-broken`;
    mkdirSync(broken);
    expect(await readCopies([gone, broken])).toEqual({ [gone]: null });
  });
});

describe("removeCopy", () => {
  it("removes a copy with nothing of its own, and its branch", async () => {
    expect(await removeCopy(copy)).toEqual({ ok: true });
    expect(existsSync(copy)).toBe(false);
    expect(branches()).toBe("main\n");
  });

  it("removes a copy whose commits another branch has", async () => {
    commit(copy);
    git(project, "merge", BRANCH);
    expect(await removeCopy(copy)).toEqual({ ok: true });
    expect(branches()).toBe("main\n");
  });

  it("keeps a copy with changed files, also when git is set to hide new ones", async () => {
    git(project, "config", "status.showUntrackedFiles", "no");
    writeFileSync(join(copy, "new.ts"), "");
    expect(await removeCopy(copy)).toEqual({ ok: false, reason: "It still holds 1 changed file." });
    expect(existsSync(join(copy, "new.ts"))).toBe(true);
  });

  it("keeps a copy with commits nothing else has", async () => {
    commit(copy);
    expect(await removeCopy(copy)).toMatchObject({ ok: false });
    expect(existsSync(copy)).toBe(true);
  });

  it("releases the lock of a session that ended, and no other", async () => {
    const lock = (reason: string): string =>
      git(project, "worktree", "lock", "--reason", reason, copy);
    for (const holder of [`claude session fix (pid ${process.pid} start 1)`, "mine"]) {
      lock(holder);
      expect(await removeCopy(copy), holder).toMatchObject({ ok: false });
      git(project, "worktree", "unlock", copy);
    }
    const ended = execFileSync("node", ["-p", "process.pid"]).toString().trim();
    lock(`claude session fix (pid ${ended} start 1)`);
    expect(await removeCopy(copy)).toEqual({ ok: true });
  });

  it("never touches a folder that isn't a copy", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const folder of [project, join(copy, "src"), `${project}/.claude/worktrees`]) {
      expect(await removeCopy(folder), folder).toMatchObject({ ok: false });
    }
    const plain = join(project, ".claude/worktrees/plain");
    mkdirSync(plain);
    expect(await removeCopy(plain)).toMatchObject({ ok: false });
    expect(existsSync(plain)).toBe(true);
  });
});
