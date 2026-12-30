import { pullDraft, type WorkBranch } from "../../../../../core/branch.ts";
import type { BranchModel } from "../../../hooks/use-branch.ts";
import { useDraft } from "../../../hooks/use-draft.ts";
import styles from "./BranchView.module.css";

interface PullFormProps {
  branch: WorkBranch;
  model: BranchModel;
  task: string;
  /** The branch it goes into. */
  base: string;
  draftKey: string;
}

export function PullForm({ branch, model, task, base, draftKey }: PullFormProps): JSX.Element {
  const start = pullDraft(branch, task);
  const title = useDraft(`${draftKey} title`, start.title);
  const body = useDraft(`${draftKey} body`, start.body);
  const open = async (): Promise<void> => {
    if (!(await model.openPull({ title: title.text.trim(), body: body.text }, base))) return;
    title.clear();
    body.clear();
  };
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        void open();
      }}
    >
      <label>
        Title
        <input value={title.text} onChange={(e) => title.set(e.target.value)} />
      </label>
      <label>
        Description
        <textarea rows={5} value={body.text} onChange={(e) => body.set(e.target.value)} />
      </label>
      {branch.files.length > 0 && <p>What isn&apos;t committed stays out of it.</p>}
      <button
        type="submit"
        className="primary"
        title={`Pushes ${branch.name} and asks to merge it into ${base}.`}
        disabled={model.running !== null || !title.text.trim()}
      >
        {model.running === "open" ? "Opening…" : `Push and open into ${base}`}
      </button>
    </form>
  );
}
