// Not unit-tested — React render; verified live.

import type { TownPlace } from "../../../core/town.ts";
import { timeAgo } from "../../../core/text/duration.ts";
import { useNow } from "../hooks/use-now.ts";
import styles from "./AddProject.module.css";

/** "Last used" labels have minute resolution at best. */
const TICK_MS = 60_000;

interface AddProjectProps {
  /** Known projects without an island. */
  projects: readonly TownPlace[];
  onAdd: (project: string) => void;
  onChooseFolder: () => void;
}

export function AddProject({ projects, onAdd, onChooseFolder }: AddProjectProps): JSX.Element {
  const now = useNow(TICK_MS);
  return (
    <section className={styles.add}>
      <h3>Add a project</h3>
      <button className="primary" onClick={onChooseFolder}>
        Choose a folder…
      </button>
      {projects.map(({ project, label, lastUsed }) => (
        <button
          key={project}
          className={styles.project}
          title={project}
          onClick={() => onAdd(project)}
        >
          <span className={styles.label}>{label}</span>
          {lastUsed !== null && <span className={styles.used}>{timeAgo(now - lastUsed)}</span>}
        </button>
      ))}
    </section>
  );
}
