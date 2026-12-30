import type { AgentState } from "../../../core/world.ts";
import type { Messages } from "../hooks/use-messages.ts";
import { useSessionChoices } from "../hooks/use-session-choices.ts";
import styles from "./MessageForm.module.css";
import { MessageField } from "./message/MessageField.tsx";
import { ModelSelect } from "./message/ModelSelect.tsx";

interface MessageFormProps {
  agent: AgentState;
  messages: Messages;
}

export function MessageForm({ agent, messages }: MessageFormProps): JSX.Element {
  const { id, name, cwd, model, isSuspended } = agent;
  const problem = messages.problemFor(id);
  const draft = messages.draftFor(id);
  const choices = useSessionChoices(cwd, { agentId: isSuspended ? undefined : id });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void messages.send(id);
      }}
    >
      <MessageField
        label={`Message to ${name}`}
        placeholder={`Tell ${name} what to do next`}
        rows={2}
        draft={draft}
        onChange={(change) => messages.changeDraft(id, change)}
        files={{ folder: cwd, onlyCommitted: false }}
        choices={choices}
      >
        <ModelSelect
          choices={choices}
          chosen={draft.model}
          current={model}
          usual="Model"
          onChoose={(chosen) => messages.changeDraft(id, (d) => ({ ...d, model: chosen }))}
        />
        <button
          type="submit"
          className={`primary ${styles.send}`}
          disabled={messages.isSending || (!draft.text.trim() && draft.images.length === 0)}
        >
          Send
        </button>
      </MessageField>
      {problem && (
        <p role="alert" className={styles.problem}>
          {problem}
        </p>
      )}
    </form>
  );
}
