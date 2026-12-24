// One project in the town: its agents as status dots plus the "am I done?" tally, or
// when it was last used. Click the card to enter, a dot to select that agent.

import type { KeyboardEvent } from "react";
import { timeAgo } from "../../../core/text/duration.ts";
import { isUntouched, type TownBuilding } from "../../../core/town.ts";
import { cx } from "../cx.ts";
import { StatusDot } from "./StatusDot.tsx";
import styles from "./BuildingCard.module.css";

interface BuildingCardProps {
  building: TownBuilding;
  now: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onEnter: (project: string) => void;
  onHide: (project: string) => void;
}

export function BuildingCard({
  building,
  now,
  selectedId,
  onSelect,
  onEnter,
  onHide,
}: BuildingCardProps): JSX.Element {
  const { project, label, agents, needsAttention, busy, idle, lastUsed } = building;
  const enter = (): void => onEnter(project);

  return (
    <div
      className={cx(
        styles.card,
        needsAttention > 0 && styles.attention,
        isUntouched(building, now) && styles.untouched,
      )}
      role="button"
      tabIndex={0}
      title={project}
      onClick={enter}
      onKeyDown={(e: KeyboardEvent) => {
        // A key pressed on the hide button inside bubbles up here too.
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") enter();
      }}
    >
      <div className={styles.head}>
        <span className={styles.label}>{label}</span>
        {agents.length === 0 && (
          <button
            className={styles.hide}
            aria-label={`hide ${label}`}
            title="hide from the town"
            onClick={(e) => {
              e.stopPropagation();
              onHide(project);
            }}
          >
            ✕
          </button>
        )}
      </div>

      <div className={styles.dots}>
        {agents.map((a) => (
          <StatusDot
            key={a.id}
            status={a.status}
            title={`${a.name} — ${a.status}`}
            selected={a.id === selectedId}
            onSelect={() => onSelect(a.id)}
          />
        ))}
      </div>

      <div className={styles.tally}>
        {needsAttention > 0 && (
          <span className="status-blocked">
            {needsAttention} {needsAttention === 1 ? "needs" : "need"} you
          </span>
        )}
        {busy > 0 && <span className="status-working">{busy} working</span>}
        {idle > 0 && <span className="status-idle">{idle} idle</span>}
        {agents.length === 0 && (
          <span className={styles.quiet}>
            {lastUsed === null ? "no sessions yet" : `used ${timeAgo(now - lastUsed)}`}
          </span>
        )}
      </div>
    </div>
  );
}
