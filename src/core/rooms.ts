import { roomForBash } from "./bash-rooms.ts";
import type { Location, Room, ToolInput } from "./events.ts";

const TOOL_ROOM: Readonly<Record<string, Room>> = {
  Read: "library",
  Grep: "library",
  Glob: "library",
  Write: "forge",
  Edit: "forge",
  MultiEdit: "forge",
  NotebookEdit: "forge",
};

/**
 * Where a tool call happens.
 *
 * @param input - only `Bash` inspects it, for the command
 * @returns the room, or `"hall"` for work that has none
 */
export function locationForTool(tool: string, input: ToolInput): Location {
  if (tool === "Bash") {
    const command = typeof input["command"] === "string" ? input["command"] : "";
    return roomForBash(command) ?? "hall";
  }
  return TOOL_ROOM[tool] ?? "hall";
}
