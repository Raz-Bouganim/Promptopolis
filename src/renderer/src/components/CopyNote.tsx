// What is in a task's copy, and once the task has ended, a way to remove it.

import { useState } from "react";
import {
  copyAround,
  unsavedWork,
  type CopyState,
  type RemoveCopyResult,
} from "../../../core/copies.ts";
import type { AgentState } from "../../../core/world.ts";
import type { CopiesModel } from "../hooks/use-copies.ts";
import styles from "./CopyNote.module.css";

interface CopyNoteProps {
  agent: AgentState;
  copies: CopiesModel;
}

export function CopyNote({ agent, copies }: CopyNoteProps): JSX.Element | null {
  const copy = copyAround(agent.cwd);
  const state = copy === null ? undefined : copies.states[copy];
  if (copy === null || state === undefined) return null;
  if (state === null) return <p className={styles.note}>Its copy is gone.</p>;
  const canBeRemoved =
    agent.status === "exited" && agent.parentAgentId === null && unsavedWork(state) === null;
  return (
    <div className={styles.note}>
      <p title={copy}>
        Its own copy{state.branch && `, branch ${state.branch}`}: {contents(state)}
      </p>
      {canBeRemoved && <RemoveCopy state={state} onRemove={() => copies.remove(copy)} />}
    </div>
  );
}

function contents(state: CopyState): string {
  const unsaved = unsavedWork(state);
  return unsaved ? `${unsaved} found nowhere else` : "no work of its own";
}

interface RemoveCopyProps {
  state: CopyState;
  onRemove: () => Promise<RemoveCopyResult>;
}

function RemoveCopy({ state, onRemove }: RemoveCopyProps): JSX.Element {
  const [isAsking, setIsAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const remove = async (): Promise<void> => {
    setIsAsking(false);
    const result = await onRemove().catch(() => null);
    if (!result?.ok) setProblem(result?.reason ?? "It couldn't be removed.");
  };
  if (!isAsking) {
    return (
      <>
        {problem && <p role="alert">{problem}</p>}
        <button onClick={() => setIsAsking(true)}>Remove copy</button>
      </>
    );
  }
  return (
    <>
      <p>
        {state.ignored.length > 0
          ? `This also deletes what git ignores there: ${state.ignored.join(", ")}`
          : "This deletes the copy's folder."}
      </p>
      <button onClick={() => void remove()}>Remove</button>
      <button className="quiet" onClick={() => setIsAsking(false)}>
        Keep
      </button>
    </>
  );
}
