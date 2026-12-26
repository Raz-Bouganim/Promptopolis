import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  type Dirent,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
  draftProblem,
  type RosterDraft,
  type RosterMember,
  type RosterScope,
} from "../core/roster.ts";
import { parseAgentFile, writeAgentFile } from "./agent-file.ts";

/** Where Claude Code keeps the user's own files. */
function claudeHome(): string {
  return process.env["CLAUDE_CONFIG_DIR"] ?? join(homedir(), ".claude");
}

/**
 * The agents Claude Code would find from a folder. As there, the nearest file wins a name.
 *
 * @param folder - `null` for only the user's own
 */
export function readRoster(folder: string | null, home = claudeHome()): RosterMember[] {
  const own = join(home, "agents");
  const nearby = folder === null ? [] : projectAgentFolders(folder).filter((dir) => dir !== own);
  const found = [...nearby.flatMap((dir) => membersIn(dir, "project")), ...membersIn(own, "yours")];
  const byName = new Map<string, RosterMember>();
  for (const member of found) if (!byName.has(member.name)) byName.set(member.name, member);
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export type SaveResult =
  { readonly ok: true; readonly file: string } | { readonly ok: false; readonly reason: string };

/**
 * Writes a new agent file; never over an existing one.
 *
 * @param project  - the folder a `project` draft is saved in
 * @param fileName - without extension; a number is added when it is taken
 */
export function saveToRoster(
  draft: RosterDraft,
  project: string | null,
  fileName: string,
  home = claudeHome(),
): SaveResult {
  if (draft.scope === "project" && project === null) {
    return { ok: false, reason: "Choose a project to save it in." };
  }
  const dir =
    draft.scope === "yours" ? join(home, "agents") : join(project ?? "", ".claude", "agents");
  const problem = draftProblem(draft, membersIn(dir, draft.scope));
  if (problem) return { ok: false, reason: problem };
  try {
    mkdirSync(dir, { recursive: true });
    const file = freeFile(dir, fileName);
    writeFileSync(file, writeAgentFile(draft), { flag: "wx" });
    return { ok: true, file };
  } catch (error) {
    console.error("[roster] could not save an agent", error);
    return { ok: false, reason: `It couldn't be saved in ${dir}.` };
  }
}

/** From the folder up to its repository's root, nearest first. */
function projectAgentFolders(folder: string): string[] {
  const start = resolve(folder);
  const folders: string[] = [];
  for (let dir = start; ; dir = dirname(dir)) {
    folders.push(join(dir, ".claude", "agents"));
    if (existsSync(join(dir, ".git"))) return folders;
    if (dirname(dir) === dir) return folders.slice(0, 1);
  }
}

function membersIn(dir: string, scope: RosterScope): RosterMember[] {
  return markdownFiles(dir).flatMap((file) => {
    try {
      const member = parseAgentFile(readFileSync(file, "utf8"));
      return member ? [{ ...member, file, scope }] : [];
    } catch (error) {
      console.warn(`[roster] skipping unreadable ${file}`, error);
      return [];
    }
  });
}

function markdownFiles(dir: string): string[] {
  let entries: Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true, recursive: true });
  } catch (error) {
    const isMissing = (error as NodeJS.ErrnoException).code === "ENOENT";
    if (!isMissing) console.warn(`[roster] could not read ${dir}`, error);
    return [];
  }
  return entries
    .filter((entry) => !entry.isDirectory() && entry.name.endsWith(".md"))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
}

function freeFile(dir: string, name: string): string {
  for (let round = 1; ; round += 1) {
    const file = join(dir, `${round === 1 ? name : `${name}-${round}`}.md`);
    if (!existsSync(file)) return file;
  }
}
