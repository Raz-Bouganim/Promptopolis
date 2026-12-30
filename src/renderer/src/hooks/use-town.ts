// The town's data and which building is open. History is read once per launch; agents started
// since then come from the world. Verified live via the stub.

import { useEffect, useState } from "react";
import type { Checks } from "../../../core/checks.ts";
import { townLinks, type FoundLink, type TownLinks } from "../../../core/links.ts";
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
import type { Trust, TrustChoices } from "../../../core/trust.ts";
import type { WorldState } from "../../../core/world.ts";
import type { Unpushed } from "../../../core/unpushed.ts";
import { pollWhileVisible } from "../poll-while-visible.ts";

/** Each reading starts a `claude` process, so it isn't done more often. */
const OUTSIDE_PAUSE_MS = 5_000;

/** Each reading runs git in every project. */
const UNPUSHED_PAUSE_MS = 10_000;

export interface TownModel extends Town {
  isLoading: boolean;
  /** Why something the user should know about failed, or `null`. */
  problem: string | null;
  /** False once the sessions outside Promptopolis couldn't be read. */
  isOutsideKnown: boolean;
  /** The open building, or `null` for the town. */
  open: TownBuilding | null;
  links: TownLinks;
  unpushed: Unpushed;
  trust: TrustChoices;
  setTrust: (project: string, trust: Trust) => void;
  /** Projects the user trusts here. */
  trusted: readonly string[];
  setTrusted: (project: string, isTrusted: boolean) => void;
  enter: (project: string) => void;
  leave: () => void;
  hide: (project: string) => void;
  add: (project: string) => void;
  /** Lets the user pick a folder to add. */
  addFolder: () => Promise<void>;
  join: (a: string, b: string) => void;
  separate: (a: string, b: string) => void;
}

export function useTown(world: WorldState): TownModel {
  const [history, setHistory] = useState<readonly ProjectRecord[]>([]);
  const [checks, setChecks] = useState<Checks>({});
  const [foundLinks, setFoundLinks] = useState<readonly FoundLink[]>([]);
  const [choices, setChoices] = useState<TownChoices>(NO_CHOICES);
  const [unpushed, setUnpushed] = useState<Unpushed>({});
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

  useEffect(() => {
    if (!window.promptopolis) return;
    return pollWhileVisible(
      () => window.promptopolis.readOutsideSessions(),
      (reading) => {
        setOutside(reading);
        if (reading) setHistory((h) => withOutsideUse(h, reading));
      },
      OUTSIDE_PAUSE_MS,
    );
  }, []);

  const save = (change: Promise<TownChoices>): void => {
    setProblem(null);
    change.then(setChoices).catch(() => setProblem("That change couldn't be saved."));
  };

  const town = layOutTown(world, { history, outside: outside?.sessions ?? [], checks }, choices);
  const projects = town.buildings.map((b) => b.project);

  const homeless = JSON.stringify(
    town.buildings.filter((b) => b.berth === null).map((b) => b.project),
  );
  useEffect(() => {
    if (isLoading || homeless === "[]") return;
    window.promptopolis
      .placeProjects(JSON.parse(homeless) as string[])
      .then(setChoices)
      .catch(() => setProblem("Some islands couldn't be given a place."));
  }, [isLoading, homeless]);

  // The array is new on every render; the paths in it rarely change.
  const projectList = JSON.stringify(projects);
  useEffect(() => {
    if (!window.promptopolis) return;
    let isStale = false;
    window.promptopolis
      .findLinks(JSON.parse(projectList) as string[])
      .then((found) => {
        if (!isStale) setFoundLinks(found);
      })
      .catch((error: unknown) => console.warn("project links couldn't be read", error));
    return () => {
      isStale = true;
    };
  }, [projectList]);

  useEffect(() => {
    if (!window.promptopolis) return;
    const paths = JSON.parse(projectList) as string[];
    return pollWhileVisible(
      () => window.promptopolis.readUnpushed(paths),
      (reading) => setUnpushed(reading ?? {}),
      UNPUSHED_PAUSE_MS,
    );
  }, [projectList]);

  return {
    ...town,
    isLoading,
    problem,
    isOutsideKnown: outside !== null,
    open: town.buildings.find((b) => b.project === openProject) ?? null,
    links: townLinks(foundLinks, choices, new Set(projects)),
    unpushed,
    trust: choices.trust,
    setTrust: (project, trust) => save(window.promptopolis.setTrust({ project, trust })),
    trusted: choices.trusted,
    setTrusted: (project, isTrusted) =>
      save(window.promptopolis.setTrusted({ project, isTrusted })),
    enter: setOpenProject,
    leave: () => setOpenProject(null),
    hide: (project) => save(window.promptopolis.hideProject(project)),
    add: (project) => save(window.promptopolis.addProject(project)),
    addFolder: async () => {
      const picked = await window.promptopolis.pickFolder();
      if (picked) save(window.promptopolis.addProject(picked.path));
    },
    join: (a, b) => save(window.promptopolis.joinProjects(a, b)),
    separate: (a, b) => save(window.promptopolis.separateProjects(a, b)),
  };
}
