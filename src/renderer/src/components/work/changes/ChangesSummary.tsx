import type { Changes } from "../../../../../core/changes.ts";
import type { EditorModel } from "../../../hooks/use-editor.ts";
import styles from "./ChangesSummary.module.css";
import { Counts } from "./Counts.tsx";

interface ChangesSummaryProps {
  changes: Changes;
  editor: EditorModel;
  canComment: boolean;
}

/** How much changed, since when, and which editor opens the files. */
export function ChangesSummary({ changes, editor, canComment }: ChangesSummaryProps): JSX.Element {
  const { files, isWholeTask } = changes;
  const sum = (side: "added" | "removed"): number =>
    files.reduce((total, file) => total + (file[side] ?? 0), 0);
  return (
    <header className={styles.summary}>
      <div>
        <h3>
          {files.length === 0
            ? "No changes"
            : `${files.length} changed file${files.length === 1 ? "" : "s"}`}{" "}
          {files.length > 0 && <Counts added={sum("added")} removed={sum("removed")} />}
        </h3>
        <p>
          {isWholeTask
            ? "Everything in its own copy that the project doesn't have yet."
            : "What isn't committed in the project's folder, whoever changed it."}
          {canComment &&
            files.length > 0 &&
            " Click a line number to comment, or use the arrow keys and Enter."}
        </p>
      </div>
      <button onClick={() => void editor.choose()} title="Choose the app your files open in">
        Editor: {editor.name ?? "not chosen"}
      </button>
      {editor.problem && <p role="alert">{editor.problem}</p>}
    </header>
  );
}
