// How much each project's agents may do without asking. Verified live.

import type { TownPlace } from "../../../core/town.ts";
import type { Trust, TrustChoices } from "../../../core/trust.ts";
import styles from "./TrustPanel.module.css";
import { TrustSelect } from "./TrustSelect.tsx";

interface TrustPanelProps {
  /** Projects with an island. */
  projects: readonly TownPlace[];
  trust: TrustChoices;
  onChoose: (project: string, trust: Trust) => void;
  /** Projects whose Claude settings load and commands run because the user said so here. */
  trusted: readonly string[];
  onDistrust: (project: string) => void;
}

export function TrustPanel({
  projects,
  trust,
  onChoose,
  trusted,
  onDistrust,
}: TrustPanelProps): JSX.Element {
  return (
    <>
      <p className={styles.note}>
        <strong>Ask me first</strong>: you approve what your Claude Code settings don&apos;t already
        allow. Use it for client work.
      </p>
      <p className={styles.note}>
        <strong>Auto mode</strong>: a second Claude model checks each action, so you are asked less.
        It can miss something. The file tools stay inside the project.
      </p>
      <p className={styles.note}>
        Pushing, opening or merging a pull request, publishing and deploying ask you in both. A
        command hidden in a script can slip through. A change here also reaches agents that are
        already working. Promptopolis can&apos;t tell which projects belong to a client, so each one
        asks until you set it.
      </p>
      <ul className={styles.projects}>
        {projects.map(({ project, label }) => (
          <li key={project}>
            <span title={project}>{label}</span>
            <TrustSelect
              value={trust[project]}
              name={`Permissions in ${label}`}
              onChoose={(chosen) => onChoose(project, chosen)}
            />
            {trusted.includes(project) && (
              <button
                title="Agents that start or continue from now on leave its Claude settings out, and you can't run its commands from the Run view."
                onClick={() => onDistrust(project)}
              >
                Stop trusting this project
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
