import { useState } from "react";
import { answerText, questionsIn, type Question } from "../../../core/questions.ts";
import type { PermissionAskEnvelope } from "../../../shared/ipc.ts";
import type { AskReply } from "../../../shared/permissions.ts";
import { Dialog } from "./Dialog.tsx";
import styles from "./QuestionDialog.module.css";

interface QuestionDialogProps {
  ask: PermissionAskEnvelope;
  /** How many more asks are queued behind this one. */
  waiting: number;
  onAnswer: (reply: AskReply) => void;
}

interface Draft {
  readonly picked: readonly string[];
  readonly other: string;
}

const EMPTY: Draft = { picked: [], other: "" };

/** An agent's questions, answered in one go. */
export function QuestionDialog({ ask, waiting, onAnswer }: QuestionDialogProps): JSX.Element {
  const [drafts, setDrafts] = useState<Readonly<Record<string, Draft>>>({});
  const questions = questionsIn(ask.ask.input);

  const answers = Object.fromEntries(
    questions.map((q) => {
      const { picked, other } = drafts[q.text] ?? EMPTY;
      return [q.text, answerText(q, picked, other)];
    }),
  );
  const isComplete = Object.values(answers).every((a) => a !== "");

  return (
    <Dialog waiting={waiting}>
      <h2>
        {ask.ask.agentName} has {questions.length === 1 ? "a question" : "some questions"}
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isComplete) onAnswer({ decision: "allow_once", answers });
        }}
      >
        {questions.map((q) => (
          <QuestionField
            key={q.text}
            question={q}
            draft={drafts[q.text] ?? EMPTY}
            onChange={(draft) => setDrafts((d) => ({ ...d, [q.text]: draft }))}
          />
        ))}
        <div className={styles.actions}>
          <button type="submit" disabled={!isComplete}>
            Answer
          </button>
          <button type="button" onClick={() => onAnswer({ decision: "refuse" })}>
            Skip
          </button>
        </div>
      </form>
    </Dialog>
  );
}

interface QuestionFieldProps {
  question: Question;
  draft: Draft;
  onChange: (draft: Draft) => void;
}

function QuestionField({ question, draft, onChange }: QuestionFieldProps): JSX.Element {
  const { text, header, options, multiSelect } = question;

  const pick = (label: string, isPicked: boolean): void => {
    // Typed text would win over a single choice, so choosing clears it.
    if (!multiSelect) onChange({ picked: [label], other: "" });
    else {
      const rest = draft.picked.filter((p) => p !== label);
      onChange({ ...draft, picked: isPicked ? [...rest, label] : rest });
    }
  };

  return (
    <fieldset className={styles.question}>
      <legend>
        {header && <span className={styles.header}>{header}</span>}
        {text}
      </legend>
      {options.map((o) => (
        <label className={styles.option} key={o.label}>
          <input
            type={multiSelect ? "checkbox" : "radio"}
            name={text}
            checked={draft.picked.includes(o.label)}
            onChange={(e) => pick(o.label, e.target.checked)}
          />
          <span>
            <strong>{o.label}</strong>
            {o.description && <span className={styles.description}>{o.description}</span>}
          </span>
        </label>
      ))}
      <input
        className={styles.other}
        aria-label={`Your own answer to: ${text}`}
        placeholder={multiSelect ? "Add your own answer" : "Or type your own answer"}
        value={draft.other}
        onChange={(e) =>
          onChange({ picked: multiSelect ? draft.picked : [], other: e.target.value })
        }
      />
    </fieldset>
  );
}
