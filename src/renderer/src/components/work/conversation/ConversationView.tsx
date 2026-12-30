// Verified live, not unit-tested.

import { useEffect, useRef } from "react";
import type { AgentState } from "../../../../../core/world.ts";
import { cx } from "../../../cx.ts";
import { Markdown } from "../../Markdown.tsx";
import type { WorkViewProps } from "../work-view.ts";
import styles from "./ConversationView.module.css";

/** What you and the agent said to each other. */
export function ConversationView({ agent }: WorkViewProps): JSX.Element {
  const { transcript, transcriptDropped } = agent;
  const lastTurnRef = useRef<HTMLDivElement>(null);
  const lastSeq = transcript.at(-1)?.seq;
  // A long answer is read from its start.
  useEffect(() => {
    lastTurnRef.current?.scrollIntoView({ block: "start" });
  }, [lastSeq]);

  return (
    <div className={styles.conversation}>
      <SessionFacts agent={agent} />
      {transcriptDropped > 0 && (
        <p className={styles.muted}>
          {transcriptDropped} earlier turn{transcriptDropped === 1 ? "" : "s"}, in the log but not
          shown
        </p>
      )}
      {transcript.length === 0 && <p className={styles.muted}>No conversation yet.</p>}
      {transcript.map((t) => (
        <div
          className={cx(styles.turn, t.role === "user" && styles.yours)}
          key={t.seq}
          ref={t.seq === lastSeq ? lastTurnRef : null}
        >
          <div className={styles.role}>{t.role === "user" ? "you" : agent.name}</div>
          {t.role === "assistant" ? (
            <Markdown text={t.text} />
          ) : (
            <div className={styles.text}>{t.text}</div>
          )}
          {t.images && (
            <div className={styles.muted}>
              {t.images.length === 1 ? "Image" : "Images"}: {t.images.join(", ")}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function SessionFacts({ agent }: { agent: AgentState }): JSX.Element {
  const { promptCount, sessionId } = agent;
  return (
    <div className={styles.facts}>
      <span>
        {promptCount} turn{promptCount === 1 ? "" : "s"}
      </span>
      {sessionId && <span title={sessionId}>session {sessionId.slice(0, 8)}</span>}
    </div>
  );
}
