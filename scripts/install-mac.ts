/** Builds Promptopolis and puts it in the Applications folder, in place of an older one. */

import { execFileSync, spawnSync } from "node:child_process";
import { accessSync, constants, mkdirSync, renameSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const APP = "Promptopolis.app";

function applicationsFolder(): string {
  try {
    accessSync("/Applications", constants.W_OK);
    return "/Applications";
  } catch {
    // Only administrators can write there.
    const own = join(homedir(), "Applications");
    mkdirSync(own, { recursive: true });
    return own;
  }
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

if (process.platform !== "darwin") fail("This installs the Mac app, so it only runs on a Mac.");

const installed = join(applicationsFolder(), APP);

// Replacing an open app would break it and end its agents.
const isOpen = spawnSync("pgrep", ["-f", `${installed}/Contents/MacOS/`]).status === 0;
if (isOpen) fail("Promptopolis is open. Quit it (Cmd+Q), then run this again.");

execFileSync("npm", ["run", "package"], { stdio: "inherit" });

rmSync(installed, { recursive: true, force: true });
// Moved, not copied: macOS would list a second copy too.
renameSync(join("dist", `Promptopolis-darwin-${process.arch}`, APP), installed);

console.log(`\nInstalled ${installed}`);
execFileSync("open", ["-R", installed]);
