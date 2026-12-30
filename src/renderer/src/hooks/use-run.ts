import { useEffect, useState } from "react";
import type { RunCommand } from "../../../core/run-commands.ts";
import type {
  ProjectCommands,
  SiteState,
  StartResult,
  TerminalInfo,
} from "../../../shared/run-ipc.ts";
import { pollWhileVisible } from "../poll-while-visible.ts";

/** An agent can add a script or change one while you look. */
const PAUSE_MS = 3_000;

export interface RunModel {
  /** `null` until they are read, or when they can't be. */
  readonly project: ProjectCommands | null;
  /** The folder's own. */
  readonly terminals: readonly TerminalInfo[];
  /** The page in the preview, when it belongs to the folder. */
  readonly site: SiteState | null;
  /** Why the last thing didn't start, or `null`. */
  readonly problem: string | null;
  /** @returns the terminal it runs in, or `null` */
  run: (command: RunCommand) => Promise<string | null>;
  openShell: () => Promise<string | null>;
}

/**
 * What runs in a folder, and what could.
 *
 * @param trusted - the projects trusted here, so a change is read at once
 */
export function useRun(folder: string, trusted: readonly string[]): RunModel {
  const [project, setProject] = useState<ProjectCommands | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const terminals = useFeed<TerminalInfo[]>([], readTerminals, watchTerminals);
  const site = useFeed<SiteState | null>(null, readSite, watchSite);

  useEffect(() => {
    if (!window.promptopolis) return;
    return pollWhileVisible(
      () => window.promptopolis.run.readCommands(folder),
      setProject,
      PAUSE_MS,
    );
  }, [folder, trusted]);

  const start = async (starting: Promise<StartResult>): Promise<string | null> => {
    const result = await starting.catch(() => null);
    setProblem(result?.ok ? null : (result?.reason ?? "It couldn't be started."));
    return result?.ok ? result.id : null;
  };

  return {
    project,
    terminals: terminals.filter((t) => t.folder === folder),
    site: site?.folder === folder ? site : null,
    problem,
    run: (command) => start(window.promptopolis.run.runCommand({ folder, command })),
    openShell: () => start(window.promptopolis.run.openShell(folder)),
  };
}

const readTerminals = (): Promise<TerminalInfo[]> => window.promptopolis.run.listTerminals();
const watchTerminals = (take: (all: TerminalInfo[]) => void): (() => void) =>
  window.promptopolis.run.onTerminals(take);
const readSite = (): Promise<SiteState | null> => window.promptopolis.run.readSite();
const watchSite = (take: (site: SiteState | null) => void): (() => void) =>
  window.promptopolis.run.onSite(take);

/**
 * A value `main/` owns, and its changes.
 *
 * @param read - the same function on every render, like `watch`
 */
function useFeed<T>(
  first: T,
  read: () => Promise<T>,
  watch: (take: (value: T) => void) => () => void,
): T {
  const [value, setValue] = useState(first);
  useEffect(() => {
    if (!window.promptopolis) return;
    let isOutdated = false;
    const stop = watch((next) => {
      isOutdated = true;
      setValue(next);
    });
    read()
      .then((now) => {
        if (!isOutdated) setValue(now);
      })
      .catch((error: unknown) => console.warn("the run view couldn't be read", error));
    return () => {
      isOutdated = true;
      stop();
    };
  }, [read, watch]);
  return value;
}
