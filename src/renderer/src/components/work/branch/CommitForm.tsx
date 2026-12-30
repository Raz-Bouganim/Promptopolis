import type { WorkBranch } from "../../../../../core/branch.ts";
import type { AgentState } from "../../../../../core/world.ts";
import type { BranchModel } from "../../../hooks/use-branch.ts";
import { useDraft } from "../../../hooks/use-draft.ts";
import { FailureNote } from "./FailureNote.tsx";
import styles from "./BranchView.module.css";

/** More would make the window slow. */
const FILES_SHOWN = 300;

interface CommitFormProps {
  agent: AgentState;
  branch: WorkBranch;
  model: BranchModel;
  /** Whether others work in the same folder. */
  isShared: boolean;
}

export function CommitForm({ agent, branch, model, isShared }: CommitFormProps): JSX.Element {
  const { files } = branch;
  const message = useDraft(`commit ${agent.id}`);
  // Kept with the message, or a look at another view would tick them all again.
  const unticked = useDraft(`left out ${agent.id}`, "[]");
  const leftOut = new Set(JSON.parse(unticked.text) as string[]);
  const chosen = files.filter(({ path }) => !leftOut.has(path)).map(({ path }) => path);
  const isWorking = agent.status === "working" || agent.status === "thinking";

  const toggle = (path: string): void => {
    if (!leftOut.delete(path)) leftOut.add(path);
    unticked.set(JSON.stringify([...leftOut]));
  };
  const commit = async (): Promise<void> => {
    if (await model.commit(message.text.trim(), chosen)) message.clear();
  };

  return (
    <section>
      <h3>Not committed</h3>
      <FailureNote failure={model.failure} of={["commit"]} />
      {files.length === 0 && <p>Every change is committed.</p>}
      {files.length > 0 && (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            void commit();
          }}
        >
          {isShared && <p>This is everything changed in the folder, by anyone.</p>}
          {isWorking && <p>{agent.name} is still working, so this can change.</p>}
          <ul className={styles.files}>
            {files.slice(0, FILES_SHOWN).map(({ path, change }) => (
              <li key={path}>
                <label>
                  <input
                    type="checkbox"
                    checked={!leftOut.has(path)}
                    onChange={() => toggle(path)}
                  />
                  <span className={styles[change]}>{change}</span>
                  <span className={styles.path}>{path}</span>
                </label>
              </li>
            ))}
          </ul>
          {files.length > FILES_SHOWN && (
            <p>And {files.length - FILES_SHOWN} more, which are committed too.</p>
          )}
          <textarea
            rows={2}
            aria-label="Commit message"
            placeholder="What does this change?"
            value={message.text}
            onChange={(e) => message.set(e.target.value)}
          />
          <button
            type="submit"
            className="primary"
            disabled={model.running !== null || !message.text.trim() || chosen.length === 0}
          >
            {model.running === "commit"
              ? "Committing…"
              : `Commit ${chosen.length} ${chosen.length === 1 ? "file" : "files"}`}
          </button>
        </form>
      )}
    </section>
  );
}
