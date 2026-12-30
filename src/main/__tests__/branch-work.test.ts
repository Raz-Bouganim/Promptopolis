import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BranchWork } from "../branch-work.ts";

const folder = realpathSync(mkdtempSync(join(tmpdir(), "promptopolis-branch-work-")));
const project = join(folder, "shop");
const replies = join(folder, "replies.json");
const calls = join(folder, "calls.ndjson");

const REPOSITORY = {
  defaultBranchRef: { name: "main" },
  mergeCommitAllowed: true,
  squashMergeAllowed: true,
  rebaseMergeAllowed: false,
  viewerDefaultMergeMethod: "MERGE",
};
const PULL = {
  number: 7,
  title: "Fix the cart",
  url: "https://github.com/acme/shop/pull/7",
  state: "OPEN",
  baseRefName: "main",
  headRefOid: "abc",
  isCrossRepository: false,
  mergeStateStatus: "UNSTABLE",
  statusCheckRollup: [
    {
      __typename: "CheckRun",
      name: "test",
      status: "COMPLETED",
      conclusion: "TIMED_OUT",
      detailsUrl: "https://ci.example.com/1",
    },
    { __typename: "CheckRun", name: "lint", status: "QUEUED", conclusion: "", detailsUrl: "" },
    { __typename: "StatusContext", context: "deploy", state: "SUCCESS", targetUrl: "" },
  ],
};

/** Stands in for GitHub's tool: writes down each call and answers with what a test set. */
const STAND_IN = `#!${process.execPath}
const { appendFileSync, existsSync, readFileSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + "\\n");
const reply = JSON.parse(readFileSync(${JSON.stringify(replies)}, "utf8"))[args[0] + " " + args[1]] ?? {};
while (reply.until && !existsSync(reply.until)) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
if (reply.error) console.error(reply.error);
if (reply.out) console.log(JSON.stringify(reply.out));
process.exit(reply.code ?? 0);
`;

type Replies = Record<string, { out?: unknown; error?: string; code?: number; until?: string }>;
const reply = (all: Replies): void => writeFileSync(replies, JSON.stringify(all));
const called = (): string[][] =>
  readFileSync(calls, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as string[]);

function git(...args: string[]): void {
  execFileSync("git", args, { cwd: project, stdio: "ignore" });
}

for (const role of ["AUTHOR", "COMMITTER"]) {
  vi.stubEnv(`GIT_${role}_NAME`, "t");
  vi.stubEnv(`GIT_${role}_EMAIL`, "t@example.com");
}
mkdirSync(join(folder, "bin"));
writeFileSync(join(folder, "bin/gh"), STAND_IN, { mode: 0o755 });
vi.stubEnv("PATH", `${join(folder, "bin")}${delimiter}${process.env["PATH"]}`);
mkdirSync(project);
git("init", "--bare", "-b", "main", join(folder, "server.git"));
git("init", "-b", "main");
git("remote", "add", "origin", join(folder, "server.git"));
git("commit", "--allow-empty", "-m", "start");
git("push", "origin", "main");

beforeEach(() => {
  writeFileSync(calls, "");
  git("switch", "-C", "fix", "main");
});

describe("reading GitHub", () => {
  it("translates the pull request, its checks and the ways to merge", async () => {
    const fork = { ...PULL, number: 9, isCrossRepository: true };
    const old = { ...PULL, number: 8, state: "MERGED" };
    reply({ "repo view": { out: REPOSITORY }, "pr list": { out: [fork, old, PULL] } });
    const work = new BranchWork();
    expect(await work.readGitHub(project, "fix")).toEqual({
      ok: true,
      repository: { defaultBranch: "main", mergeMethods: ["merge", "squash"] },
      pull: {
        number: 7,
        title: PULL.title,
        url: PULL.url,
        state: "open",
        base: "main",
        headSha: "abc",
        mergeState: "unstable",
        checks: [
          { name: "test", outcome: "failed", url: "https://ci.example.com/1" },
          { name: "lint", outcome: "running", url: null },
          { name: "deploy", outcome: "passed", url: null },
        ],
      },
    });
    expect(work.isKnownPage("https://ci.example.com/1")).toBe(true);
    expect(work.isKnownPage("https://example.com")).toBe(false);
  });

  it("tells being signed out from another failure", async () => {
    reply({ "repo view": { code: 4 } });
    expect(await new BranchWork().readGitHub(project, null)).toEqual({
      ok: false,
      problem: "signed-out",
    });
    reply({ "repo view": { code: 1, error: "no GitHub remote" } });
    expect(await new BranchWork().readGitHub(project, null)).toMatchObject({
      problem: "other",
      message: "no GitHub remote",
    });
  });
});

describe("acting", () => {
  const request = { folder: project, base: "main", title: "--draft", body: "Why" };

  it("pushes before it opens a pull request", async () => {
    git("commit", "--allow-empty", "-m", "Fix the cart");
    reply({});
    expect(await new BranchWork().openPull(request)).toBe(true);
    expect(called()).toEqual([
      ["pr", "create", "--head=fix", "--base=main", "--title=--draft", "--body=Why"],
    ]);
    git("rev-parse", "--verify", "origin/fix");
  });

  it("won't open one from the branch it goes into, and pushes nothing", async () => {
    git("switch", "main");
    git("commit", "--allow-empty", "-m", "local");
    const work = new BranchWork();
    expect(await work.openPull(request)).toBe(false);
    expect((await work.read(project)).branch?.unpushed).toBe(1);
    expect(called()).toEqual([]);
    git("reset", "--hard", "origin/main");
  });

  it("merges only the commit the user saw, never as an administrator", async () => {
    reply({});
    await new BranchWork().merge({ folder: project, number: 7, headSha: "abc", method: "squash" });
    expect(called()).toEqual([["pr", "merge", "7", "--squash", "--match-head-commit=abc"]]);
  });

  it("learns what is new on the remote after a merge", async () => {
    git("--git-dir", join(folder, "server.git"), "branch", "newer", "main");
    reply({});
    await new BranchWork().merge({ folder: project, number: 7, headSha: "abc", method: "squash" });
    expect(() => git("rev-parse", "--verify", "origin/newer")).not.toThrow();
  });

  it("does one thing at a time, and shows it", async () => {
    const go = join(folder, "go");
    reply({ "pr merge": { until: go } });
    const work = new BranchWork();
    const merge = { folder: project, number: 7, headSha: "abc", method: "squash" } as const;
    const first = work.merge(merge);
    expect((await work.read(project)).running).toBe("merge");
    expect(await work.merge(merge)).toBe(false);
    writeFileSync(go, "");
    expect(await first).toBe(true);
    expect((await work.read(project)).running).toBeNull();
    expect(called()).toHaveLength(1);
  });

  it("keeps a failure until the work moves on", async () => {
    reply({ "pr merge": { code: 1, error: "head was modified" } });
    const work = new BranchWork();
    await work.merge({ folder: project, number: 7, headSha: "abc", method: "squash" });
    const failure = { action: "merge", reason: "head was modified" };
    expect((await work.read(project)).failure).toEqual(failure);
    git("commit", "--allow-empty", "-m", "more");
    expect((await work.read(project)).failure).toBeNull();
  });
});
