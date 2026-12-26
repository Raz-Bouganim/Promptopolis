// The killer moment: a permission ask from the agent itself, so a command worth reading
// gets read.

import { useState } from "react";
import { QUESTION_TOOL } from "../../../core/questions.ts";
import { askReason } from "../../../core/text/ask-reason.ts";
import { describeImpact, toolImpact } from "../../../core/text/tool-impact.ts";
import type { PermissionAsk } from "../../../shared/ipc.ts";
import type { AskReply } from "../../../shared/permissions.ts";
import styles from "./AskForm.module.css";
import { QuestionForm } from "./QuestionForm.tsx";

interface AskFormProps {
  ask: PermissionAsk;
  onAnswer: (reply: AskReply) => void;
}

/** What an agent is stopped on, with the ways to answer it. */
export function AskForm({ ask, onAnswer }: AskFormProps): JSX.Element {
  if (ask.tool === QUESTION_TOOL) return <QuestionForm input={ask.input} onAnswer={onAnswer} />;
  return <PermissionForm ask={ask} onAnswer={onAnswer} />;
}

function PermissionForm({ ask, onAnswer }: AskFormProps): JSX.Element {
  const [isInspecting, setIsInspecting] = useState(false);
  const { tool, title, reason, input, canRemember } = ask;
  const impact = toolImpact(tool, input);
  return (
    <div className={styles.ask}>
      <p>
        {ask.agentName} wants to {describeImpact(impact)}
        {impact.hiddenWrite && (
          <span className={styles.caution}>. It may also write through a redirect or eval</span>
        )}
        .
      </p>
      {title && <p className={styles.title}>{title}</p>}
      {reason && <p className={styles.title}>Why it asks: {askReason(reason)}</p>}
      {impact.target && <pre>{impact.target}</pre>}
      {isInspecting && <pre>{JSON.stringify(input, null, 2)}</pre>}
      <div className={styles.actions}>
        <button className="primary" onClick={() => onAnswer({ decision: "allow_once" })}>
          Allow once
        </button>
        {canRemember && (
          <button onClick={() => onAnswer({ decision: "allow_always" })}>Always allow</button>
        )}
        <button onClick={() => onAnswer({ decision: "refuse" })}>Refuse</button>
        <button
          className="quiet"
          aria-expanded={isInspecting}
          onClick={() => setIsInspecting(!isInspecting)}
        >
          {isInspecting ? "Hide raw input" : "Raw input"}
        </button>
      </div>
    </div>
  );
}
