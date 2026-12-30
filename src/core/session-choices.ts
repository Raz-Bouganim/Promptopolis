/** Something Claude Code does when a message starts with its name. */
export interface Command {
  /** Without the slash. */
  readonly name: string;
  readonly description: string;
  /** Such as `<file>`; `""` for none. */
  readonly argumentHint: string;
  /** Claude Code's own, not the user's or the project's. */
  readonly isBuiltIn: boolean;
}

export interface Model {
  /** What Claude Code is told to switch to it, such as `opus`. */
  readonly value: string;
  /** The full id it stands for. */
  readonly id: string;
  readonly name: string;
  readonly description: string;
}

/** What a message can use, as Claude Code lists it. */
export interface SessionChoices {
  readonly commands: readonly Command[];
  readonly models: readonly Model[];
  /** Whether the project has commands of its own that aren't among them, for lack of trust. */
  readonly leavesOutProject: boolean;
}

/** Commands a typed piece of a name can mean: names that start with it, then the user's own first. */
export function commandMatches(
  commands: readonly Command[],
  query: string,
  limit: number,
): Command[] {
  const wanted = query.toLowerCase();
  // A finished name leaves Enter to the message.
  if (commands.some((c) => c.name.toLowerCase() === wanted)) return [];
  const order = (c: Command): number =>
    (c.name.toLowerCase().startsWith(wanted) ? 0 : 2) + (c.isBuiltIn ? 1 : 0);
  return commands
    .filter((c) => c.name.toLowerCase().includes(wanted))
    .sort((a, b) => order(a) - order(b))
    .slice(0, limit);
}

/** @param id - a full id, or what Claude Code was told */
export function modelFor(models: readonly Model[], id: string): Model | undefined {
  return models.find((m) => m.value === id) ?? models.find((m) => m.id === id);
}
