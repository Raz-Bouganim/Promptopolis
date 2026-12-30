// What a project lets you run, read from the files its own tools use.

export type CommandRole = "run" | "test" | "build" | "install" | "other";

export interface RunCommand {
  readonly program: string;
  readonly args: readonly string[];
  readonly role: CommandRole;
  /** The script behind it, or `null` when the command says it all. */
  readonly script: string | null;
}

/** What starts it. */
export type CommandCall = Pick<RunCommand, "program" | "args">;

export type PackageManager = "npm" | "pnpm" | "yarn" | "bun";

/** The first match counts. */
const LOCK_FILES: readonly (readonly [file: string, manager: PackageManager])[] = [
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["package-lock.json", "npm"],
];

/** Scripts that do a role's job under another name, best first. */
const ROLE_SCRIPTS: Readonly<Record<string, CommandRole>> = {
  dev: "run",
  start: "run",
  serve: "run",
  develop: "run",
  test: "test",
  build: "build",
};

/** What `npm init` writes. It only fails. */
const NO_TESTS = "no test specified";

const TOOLCHAINS: Readonly<Record<string, readonly RunCommand[]>> = {
  "Cargo.toml": [
    plain("run", "cargo", "run"),
    plain("test", "cargo", "test"),
    plain("build", "cargo", "build"),
  ],
  "go.mod": [plain("test", "go", "test", "./..."), plain("build", "go", "build", "./...")],
  "manage.py": [
    plain("run", "python3", "manage.py", "runserver"),
    plain("test", "python3", "manage.py", "test"),
  ],
  "pytest.ini": [plain("test", "pytest")],
};

function plain(role: CommandRole, program: string, ...args: string[]): RunCommand {
  return { program, args, role, script: null };
}

/** @param names - files in a folder */
export function lockedManager(names: readonly string[]): PackageManager | null {
  return LOCK_FILES.find(([file]) => names.includes(file))?.[1] ?? null;
}

/**
 * The commands a folder offers, the ones for the most common jobs first.
 *
 * @param names - files in the folder
 * @param packageJson - its parsed `package.json`, or `null` without one
 * @param manager - from a lock file, or `null` when there is none
 */
export function commandsFor(
  names: readonly string[],
  packageJson: unknown,
  manager: PackageManager | null,
): RunCommand[] {
  const others = names.flatMap((name) =>
    Object.hasOwn(TOOLCHAINS, name) ? (TOOLCHAINS[name] ?? []) : [],
  );
  return [...packageCommands(packageJson, manager), ...others];
}

function packageCommands(packageJson: unknown, locked: PackageManager | null): RunCommand[] {
  if (!isRecord(packageJson)) return [];
  const manager = locked ?? namedManager(packageJson["packageManager"]) ?? "npm";
  const scripts = isRecord(packageJson["scripts"]) ? packageJson["scripts"] : {};
  const rank = Object.keys(ROLE_SCRIPTS);
  const place = (name: string): number =>
    (rank.indexOf(name) + rank.length + 1) % (rank.length + 1);
  const offered = Object.keys(scripts)
    // A leading dash would make it an option of the package manager.
    .filter((name) => !name.startsWith("-") && !isHook(name, scripts))
    .sort((a, b) => place(a) - place(b));
  return [
    ...offered.flatMap((name): RunCommand[] => {
      const script = scriptSteps(name, scripts);
      if (script === null || (name === "test" && script.includes(NO_TESTS))) return [];
      const role = Object.hasOwn(ROLE_SCRIPTS, name) ? ROLE_SCRIPTS[name] : undefined;
      return [{ program: manager, args: ["run", name], role: role ?? "other", script }];
    }),
    plain("install", manager, "install"),
  ];
}

/** `pretest` runs by itself before `test`. */
function isHook(name: string, scripts: Readonly<Record<string, unknown>>): boolean {
  const main = /^(?:pre|post)(.+)$/.exec(name)?.[1];
  return main !== undefined && Object.hasOwn(scripts, main);
}

/** Everything the script sets off, with the hooks around it. */
function scriptSteps(name: string, scripts: Readonly<Record<string, unknown>>): string | null {
  if (typeof scripts[name] !== "string") return null;
  return [`pre${name}`, name, `post${name}`]
    .map((step) => (Object.hasOwn(scripts, step) ? scripts[step] : undefined))
    .filter((step) => typeof step === "string")
    .join(" && ");
}

function namedManager(value: unknown): PackageManager | null {
  const name = typeof value === "string" ? /^(npm|pnpm|yarn|bun)@/.exec(value)?.[1] : undefined;
  return (name as PackageManager | undefined) ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** As you would type it. */
export function commandLine({ program, args }: CommandCall): string {
  return [program, ...args].join(" ");
}

/** Whether two commands do the same, script included. */
export function isSameCommand(a: RunCommand, b: RunCommand): boolean {
  return commandLine(a) === commandLine(b) && a.script === b.script;
}
