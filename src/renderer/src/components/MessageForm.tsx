import type { KeyboardEvent } from "react";
import type { AgentState } from "../../../core/world.ts";
import type { Messages } from "../hooks/use-messages.ts";
import styles from "./MessageForm.module.css";

interface MessageFormProps {
  agent: AgentState;
  messages: Messages;
}

export function MessageForm({ agent, messages }: MessageFormProps): JSX.Element {
  const { id, name } = agent;
  const problem = messages.problemFor(id);
  const draft = messages.draftFor(id);
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        void messages.send(id);
      }}
    >
      <textarea
        rows={2}
        aria-label={`Message to ${name}`}
        placeholder={`Tell ${name} what to do next`}
        value={draft}
        onChange={(e) => messages.setDraft(id, e.target.value)}
        onKeyDown={submitOnEnter}
      />
      <button type="submit" className="primary" disabled={messages.isSending || !draft.trim()}>
        Send
      </button>
      {problem && <p role="alert">{problem}</p>}
    </form>
  );
}

/** Shift+Enter starts a new line, and so does Enter while an input method is composing. */
export function submitOnEnter(e: KeyboardEvent<HTMLTextAreaElement>): void {
  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
  e.preventDefault();
  e.currentTarget.form?.requestSubmit();
}
