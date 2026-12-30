/**
 * Opens a packed Promptopolis the way the Dock does, with almost no environment, for a made-up
 * user, and checks that it works.
 *
 *   node scripts/check-packaged-app.ts <program inside the app> [flags for it]
 */

import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { join, resolve } from "node:path";
import type { PromptopolisBridge } from "../src/shared/ipc.ts";
import type { StartResult, TerminalInfo } from "../src/shared/run-ipc.ts";

const PORT = 9223;
const START_LIMIT_MS = 40_000;
const UNPUSHED = 7;

const [program, ...flags] = process.argv.slice(2);
assert(program, "missing the program to check");

const home = realpathSync(mkdtempSync(join(tmpdir(), "promptopolis-check-")));
const project = join(home, "Documents", "sample-shop");
const tools = join(home, "tools");
const saved = join(
  home,
  process.platform === "darwin" ? "Library/Application Support" : ".config",
  "Promptopolis",
);

/** A git that only the user's start-up file leads to. */
function installTool(): void {
  mkdirSync(tools);
  const git = join(tools, "git");
  writeFileSync(
    git,
    `#!/bin/sh\ncase "$*" in *rev-list*) echo ${UNPUSHED};; *) echo origin;; esac\n`,
  );
  chmodSync(git, 0o755);
  for (const file of [".zshrc", ".bash_profile"]) {
    writeFileSync(join(home, file), `echo Welcome\nexport PATH="${tools}:$PATH"\n`);
  }
}

/** What `npm run dev` leaves behind. */
function saveEarlierChoices(): void {
  mkdirSync(saved, { recursive: true });
  writeFileSync(join(saved, "you.json"), JSON.stringify({ name: "Sam", role: "", look: {} }));
  writeFileSync(join(saved, "town.json"), JSON.stringify({ added: [project] }));
}

/** Runs code in the app's page. */
async function inPage<T>(code: string): Promise<T> {
  const pages = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()) as {
    type: string;
    webSocketDebuggerUrl: string;
  }[];
  const page = pages.find(({ type }) => type === "page");
  assert(page, "the app has no window");
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((opened, reject) => {
    socket.onopen = opened;
    socket.onerror = reject;
  });
  const reply = new Promise<string>((received) => {
    socket.onmessage = ({ data }) => received(String(data));
  });
  socket.send(
    JSON.stringify({
      id: 1,
      method: "Runtime.evaluate",
      params: { expression: code, awaitPromise: true, returnByValue: true },
    }),
  );
  const { result } = JSON.parse(await reply) as {
    result: { result: { value: T }; exceptionDetails?: unknown };
  };
  socket.close();
  assert(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
  return result.result.value;
}

function ask<K extends keyof PromptopolisBridge>(
  name: K,
  ...args: Parameters<PromptopolisBridge[K]>
): Promise<Awaited<ReturnType<PromptopolisBridge[K]>>> {
  return inPage(`window.promptopolis.${name}(...${JSON.stringify(args)})`);
}

async function until<T>(what: string, attempt: () => Promise<T | false>): Promise<T> {
  const deadline = Date.now() + START_LIMIT_MS;
  let problem = "";
  while (Date.now() < deadline) {
    if (app.exitCode !== null) throw new Error(`the app stopped before ${what}`);
    try {
      const result = await attempt();
      if (result !== false) return result;
      problem = "";
    } catch (error) {
      problem = String(error);
    }
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error(`timed out before ${what}. ${problem}`);
}

execFileSync("git", ["init", "--quiet", project]);
installTool();
saveEarlierChoices();

const app = spawn(resolve(program), [`--remote-debugging-port=${PORT}`, ...flags], {
  cwd: "/",
  env: {
    HOME: home,
    CFFIXED_USER_HOME: home,
    USER: userInfo().username,
    PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
    // Only Linux has them, and shows no window without them.
    ...(process.env["DISPLAY"] && { DISPLAY: process.env["DISPLAY"] }),
    ...(process.env["XAUTHORITY"] && { XAUTHORITY: process.env["XAUTHORITY"] }),
  },
  stdio: "inherit",
});
const ended = new Promise((done) => app.once("exit", done));

try {
  const isShown = (selector: string): Promise<boolean> =>
    inPage(`document.querySelector("${selector}") !== null`);
  await until("the window", () => isShown("[aria-label='Map']"));
  console.log("✓ the window opens");

  if (await inPage<boolean>("document.createElement('canvas').getContext('webgl2') !== null")) {
    await until("the map", () => isShown("[aria-label='Map'] > canvas"));
    console.log("✓ it draws the map");
  } else {
    console.log("- the map was not checked: this computer has no graphics");
  }

  assert.equal((await ask("loadYou"))?.name, "Sam");
  assert.deepEqual((await ask("loadTown")).choices.added, [project]);
  console.log("✓ the character and the map of earlier runs are there");

  assert.deepEqual(await ask("readUnpushed", [project]), { [project]: UNPUSHED });
  console.log("✓ it finds the tools the user's shell finds");

  assert(Array.isArray((await ask("readOutsideSessions")).sessions));
  console.log("✓ Claude Code runs and lists sessions");

  const opened = await inPage<StartResult>(
    `window.promptopolis.run.openShell(${JSON.stringify(project)})`,
  );
  assert(opened.ok, "no terminal opens");
  await inPage(`window.promptopolis.run.typeInTerminal(${JSON.stringify(opened.id)}, "exit 7\\r")`);
  await until("the terminal closed", async () => {
    const terminal = (await inPage<TerminalInfo[]>("window.promptopolis.run.listTerminals()")).find(
      ({ id }) => id === opened.id,
    );
    return terminal?.ending?.exitCode === 7;
  });
  console.log("✓ a terminal opens and runs what is typed");

  await ask("spawnAgent", {
    name: "Check",
    agentClass: "Worker",
    cwd: project,
    prompt: "Say hello.",
  });
  const events = await until("the agent's session", async () => {
    const all = await ask("worldSnapshot");
    return all.some(({ kind }) => kind === "agent.session_started") && all;
  });
  console.log(`✓ an agent starts: ${events.map(({ kind }) => kind).join(", ")}`);
} finally {
  app.kill();
  await ended;
  rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
