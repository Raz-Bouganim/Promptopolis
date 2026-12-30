import { execFileSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { commitFiles, pushBranch, readWorkBranch } from "../work-branch.ts";

let project: string;
let copy: string;
const BRANCH = "worktree-fix-1a2b";

for (const role of ["AUTHOR", "COMMITTER"]) {
  vi.stubEnv(`GIT_${role}_NAME`, "t");
  vi.stubEnv(`GIT_${role}_EMAIL`, "t@example.com");
}

function git(folder: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd: folder, stdio: "pipe" }).toString().trim();
}

const write = (path: string, text: string): void => writeFileSync(join(copy, path), text);
const lastFiles = (): string[] =>
  git(copy, "show", "--name-status", "--no-renames", "--format=", "HEAD").split("\n");

/** A project with a remote, and a task's copy of it. */
beforeEach(() => {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), "promptopolis-branch-")));
  const server = join(folder, "server.git");
  project = join(folder, "shop");
  mkdirSync(project);
  git(folder, "init", "--bare", "-b", "main", server);
  git(project, "init", "-b", "main");
  for (const name of ["cart.ts", "old.ts", "[id].ts", "i.ts"])
    writeFileSync(join(project, name), "1");
  git(project, "add", ".");
  git(project, "commit", "-m", "start");
  git(project, "remote", "add", "origin", server);
  git(project, "push", "origin", "main");
  copy = join(project, ".claude/worktrees/fix-1a2b");
  git(project, "worktree", "add", "-b", BRANCH, copy);
});

describe("readWorkBranch", () => {
  it("lists what is changed, committed and pushed", async () => {
    write("cart.ts", "2");
    git(copy, "commit", "-am", "Fix the cart\n\nIt lost items.");
    write("new file.ts", "");
    expect(await readWorkBranch(copy)).toMatchObject({
      name: BRANCH,
      files: [{ path: "new file.ts", change: "new" }],
      commits: [{ subject: "Fix the cart", body: "It lost items." }],
      unpushed: 1,
      hasRemote: true,
      template: null,
    });
    expect(await pushBranch(copy)).toMatchObject({ ok: true });
    const pushed = await readWorkBranch(copy);
    expect(pushed.unpushed).toBe(0);
    expect(pushed.commits).toHaveLength(1);
  });

  it("refuses a copy that lost its checkout, where git would answer for the project", async () => {
    rmSync(join(copy, ".git"));
    await expect(readWorkBranch(copy)).rejects.toThrow("not a copy");
    write("cart.ts", "2");
    await expect(commitFiles(copy, "Oops", ["cart.ts"])).rejects.toThrow("not a copy");
  });
});

describe("commitFiles", () => {
  it("commits new, edited and deleted files, and only the chosen ones", async () => {
    write("cart.ts", "2");
    write("new.ts", "");
    write("secret.txt", "");
    git(copy, "add", "secret.txt");
    git(copy, "rm", "old.ts");
    const paths = ["cart.ts", "new.ts", "old.ts"];
    expect(await commitFiles(copy, "-m is no option here", paths)).toMatchObject({ ok: true });
    expect(lastFiles()).toEqual(["M\tcart.ts", "A\tnew.ts", "D\told.ts"]);
    expect(git(copy, "log", "-1", "--format=%s")).toBe("-m is no option here");
    expect(git(copy, "status", "--porcelain")).toBe("A  secret.txt");
  });

  it("takes a name with brackets as a name, not a pattern", async () => {
    write("[id].ts", "2");
    write("i.ts", "2");
    await commitFiles(copy, "Fix", ["[id].ts"]);
    expect(lastFiles()).toEqual(["M\t[id].ts"]);
  });

  it("works from a folder inside the checkout", async () => {
    mkdirSync(join(copy, "app"));
    write("cart.ts", "2");
    expect(await commitFiles(join(copy, "app"), "Fix", ["cart.ts"])).toMatchObject({ ok: true });
  });

  it("runs the project's hooks, and passes on why one refused", async () => {
    const hook = join(project, ".git/hooks/pre-commit");
    mkdirSync(join(project, ".git/hooks"), { recursive: true });
    writeFileSync(hook, "#!/bin/sh\necho 'lint failed' >&2\nexit 1\n");
    chmodSync(hook, 0o755);
    write("cart.ts", "2");
    expect(await commitFiles(copy, "Fix", ["cart.ts"])).toMatchObject({
      ok: false,
      message: "lint failed",
    });
    expect((await readWorkBranch(copy)).commits).toEqual([]);
  });

  it("refuses files that changed back or still conflict", async () => {
    expect(await commitFiles(copy, "Fix", ["cart.ts"])).toMatchObject({ ok: false });
    write("cart.ts", "2");
    git(copy, "commit", "-am", "ours");
    git(copy, "switch", "-c", "other", "main");
    write("cart.ts", "3");
    git(copy, "commit", "-am", "theirs");
    expect(() => git(copy, "merge", BRANCH)).toThrow();
    expect(await commitFiles(copy, "Fix", ["cart.ts"])).toMatchObject({
      ok: false,
      message: "Some of these files still have conflicts.",
    });
    expect(readFileSync(join(copy, "cart.ts"), "utf8")).toContain("<<<<<<<");
  });
});

describe("pushBranch", () => {
  it("never overwrites newer work on the remote", async () => {
    write("cart.ts", "2");
    git(copy, "commit", "-am", "first");
    await pushBranch(copy);
    git(copy, "commit", "--amend", "-m", "rewritten");
    const result = await pushBranch(copy);
    expect(result.ok).toBe(false);
    expect(result).not.toMatchObject({ message: expect.stringContaining("hint:") as string });
    expect(git(copy, "log", "-1", "--format=%s", `origin/${BRANCH}`)).toBe("first");
  });
});
