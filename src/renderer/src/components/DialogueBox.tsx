// The agent you are talking to: what it says, what it asks, and a way to answer.

import type { ReactNode, RefObject } from "react";
import type { AgentState } from "../../../core/world.ts";
import { canInterrupt } from "../../../core/selectors.ts";
import { trustNote, type Trust } from "../../../core/trust.ts";
import { agentActivity } from "../../../core/text/agent-activity.ts";
import { PLACE_NAMES } from "../../../core/text/place-names.ts";
import type { PermissionAskEnvelope } from "../../../shared/ipc.ts";
import type { Asks } from "../hooks/use-asks.ts";
import type { Messages } from "../hooks/use-messages.ts";
import { AgentFace } from "./AgentFace.tsx";
import { AskForm } from "./AskForm.tsx";
import styles from "./DialogueBox.module.css";
import { HpBar } from "./HpBar.tsx";
import { Markdown } from "./Markdown.tsx";
import { MessageForm } from "./MessageForm.tsx";

interface DialogueBoxProps {
  boxRef: RefObject<HTMLDivElement>;
  agent: AgentState;
  /** The project's name on the map. */
  home: string;
  /** What this agent is stopped on, oldest first. */
  asks: readonly PermissionAskEnvelope[];
  messages: Messages;
  /** What the user chose for its project. */
  trust: Trust;
  /** About the copy it works in. */
  copyNote: ReactNode;
  onAnswer: Asks["answer"];
  onDetails: () => void;
  /** Left out when it is in the roster already. */
  onSaveToRoster?: (() => void) | undefined;
  onClose: () => void;
}

export function DialogueBox({
  boxRef,
  agent,
  home,
  asks,
  messages,
  trust,
  copyNote,
  onAnswer,
  onDetails,
  onSaveToRoster,
  onClose,
}: DialogueBoxProps): JSX.Element {
  const { id, name, agentClass, status, location, thought, parentAgentId } = agent;
  const ask = asks[0];
  const lastTurn = agent.transcript.at(-1);
  const canBeTold = status !== "exited" && parentAgentId === null;
  const place = status === "exited" ? home : `${PLACE_NAMES[location]}, ${home}`;
  const permissions = status === "exited" ? null : trustNote(agent.permissionMode, trust);
  return (
    <section className={styles.box} ref={boxRef} tabIndex={-1} aria-label={`Talking to ${name}`}>
      <header className={styles.head}>
        <AgentFace agent={agent} />
        <div className={styles.who}>
          <h2>
            {name} <small>{agentClass}</small>
          </h2>
          <p>
            {place}
            {permissions && ` · ${permissions}`}
          </p>
        </div>
        <div className={styles.hp}>
          <HpBar agent={agent} />
        </div>
        <button className="quiet" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </header>

      {ask ? (
        <>
          {asks.length > 1 && <p className={styles.more}>{asks.length - 1} more after this</p>}
          <AskForm key={ask.id} ask={ask.ask} onAnswer={(reply) => onAnswer(ask.id, reply)} />
        </>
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

      {copyNote}
      <footer className={styles.foot}>
        {canBeTold && !ask && <MessageForm key={id} agent={agent} messages={messages} />}
        <div className={styles.actions}>
          {canBeTold && agent.turnError !== null && (
            <button
              className="primary"
              title="Asks it to go on where it stopped"
              disabled={messages.isSending}
              onClick={() => void messages.continueWork(id)}
            >
              Continue
            </button>
          )}
          {canInterrupt(agent) && (
            <button
              title="Stops what it is doing. It stays here for your next message."
              onClick={() => window.promptopolis.interruptAgent(id)}
            >
              Interrupt
            </button>
          )}
          {onSaveToRoster && <button onClick={onSaveToRoster}>Add to roster</button>}
          <button onClick={onDetails}>Conversation</button>
        </div>
      </footer>
    </section>
  );
}
