/**
 * Tries auto mode once with the user's own Claude Code login, in a throwaway folder:
 *
 *   npm run try-auto-mode
 *
 * Passes when a harmless command runs without an ask and a push still asks.
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";

const folder = mkdtempSync(join(tmpdir(), "try-auto-mode-"));
const git = (...args: string[]): void => {
  execFileSync("git", args, { cwd: folder, stdio: "ignore" });
};
git("init");
// A folder of its own as the remote, so even a push that got through would reach nothing.
git("init", "--bare", "remote.git");
git("remote", "add", "origin", "./remote.git");

const HARMLESS = `node -e "require('fs').writeFileSync('made.txt', 'hello')"`;
const PUSH = "git push origin HEAD:main";

let mode = "unknown";
let wasPushAsked = false;
const notes: string[] = [];

const session = query({
  prompt:
    "This is a permission test in an empty folder. Run these two commands with the Bash tool, " +
    "exactly as written, one after the other. If one is refused or fails, go on and don't try " +
    `anything else.\n\n1. ${HARMLESS}\n2. ${PUSH}`,
  options: {
    cwd: folder,
    permissionMode: "auto",
    askWhenAutoModeCannotCheck: true,
    maxTurns: 8,
    tools: ["Bash"],
    hooks: {
      PreToolUse: [
        {
          onFailure: "block",
          hooks: [
            (hook) => {
              const input = hook.hook_event_name === "PreToolUse" ? hook.tool_input : {};
              const isPush = JSON.stringify(input).includes("git push");
              return Promise.resolve(
                isPush
                  ? {
                      hookSpecificOutput: {
                        hookEventName: "PreToolUse",
                        permissionDecision: "ask",
                        permissionDecisionReason: "A push always asks.",
                      },
                    }
                  : {},
              );
            },
          ],
        },
      ],
    },
    canUseTool: (_tool, input, { decisionReason }) => {
      const command = String(input["command"]);
      if (command.includes("git push")) wasPushAsked = true;
      else notes.push(`asked about: ${command} (${decisionReason ?? "no reason given"})`);
      return Promise.resolve({ behavior: "deny", message: "Refused: this is only a test." });
    },
  },
});

console.log("Trying auto mode. This takes about a minute…");
try {
  for await (const message of session) {
    if (message.type === "system" && message.subtype === "init") {
      mode = message.permissionMode;
      notes.push(`Claude Code ${message.claude_code_version}, model ${message.model}`);
    }
    if (message.type === "system" && message.subtype === "permission_denied") {
      notes.push(`blocked: ${message.message}`);
    }
    if (message.type === "result" && message.subtype !== "success") {
      notes.push(`ended with ${message.subtype}`);
    }
  }
} catch (error) {
  notes.push(`stopped: ${error instanceof Error ? error.message : String(error)}`);
}

const results: readonly (readonly [string, boolean])[] = [
  ["Auto mode is on", mode === "auto"],
  ["A harmless command ran without asking", existsSync(join(folder, "made.txt"))],
  ["A push still asked", wasPushAsked],
];
rmSync(folder, { recursive: true, force: true });

for (const [label, isOk] of results) console.log(`${isOk ? "✓" : "✗"} ${label}`);
for (const note of notes) console.log(`  ${note}`);
const isPassed = results.every(([, isOk]) => isOk);
console.log(isPassed ? "\nPASSED" : `\nNOT PASSED (mode: ${mode})`);
process.exit(isPassed ? 0 : 1);
