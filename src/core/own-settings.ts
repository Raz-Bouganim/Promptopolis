/** What a project brings along for Claude Code: settings, instructions, agents and MCP servers. */
export interface OwnSettings {
  /** What was found, as paths to show. Empty when it brings nothing. */
  readonly files: readonly string[];
  /** Whether agents load them, because the user trusts the project. */
  readonly isTrusted: boolean;
}

export const NO_OWN_SETTINGS: OwnSettings = { files: [], isTrusted: false };

/** Whether agents would start without something the project brings. */
export function areLeftOut({ files, isTrusted }: OwnSettings): boolean {
  return files.length > 0 && !isTrusted;
}
