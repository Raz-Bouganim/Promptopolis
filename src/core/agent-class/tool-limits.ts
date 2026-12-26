/** Which tools an agent's own file leaves it, on top of its class. */
export interface ToolLimits {
  /** `null` = every tool. */
  readonly allowed: readonly string[] | null;
  readonly blocked: readonly string[];
}

export const NO_LIMITS: ToolLimits = { allowed: null, blocked: [] };

export function isWithinLimits({ allowed, blocked }: ToolLimits, tool: string): boolean {
  return (allowed === null || allowed.includes(tool)) && !blocked.includes(tool);
}
