import { useState } from "react";
import type { WorkBranch } from "../../../../../core/branch.ts";
import {
  checksSummary,
  type MergeMethod,
  type PullRequest,
} from "../../../../../core/pull-request.ts";
import type { BranchModel } from "../../../hooks/use-branch.ts";
import styles from "./BranchView.module.css";

const METHODS: Readonly<Record<MergeMethod, string>> = {
  squash: "as one commit (squash)",
  merge: "with a merge commit",
  rebase: "commit by commit (rebase)",
};

interface MergeFormProps {
  pull: PullRequest;
  branch: WorkBranch;
  /** The usual one first. */
  methods: readonly MergeMethod[];
  model: BranchModel;
}

/** Merging can't be undone here, so it takes a second click. */
export function MergeForm({ pull, branch, methods, model }: MergeFormProps): JSX.Element | null {
  const [isAsking, setIsAsking] = useState(false);
  const [chosen, setChosen] = useState<MergeMethod | null>(null);
  const method = chosen ?? methods[0];
  if (method === undefined) return null;
  if (!isAsking) {
    return (
      <button
        className="primary"
        disabled={model.running !== null}
        onClick={() => setIsAsking(true)}
      >
        {model.running === "merge" ? "Merging…" : `Merge into ${pull.base}`}
      </button>
    );
  }
  const isMissingWork = branch.unpushed > 0 || branch.files.length > 0;
  return (
    <div className={styles.confirm}>
      <p>
        Merge #{pull.number} into {pull.base}? {checksSummary(pull.checks)}.
      </p>
      {isMissingWork && <p>Some of the work here isn&apos;t in it: not committed or not pushed.</p>}
      {methods.length > 1 && (
        <label>
          How
          <select value={method} onChange={(e) => setChosen(e.target.value as MergeMethod)}>
            {methods.map((option) => (
              <option key={option} value={option}>
                {METHODS[option]}
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        className="primary"
        onClick={() => {
          setIsAsking(false);
          void model.merge(pull, method);
        }}
      >
        Merge
      </button>
      <button className="quiet" onClick={() => setIsAsking(false)}>
        Not yet
      </button>
    </div>
  );
}
