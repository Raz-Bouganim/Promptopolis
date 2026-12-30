import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";

/** What Claude Code loads from a folder and the folders above it. */
const LOADED = [
  ".claude/settings.json",
  ".claude/settings.local.json",
  ".mcp.json",
  "CLAUDE.md",
  "CLAUDE.local.md",
  ".claude/CLAUDE.md",
  ".claude/rules",
  ".claude/agents",
  ".claude/skills",
  ".claude/commands",
];

/** Where Claude Code keeps, by folder, whether the user trusts it. */
function claudeRecord(): string {
  return join(process.env["CLAUDE_CONFIG_DIR"] ?? homedir(), ".claude.json");
}

/** What a folder brings along for Claude Code, as paths relative to it. */
export function findOwnSettings(folder: string, home = homedir()): string[] {
  const start = resolve(folder);
  return withParents(start)
    .filter((dir) => dir !== home)
    .flatMap((dir) => LOADED.map((name) => join(dir, name)))
    .filter((path) => existsSync(path))
    .map((path) => relative(start, path));
}

/** Whether the user already told Claude Code in a terminal that they trust a folder, or one around it. */
export function isTrustedInClaude(folder: string, record = claudeRecord()): boolean {
  const projects = readProjects(record);
  return withParents(resolve(folder)).some((dir) => {
    // An own property, or a folder named `constructor` would find something.
    const entry = Object.hasOwn(projects, dir) ? projects[dir] : undefined;
    return isRecord(entry) && entry["hasTrustDialogAccepted"] === true;
  });
}

/** Empty when there is no record, or it can't be read, so nothing counts as trusted. */
function readProjects(record: string): Readonly<Record<string, unknown>> {
  try {
    const saved: unknown = JSON.parse(readFileSync(record, "utf8"));
    const projects = isRecord(saved) ? saved["projects"] : undefined;
    return isRecord(projects) ? projects : {};
  } catch (error) {
    const isMissing = (error as NodeJS.ErrnoException).code === "ENOENT";
    if (!isMissing) console.warn(`[settings] could not read ${record}`, error);
    return {};
  }
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

/** The folder first, the root last. */
function withParents(folder: string): string[] {
  const parent = dirname(folder);
  return parent === folder ? [folder] : [folder, ...withParents(parent)];
}
