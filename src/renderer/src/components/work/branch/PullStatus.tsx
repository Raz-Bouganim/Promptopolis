import type { ReactNode } from "react";
import type { WorkBranch } from "../../../../../core/branch.ts";
import {
  MERGE_STATES,
  checksSummary,
  type CheckOutcome,
  type GitHubRepository,
  type PullRequest,
} from "../../../../../core/pull-request.ts";
import type { BranchModel } from "../../../hooks/use-branch.ts";
import { MergeForm } from "./MergeForm.tsx";
import styles from "./BranchView.module.css";

const MARKS: Readonly<Record<CheckOutcome, string>> = {
  passed: "✓",
  failed: "✕",
  running: "◌",
  skipped: "–",
};

const STATES = {
  open: "is open",
  merged: "is merged",
  closed: "was closed without merging",
} as const;

interface PullStatusProps {
  pull: PullRequest;
  branch: WorkBranch;
  repository: GitHubRepository;
  model: BranchModel;
}

export function PullStatus({ pull, branch, repository, model }: PullStatusProps): JSX.Element {
  const isOpen = pull.state === "open";
  const { canMerge, meaning } = MERGE_STATES[pull.mergeState];
  return (
    <div className={styles.pull}>
      <p>
        <PageButton url={pull.url}>
          #{pull.number} {pull.title}
        </PageButton>{" "}
        {STATES[pull.state]}
        {pull.state === "merged" && ` into ${pull.base}`}.
      </p>
      {isOpen && branch.unpushed > 0 && (
        <button
          className="primary"
          disabled={model.running !== null}
          onClick={() => void model.push()}
        >
          {model.running === "push"
            ? "Pushing…"
            : `Push ${branch.unpushed} new ${branch.unpushed === 1 ? "commit" : "commits"}`}
        </button>
      )}
      {isOpen && (
        <>
          <p aria-live="polite">{checksSummary(pull.checks)}</p>
          <ul className={styles.checks}>
            {pull.checks.map(({ name, outcome, url }, i) => (
              // Two workflows can have a check of the same name.
              <li key={`${i} ${name}`} className={styles[outcome]}>
                <span title={outcome}>{MARKS[outcome]}</span>
                {url ? <PageButton url={url}>{name}</PageButton> : name}
              </li>
            ))}
          </ul>
          <p>{meaning}</p>
          {canMerge && (
            // A confirmation is only for the commit it was asked about.
            <MergeForm
              key={pull.headSha}
              pull={pull}
              branch={branch}
              methods={repository.mergeMethods}
              model={model}
            />
          )}
        </>
      )}
    </div>
  );
}

function PageButton({ url, children }: { url: string; children: ReactNode }): JSX.Element {
  return (
    <button
      className={styles.page}
      title={`Open in your browser: ${url}`}
      onClick={() => window.promptopolis.branch.showPage(url)}
    >
      {children}
    </button>
  );
}
