// The format of a `.claude/agents` file: YAML between two `---` lines, then instructions.

import { parse, stringify } from "yaml";
import type { ToolLimits } from "../core/agent-class/tool-limits.ts";
import {
  CLASS_FIELD,
  classOf,
  limitsToSave,
  type RosterDraft,
  type RosterMember,
} from "../core/roster.ts";

type Fields = Readonly<Record<string, unknown>>;

/** @returns `null` for a file Claude Code wouldn't take as an agent either */
export function parseAgentFile(content: string): Omit<RosterMember, "file" | "scope"> | null {
  const header = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(content)?.[1];
  if (header === undefined) return null;
  const fields = parseFields(header);
  const name = textOf(fields["name"]);
  const description = textOf(fields["description"]);
  if (!name || !description || name.length > 256 || /^-|:/.test(name)) return null;
  const allowed = toolNames(fields["tools"]);
  const limits: ToolLimits = {
    allowed: allowed?.includes("*") ? null : allowed,
    blocked: toolNames(fields["disallowedTools"]) ?? [],
  };
  const model = textOf(fields["model"]);
  return {
    name,
    description,
    agentClass: classOf(fields[CLASS_FIELD], limits),
    limits,
    model: model && model !== "inherit" ? model : null,
  };
}

export function writeAgentFile(draft: RosterDraft): string {
  const { allowed } = limitsToSave(draft.agentClass);
  const header = stringify(
    {
      name: draft.name.trim(),
      description: draft.description.trim(),
      ...(allowed && { tools: allowed.join(", ") }),
      [CLASS_FIELD]: draft.agentClass,
    },
    { lineWidth: 0 },
  );
  const instructions = draft.instructions.trim();
  return `---\n${header}---\n${instructions && `\n${instructions}\n`}`;
}

/** Claude Code also takes headers that aren't valid YAML, such as an unquoted "Use when: …". */
function parseFields(header: string): Fields {
  try {
    const fields: unknown = parse(header);
    if (typeof fields === "object" && fields !== null) return fields as Fields;
  } catch {
    // Read line by line below.
  }
  const lines = [...header.matchAll(/^([A-Za-z][\w-]*):[ \t]+(\S.*?)[ \t]*\r?$/gm)];
  return Object.fromEntries(lines.map(([, key = "", value]) => [key, value]));
}

function textOf(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

/** @returns `null` when the field is missing, which means no limit */
function toolNames(value: unknown): string[] | null {
  if (value === undefined || value === null) return null;
  const entries: unknown[] = Array.isArray(value)
    ? value
    : textOf(value)
        .replace(/^\[|\]$/g, "")
        .split(/,(?![^(]*\))/);
  return entries.map((entry) => textOf(entry).replace(/\(.*$/, "").trim()).filter(Boolean);
}
