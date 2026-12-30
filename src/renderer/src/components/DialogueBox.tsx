// The agent you are talking to: what it says, what it asks, and a way to answer.

import type { RefObject } from "react";
import { agentActivity } from "../../../core/text/agent-activity.ts";
import { AgentAsk } from "./AgentAsk.tsx";
import { AgentFoot } from "./AgentFoot.tsx";
import { AgentHead } from "./AgentHead.tsx";
import { CopyNote } from "./CopyNote.tsx";
import styles from "./DialogueBox.module.css";
import { Markdown } from "./Markdown.tsx";
import type { Talk } from "./talk.ts";

interface DialogueBoxProps {
  boxRef: RefObject<HTMLElement>;
  talk: Talk;
  onOpenWork: () => void;
  onClose: () => void;
}

export function DialogueBox({ boxRef, talk, onOpenWork, onClose }: DialogueBoxProps): JSX.Element {
  const { agent, asks, copies } = talk;
  const { id, name, status, thought } = agent;
  const lastTurn = agent.transcript.at(-1);
  return (
    <section className={styles.box} ref={boxRef} tabIndex={-1} aria-label={`Talking to ${name}`}>
      <AgentHead talk={talk} closeLabel="Close" onClose={onClose} />
      {asks.length > 0 ? (
        <AgentAsk talk={talk} />
      ) : (
        <div className={styles.speech} aria-live="polite">
          <p className={`status-${status}`}>{agentActivity(agent)}</p>
          {lastTurn?.role === "assistant" ? (
            <Markdown text={lastTurn.text} />
          ) : (
            thought && <p>{thought}</p>
          )}
        </div>
      )}
      <CopyNote key={id} agent={agent} copies={copies} />
      <AgentFoot talk={talk}>
        <button aria-keyshortcuts="1 Meta+1 Control+1" onClick={onOpenWork}>
          Open work screen
        </button>
      </AgentFoot>
    </section>
  );
}
