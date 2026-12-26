import { useRef, useState } from "react";
import { knownClasses } from "../../../core/agent-class/registry.ts";
import { isNameTaken, suggestedName } from "../../../core/agent-names.ts";
import type { WorldState } from "../../../core/world.ts";

/** The form that starts an agent. What is typed stays while the form is closed. */
export interface NewAgent {
  name: string;
  /** Used when the name is left blank. */
  suggestion: string;
  agentClass: string;
  folder: string;
  task: string;
  setName: (name: string) => void;
  setAgentClass: (agentClass: string) => void;
  setFolder: (folder: string) => void;
  setTask: (task: string) => void;
  /** Lets the user pick any folder to work in. */
  pickFolder: () => Promise<void>;
  isStarting: boolean;
  /** Why it couldn't start, or `null`. */
  problem: string | null;
  start: () => Promise<void>;
}

export function useNewAgent(
  world: WorldState,
  onStarted: (agentId: string, project: string) => void,
): NewAgent {
  // `null` until typed, so the field follows the next free name.
  const [typedName, setTypedName] = useState<string | null>(null);
  const [agentClass, setAgentClass] = useState(knownClasses()[0] ?? "Builder");
  const [folder, setFolder] = useState("");
  const [task, setTask] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // State only blocks a second start after a render, which a double click can outrun.
  const isBusy = useRef(false);
  const suggestion = suggestedName(world);
  const name = typedName?.trim() ? typedName.trim() : suggestion;

  const problemBefore = (): string | null => {
    if (!folder) return "Choose a project for the agent to work in.";
    if (!task.trim()) return "Say what the agent should do.";
    if (isNameTaken(world, name)) {
      return `${name} is already working here. Pick another name, like ${suggestion}.`;
    }
    return null;
  };

  const chooseFolder = (chosen: string): void => {
    setFolder(chosen);
    setProblem(null);
  };
  const pickFolder = async (): Promise<void> => {
    const picked = await window.promptopolis.pickFolder();
    if (picked !== null) chooseFolder(picked);
  };

  const start = async (): Promise<void> => {
    if (isBusy.current) return;
    const missing = problemBefore();
    setProblem(missing);
    if (missing) return;
    isBusy.current = true;
    setIsStarting(true);
    try {
      const { agentId, project } = await window.promptopolis.spawnAgent({
        name,
        agentClass,
        cwd: folder,
        prompt: task,
      });
      setTask("");
      setTypedName(null);
      onStarted(agentId, project);
    } catch {
      setProblem("The agent couldn't be started. Check that the folder exists.");
    } finally {
      isBusy.current = false;
      setIsStarting(false);
    }
  };

  return {
    name: typedName ?? suggestion,
    suggestion,
    agentClass,
    folder,
    task,
    setName: setTypedName,
    setAgentClass,
    setFolder: chooseFolder,
    setTask,
    pickFolder,
    isStarting,
    problem,
    start,
  };
}
