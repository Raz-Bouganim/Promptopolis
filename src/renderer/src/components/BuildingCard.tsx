// One project in the town: its agents as status dots plus the "am I done?" tally, or
// when it was last used. Click the card to enter, a dot to select that agent.

import type { KeyboardEvent } from "react";
import { timeAgo } from "../../../core/text/duration.ts";
import { isEmpty, isUntouched, type TownBuilding } from "../../../core/town.ts";
import { toolTarget } from "../../../core/text/tool-labels.ts";
import { cx } from "../cx.ts";
import { outsideActivity } from "./OutsideSessions.tsx";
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
  const { project, label, agents, outside, needsAttention, busy, idle, lastUsed, lastCheck } =
    building;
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
        {isEmpty(building) && (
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
        {outside.map((s) => (
          <StatusDot
            key={s.id}
            status={s.status}
            title={`${s.name}, outside Promptopolis — ${outsideActivity(s)}`}
            hollow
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
        {outside.length > 0 && (
          <span className={styles.quiet} title="running outside Promptopolis">
            {outside.length} outside
          </span>
        )}
        {isEmpty(building) && (
          <span className={styles.quiet}>
            {lastUsed === null ? "no sessions yet" : `used ${timeAgo(now - lastUsed)}`}
          </span>
        )}
      </div>

      {lastCheck?.ok === false && (
        <div className={styles.failed} title={lastCheck.command}>
          <span className={styles.command}>
            {toolTarget("Bash", { command: lastCheck.command })}
          </span>
          <span>failed {timeAgo(now - Date.parse(lastCheck.at))}</span>
        </div>
      )}
    </div>
  );
}
