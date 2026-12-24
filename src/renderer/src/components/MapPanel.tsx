// The map panel: the sea with every project's island, and below it what fits where you are.
// Verified live via the stub.

import { isEmpty } from "../../../core/town.ts";
import { cx } from "../cx.ts";
import { useNow } from "../hooks/use-now.ts";
import type { TownModel } from "../hooks/use-town.ts";
import { AddProject } from "./AddProject.tsx";
import { OutsideSessions } from "./OutsideSessions.tsx";
import { ProjectLinks } from "./ProjectLinks.tsx";
import { WorldMap } from "./WorldMap.tsx";
import styles from "./MapPanel.module.css";

/** "Last used" labels have minute resolution at best. */
const TICK_MS = 60_000;

interface MapPanelProps {
  town: TownModel;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onEnter: (project: string) => void;
}

export function MapPanel({ town, selectedId, onSelect, onEnter }: MapPanelProps): JSX.Element {
  const { open, buildings } = town;
  const now = useNow(TICK_MS);
  return (
    <div className={cx("panel", styles.panel)}>
      <div className={styles.header}>
        <h2 title={open?.project}>{open ? open.label : "Whole sea"}</h2>
        {open && (
          <div className={styles.actions}>
            {isEmpty(open) && (
              <button title="take this island off the map" onClick={() => town.hide(open.project)}>
                hide
              </button>
            )}
            <button onClick={town.leave}>← whole sea</button>
          </div>
        )}
      </div>

      {town.problem && <p className={styles.problem}>{town.problem}</p>}
      {!town.isOutsideKnown && (
        <p className={styles.problem}>
          Claude Code sessions outside Promptopolis can&apos;t be shown right now.
        </p>
      )}
      {buildings.length === 0 && (
        <p className={styles.empty}>
          {town.isLoading ? "Looking for your projects…" : "No islands yet. Add a project below."}
        </p>
      )}

      <WorldMap
        buildings={buildings}
        open={open?.project ?? null}
        selectedId={selectedId}
        onSelect={onSelect}
        onEnter={onEnter}
        onLeave={town.leave}
      />

      {open ? (
        <OutsideSessions sessions={open.outside} />
      ) : (
        <>
          <ProjectLinks
            links={town.links}
            labelOf={(project) => buildings.find((b) => b.project === project)?.label ?? project}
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
      )}
    </div>
  );
}
