import type { WorkBranch } from "../../../../../core/branch.ts";
import { canOpenPull, type GitHubReading } from "../../../../../core/pull-request.ts";
import type { BranchModel } from "../../../hooks/use-branch.ts";
import { FailureNote } from "./FailureNote.tsx";
import { PullForm } from "./PullForm.tsx";
import { PullStatus } from "./PullStatus.tsx";
import styles from "./BranchView.module.css";

interface PullPanelProps {
  branch: WorkBranch;
  model: BranchModel;
  /** What the task is called. */
  task: string;
  draftKey: string;
}

export function PullPanel(props: PullPanelProps): JSX.Element {
  return (
    <section>
      <h3>Pull request</h3>
      <FailureNote failure={props.model.failure} of={["push", "open", "merge"]} />
      <PullContent {...props} />
    </section>
  );
}

function PullContent({ branch, model, task, draftKey }: PullPanelProps): JSX.Element {
  const { gitHub } = model;
  if (!branch.hasRemote) {
    return <p>This project has no remote called origin, so there is nowhere to push it.</p>;
  }
  if (gitHub === null) return <p>Asking GitHub…</p>;
  if (!gitHub.ok) return <GitHubProblem reading={gitHub} />;
  const { repository, pull } = gitHub;
  const canOpen =
    branch.name !== null &&
    branch.name !== repository.defaultBranch &&
    branch.commits.length > 0 &&
    canOpenPull(pull, branch.headSha);
  return (
    <>
      {pull && <PullStatus pull={pull} branch={branch} repository={repository} model={model} />}
      {canOpen && (
        <PullForm
          branch={branch}
          model={model}
          task={task}
          base={repository.defaultBranch}
          draftKey={draftKey}
        />
      )}
      {!pull && !canOpen && <p>{whyNot(branch, repository.defaultBranch)}</p>}
    </>
  );
}

function whyNot({ name }: WorkBranch, defaultBranch: string): string {
  if (name === null) return "It is on no branch, and a pull request needs one.";
  if (name === defaultBranch) {
    return `This work is on ${name} itself. A pull request needs a branch of its own, which every task with its own copy has.`;
  }
  return "Once it has a commit, you can open one here.";
}

function GitHubProblem({ reading }: { reading: GitHubReading & { ok: false } }): JSX.Element {
  switch (reading.problem) {
    case "not-installed":
      return (
        <p>
          Pull requests go through GitHub&apos;s own command line tool. Install it from
          cli.github.com, then run <code>gh auth login</code> in a terminal.
        </p>
      );
    case "signed-out":
      return (
        <p>
          GitHub&apos;s command line tool isn&apos;t signed in. Run <code>gh auth login</code> in a
          terminal.
        </p>
      );
    case "other":
      return (
        <div className={styles.failure}>
          <p>GitHub couldn&apos;t be read.</p>
          <pre>{reading.message}</pre>
        </div>
      );
  }
}
