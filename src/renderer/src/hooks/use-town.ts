// The town's data and which building is open. History is read once per launch; agents started
// since then come from the world. Verified live via the stub.

import { useEffect, useState } from "react";
import type { Checks } from "../../../core/checks.ts";
import {
  NO_CHOICES,
  layOutTown,
  withOutsideUse,
  type OutsideReading,
  type ProjectRecord,
  type Town,
  type TownBuilding,
  type TownChoices,
} from "../../../core/town.ts";
import type { WorldState } from "../../../core/world.ts";
import { watchOutsideSessions } from "../watch-outside-sessions.ts";

export interface TownModel extends Town {
  isLoading: boolean;
  /** Why something the user should know about failed, or `null`. */
  problem: string | null;
  /** False once the sessions outside Promptopolis couldn't be read. */
  isOutsideKnown: boolean;
  /** The open building, or `null` for the town. */
  open: TownBuilding | null;
  enter: (project: string) => void;
  leave: () => void;
  hide: (project: string) => void;
  add: (project: string) => void;
  chooseFolder: () => void;
}

export function useTown(world: WorldState): TownModel {
  const [history, setHistory] = useState<readonly ProjectRecord[]>([]);
  const [checks, setChecks] = useState<Checks>({});
  const [choices, setChoices] = useState<TownChoices>(NO_CHOICES);
  const [isLoading, setIsLoading] = useState(() => Boolean(window.promptopolis));
  const [problem, setProblem] = useState<string | null>(null);
  /** `undefined` before the first reading, `null` when the latest one failed. */
  const [outside, setOutside] = useState<OutsideReading | null>();
  const [openProject, setOpenProject] = useState<string | null>(null);

  useEffect(() => {
    if (!window.promptopolis) return;
    window.promptopolis
      .loadTown()
      .then((loaded) => {
        setHistory(loaded.history);
        setChoices(loaded.choices);
        setChecks(loaded.checks);
        if (!loaded.isHistoryRead) setProblem("Your past projects couldn't be read.");
      })
      .catch(() => setProblem("The town couldn't be loaded."))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(
    () =>
      watchOutsideSessions((reading) => {
        setOutside(reading);
        if (reading) setHistory((h) => withOutsideUse(h, reading));
      }),
    [],
  );

  const save = (change: Promise<TownChoices>): void => {
    setProblem(null);
    change.then(setChoices).catch(() => setProblem("That change couldn't be saved."));
  };

  const town = layOutTown(world, { history, outside: outside?.sessions ?? [], checks }, choices);
  return {
    ...town,
    isLoading,
    problem,
    isOutsideKnown: outside !== null,
    open: town.buildings.find((b) => b.project === openProject) ?? null,
    enter: setOpenProject,
    leave: () => setOpenProject(null),
    hide: (project) => save(window.promptopolis.hideProject(project)),
    add: (project) => save(window.promptopolis.addProject(project)),
    chooseFolder: () => save(window.promptopolis.chooseProjectFolder()),
  };
}
