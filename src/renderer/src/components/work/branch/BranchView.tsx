// A task's work on its way to being merged. Verified live.

import { copyAround } from "../../../../../core/copies.ts";
import { taskTitle } from "../../../../../core/tasks.ts";
import { useBranch } from "../../../hooks/use-branch.ts";
import { CopyNote } from "../../CopyNote.tsx";
import type { WorkViewProps } from "../work-view.ts";
import { CommitForm } from "./CommitForm.tsx";
import { CommitList } from "./CommitList.tsx";
import { PullPanel } from "./PullPanel.tsx";
import styles from "./BranchView.module.css";

export function BranchView({ agent, copies }: WorkViewProps): JSX.Element {
  const model = useBranch(agent.cwd);
  const { branch } = model;
  const copy = copyAround(agent.cwd);
  const isGone = copy !== null && copies.states[copy] === null;
  return (
    <div className={styles.branch}>
      <section>
        <h3>Where its work is</h3>
        {copy === null && (
          <p>
            In the project&apos;s own folder{branch?.name && `, branch ${branch.name}`}: {agent.cwd}
          </p>
        )}
        <CopyNote agent={agent} copies={copies} />
        {branch === undefined && <p>Reading its branch…</p>}
        {branch === null && !isGone && (
          <p>Git can&apos;t read this folder, or it has no commit yet.</p>
        )}
      </section>
      {branch && (
        <>
          <CommitForm agent={agent} branch={branch} model={model} isShared={copy === null} />
          <CommitList branch={branch} />
          <PullPanel
            key={branch.name}
            draftKey={`pull ${agent.id} ${branch.name}`}
            branch={branch}
            model={model}
            task={taskTitle(agent)}
          />
        </>
      )}
    </div>
  );
}
