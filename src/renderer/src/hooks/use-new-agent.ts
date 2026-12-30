import { useRef, useState } from "react";
import { knownClasses } from "../../../core/agent-class/registry.ts";
import { freeName, isNameTaken, suggestedName } from "../../../core/agent-names.ts";
import type { OwnSettings } from "../../../core/own-settings.ts";
import type { RosterMember } from "../../../core/roster.ts";
import type { WorldState } from "../../../core/world.ts";
import { EMPTY_DRAFT, extrasOf, type MessageDraft } from "../message-draft.ts";
import { useWorkplace, type Workplace } from "./use-workplace.ts";
import { useOwnSettings } from "./use-own-settings.ts";
import { useRoster, type Roster } from "./use-roster.ts";

/** The form that starts an agent. What is typed stays while the form is closed. */
export interface NewAgent {
  name: string;
  /** Used when the name is left blank. */
  suggestion: string;
  /** A roster member brings its own. */
  agentClass: string;
  /** Who can be started in the folder. */
  roster: Roster;
  /** `null` = someone new. */
  member: RosterMember | null;
  folder: string;
  /** The project the folder belongs to, or `""` for none yet. */
  project: string;
  /** What the project brings along for Claude Code. */
  ownSettings: OwnSettings;
  workplace: Workplace;
  task: MessageDraft;
  setName: (name: string) => void;
  setAgentClass: (agentClass: string) => void;
  setMember: (name: string | null) => void;
  setFolder: (folder: string) => void;
  changeTask: (change: (draft: MessageDraft) => MessageDraft) => void;
  /** Lets the user pick any folder to work in. */
  pickFolder: () => Promise<void>;
  isStarting: boolean;
  /** Why it couldn't start, or `null`. */
  problem: string | null;
  start: () => Promise<void>;
}

export function useNewAgent(
  world: WorldState,
  trusted: readonly string[],
  onStarted: (agentId: string, project: string) => void,
): NewAgent {
  // `null` until typed, so the field follows the next free name.
  const [typedName, setTypedName] = useState<string | null>(null);
  const [memberName, setMemberName] = useState<string | null>(null);
  const [newClass, setNewClass] = useState(knownClasses()[0] ?? "Worker");
  const [{ folder, project }, setPlace] = useState({ folder: "", project: "" });
  const ownSettings = useOwnSettings(folder, trusted);
  const roster = useRoster(folder || null, ownSettings.isTrusted);
  const [task, setTask] = useState(EMPTY_DRAFT);
  const [isStarting, setIsStarting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // State only blocks a second start after a render, which a double click can outrun.
  const isBusy = useRef(false);
  const member = roster.members.find((m) => m.name === memberName) ?? null;
  const agentClass = member?.agentClass ?? newClass;
  const workplace = useWorkplace(folder, agentClass);
  const suggestion = member?.name ?? suggestedName(world);
  const name = typedName?.trim() ? typedName.trim() : suggestion;

  const setMember = (chosen: string | null): void => {
    setMemberName(chosen);
    setTypedName(null);
    setProblem(null);
  };

  const problemBefore = (): string | null => {
    if (!folder) return "Choose a project for the agent to work in.";
    if (!task.text.trim()) return "Say what the agent should do.";
    if (isNameTaken(world, name)) {
      return `${name} is already working here. Pick another name, like ${freeName(world, name)}.`;
    }
    return null;
  };

  /** @param itsProject - the chosen folder itself, unless it lies inside one */
  const chooseFolder = (chosen: string, itsProject = chosen): void => {
    setPlace({ folder: chosen, project: itsProject });
    setProblem(null);
  };
  const pickFolder = async (): Promise<void> => {
    const picked = await window.promptopolis.pickFolder();
    if (picked) chooseFolder(picked.path, picked.project);
  };

  const start = async (): Promise<void> => {
    if (isBusy.current) return;
    const missing = problemBefore();
    setProblem(missing);
    if (missing) return;
    isBusy.current = true;
    setIsStarting(true);
    try {
      const started = await window.promptopolis.spawnAgent({
        name,
        agentClass,
        cwd: folder,
        prompt: task.text,
        ...extrasOf(task),
        hasOwnCopy: await workplace.hasOwnCopy(),
        ...(member && { rosterName: member.name }),
      });
      setTask(EMPTY_DRAFT);
      setMember(null);
      onStarted(started.agentId, started.project);
    } catch {
      setProblem(
        member
          ? `${member.name} couldn't be started. Check that the folder and ${member.file} still exist.`
          : "The agent couldn't be started. Check that the folder exists.",
      );
    } finally {
      isBusy.current = false;
      setIsStarting(false);
    }
  };

  return {
    name: typedName ?? suggestion,
    suggestion,
    agentClass,
    roster,
    member,
    folder,
    project,
    ownSettings,
    workplace,
    task,
    setName: setTypedName,
    setAgentClass: setNewClass,
    setMember,
    setFolder: (chosen) => chooseFolder(chosen),
    changeTask: setTask,
    pickFolder,
    isStarting,
    problem,
    start,
  };
}
