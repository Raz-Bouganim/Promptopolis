const PLAIN_REASONS: Readonly<Record<string, string>> = {
  "Path is outside allowed working directories": "this is outside the project's folder",
};

/**
 * Why Claude Code stopped to ask, in plain words where we have them.
 *
 * @returns the original text for a reason we don't know
 */
export function askReason(reason: string): string {
  return PLAIN_REASONS[reason] ?? reason;
}
