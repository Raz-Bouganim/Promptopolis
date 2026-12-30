import type { WorkBranch } from "../../../../../core/branch.ts";
import styles from "./BranchView.module.css";

/** The commits only this branch has. */
export function CommitList({ branch }: { branch: WorkBranch }): JSX.Element {
  const { commits, unpushed, hasRemote } = branch;
  return (
    <section>
      <h3>Commits</h3>
      {commits.length === 0 && <p>It has no commits of its own.</p>}
      <ol className={styles.commits}>
        {commits.map(({ sha, subject }) => (
          <li key={sha}>
            <code>{sha.slice(0, 7)}</code> {subject}
          </li>
        ))}
      </ol>
      {hasRemote && commits.length > 0 && (
        <p>{unpushed === 0 ? "All of them are pushed." : `${unpushed} not pushed yet.`}</p>
      )}
    </section>
  );
}
