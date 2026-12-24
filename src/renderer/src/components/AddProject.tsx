// Not unit-tested — React render; verified live.

import { useState } from "react";
import type { TownPlace } from "../../../core/town.ts";
import { timeAgo } from "../../../core/text/duration.ts";
import styles from "./AddProject.module.css";

interface AddProjectProps {
  /** Known projects without a building. */
  projects: readonly TownPlace[];
  now: number;
  onAdd: (project: string) => void;
  onChooseFolder: () => void;
}

export function AddProject({ projects, now, onAdd, onChooseFolder }: AddProjectProps): JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className={styles.add}>
      <button aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? "close" : "+ add a project"}
      </button>
      {isOpen && (
        <div className={styles.choices}>
          <button onClick={onChooseFolder}>choose a folder…</button>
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
        </div>
      )}
    </div>
  );
}
