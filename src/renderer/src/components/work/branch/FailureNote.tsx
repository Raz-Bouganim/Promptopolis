import type { BranchAction, BranchFailure } from "../../../../../shared/branch-ipc.ts";
import styles from "./BranchView.module.css";

const FAILED: Readonly<Record<BranchAction, string>> = {
  commit: "It wasn't committed.",
  push: "It wasn't pushed.",
  open: "The pull request wasn't opened.",
  merge: "It wasn't merged.",
};

interface FailureNoteProps {
  failure: BranchFailure | null;
  /** The actions this part of the view is about. */
  of: readonly BranchAction[];
}

export function FailureNote({ failure, of }: FailureNoteProps): JSX.Element | null {
  if (failure === null || !of.includes(failure.action)) return null;
  return (
    <div className={styles.failure} role="alert">
      <p>{FAILED[failure.action]}</p>
      <pre>{failure.reason}</pre>
    </div>
  );
}
