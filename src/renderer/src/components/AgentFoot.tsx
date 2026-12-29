import type { ReactNode } from "react";
import { canInterrupt } from "../../../core/selectors.ts";
import styles from "./AgentFoot.module.css";
import { MessageForm } from "./MessageForm.tsx";
import type { Talk } from "./talk.ts";

interface AgentFootProps {
  talk: Talk;
  /** More buttons. */
  children: ReactNode;
}

/** A message to an agent, and what else you can do with it. */
export function AgentFoot({
  talk: { agent, asks, messages, onSaveToRoster },
  children,
}: AgentFootProps): JSX.Element {
  const { id } = agent;
  const canBeTold = agent.status !== "exited" && agent.parentAgentId === null;
  return (
    <footer className={styles.foot}>
      {canBeTold && asks.length === 0 && <MessageForm key={id} agent={agent} messages={messages} />}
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
        {children}
      </div>
    </footer>
  );
}
