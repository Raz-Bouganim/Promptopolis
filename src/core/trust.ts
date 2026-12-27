/** `ask` = the user answers what their settings don't allow; `auto` = Claude Code's auto mode. */
export type Trust = "ask" | "auto";

/** By project path. A missing project hasn't been set by the user yet. */
export type TrustChoices = Readonly<Record<string, Trust>>;

/** An unset project may be a client's, and nothing on disk says so. Its agents ask. */
export function trustIn(choices: TrustChoices, project: string): Trust {
  return choices[project] ?? "ask";
}

export function isTrust(value: unknown): value is Trust {
  return value === "ask" || value === "auto";
}

/**
 * How an agent's calls are decided right now, in a few words.
 *
 * @param mode - what its session reported, or `null` before it did
 */
export function trustNote(mode: Trust | null, wanted: Trust): string | null {
  if (mode === null) return null;
  if (mode === "auto") return "auto mode";
  return wanted === "auto" ? "asks you first, auto mode isn't available" : "asks you first";
}
