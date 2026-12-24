// The map panel: the town, or the rooms of the building you entered. WorldMap stays
// mounted across the toggle — Pixi init/destroy is fragile (PROGRESS gotchas).
// Verified live via the stub.

import type { WorldState } from "../../../core/world.ts";
import { cx } from "../cx.ts";
import type { TownModel } from "../hooks/use-town.ts";
import { OutsideSessions } from "./OutsideSessions.tsx";
import { TownView } from "./TownView.tsx";
import { WorldMap } from "./WorldMap.tsx";
import styles from "./MapPanel.module.css";

interface MapPanelProps {
  world: WorldState;
  town: TownModel;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onEnter: (project: string) => void;
}

export function MapPanel({
  world,
  town,
  selectedId,
  onSelect,
  onEnter,
}: MapPanelProps): JSX.Element {
  const { open } = town;
  return (
    <div className={cx("panel", styles.panel)}>
      <div className={styles.header}>
        <h2 title={open?.project}>{open ? `Town / ${open.label}` : "Town"}</h2>
        {open && (
          <button className={styles.back} onClick={town.leave}>
            ← town
          </button>
        )}
      </div>

      <div hidden={open !== null}>
        <TownView town={town} selectedId={selectedId} onSelect={onSelect} onEnter={onEnter} />
      </div>
      <div hidden={open === null}>
        <WorldMap
          world={world}
          selectedId={selectedId}
          onSelect={onSelect}
          focusedProject={open?.project ?? null}
        />
        <OutsideSessions sessions={open?.outside ?? []} />
      </div>
    </div>
  );
}
