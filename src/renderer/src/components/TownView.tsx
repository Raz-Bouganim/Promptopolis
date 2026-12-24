// The town zoom (VISION "Zoom levels" → Town): one card per project. Plain DOM,
// dashboard tier like the focus panel. Verified live via the stub.

import type { TownModel } from "../hooks/use-town.ts";
import { useNow } from "../hooks/use-now.ts";
import { AddProject } from "./AddProject.tsx";
import { BuildingCard } from "./BuildingCard.tsx";
import { ProjectLinks } from "./ProjectLinks.tsx";
import styles from "./TownView.module.css";

/** "Last used" labels have minute resolution at best. */
const TICK_MS = 60_000;

interface TownViewProps {
  town: TownModel;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onEnter: (project: string) => void;
}

export function TownView({ town, selectedId, onSelect, onEnter }: TownViewProps): JSX.Element {
  const now = useNow(TICK_MS);
  return (
    <>
      {town.problem && <p className={styles.problem}>{town.problem}</p>}
      {!town.isOutsideKnown && (
        <p className={styles.problem}>
          Claude Code sessions outside Promptopolis can&apos;t be shown right now.
        </p>
      )}
      {town.buildings.length === 0 && (
        <p className={styles.empty}>
          {town.isLoading ? "Looking for your projects…" : "No buildings yet. Add a project below."}
        </p>
      )}
      <div className={styles.town}>
        {town.buildings.map((b) => (
          <BuildingCard
            key={b.project}
            building={b}
            now={now}
            selectedId={selectedId}
            onSelect={onSelect}
            onEnter={onEnter}
            onHide={town.hide}
          />
        ))}
      </div>
      <ProjectLinks
        links={town.links}
        labelOf={(project) => town.buildings.find((b) => b.project === project)?.label ?? project}
        onJoin={town.join}
        onSeparate={town.separate}
      />
      <AddProject
        projects={town.elsewhere}
        now={now}
        onAdd={town.add}
        onChooseFolder={town.chooseFolder}
      />
    </>
  );
}
