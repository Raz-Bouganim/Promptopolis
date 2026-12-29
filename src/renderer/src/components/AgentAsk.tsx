import styles from "./AgentAsk.module.css";
import { AskForm } from "./AskForm.tsx";
import type { Talk } from "./talk.ts";

interface AgentAskProps {
  talk: Talk;
}

/** The first thing an agent waits for you to answer. */
export function AgentAsk({ talk: { asks, onAnswer } }: AgentAskProps): JSX.Element | null {
  const ask = asks[0];
  if (!ask) return null;
  return (
    <>
      {asks.length > 1 && <p className={styles.more}>{asks.length - 1} more after this</p>}
      <AskForm key={ask.id} ask={ask.ask} onAnswer={(reply) => onAnswer(ask.id, reply)} />
    </>
  );
}
