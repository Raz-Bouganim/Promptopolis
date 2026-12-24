// A small round dot in an agent's status colour. Colour comes from the shared
// global `.status-<status>` utility, so it matches the map and the agent list.

import type { MouseEvent } from "react";
import type { AgentStatus } from "../../../core/world.ts";
import { cx } from "../cx.ts";
import styles from "./StatusDot.module.css";

interface StatusDotProps {
  status: AgentStatus;
  title?: string;
  /** For a session Promptopolis only watches. */
  hollow?: boolean;
  selected?: boolean;
  onSelect?: () => void;
}

export function StatusDot({
  status,
  title,
  hollow,
  selected,
  onSelect,
}: StatusDotProps): JSX.Element {
  return (
    <span
      className={cx(
        styles.dot,
        `status-${status}`,
        hollow && styles.hollow,
        selected && styles.selected,
        onSelect && styles.clickable,
      )}
      title={title}
      onClick={
        onSelect
          ? (e: MouseEvent) => {
              e.stopPropagation();
              onSelect();
            }
          : undefined
      }
    />
  );
}
