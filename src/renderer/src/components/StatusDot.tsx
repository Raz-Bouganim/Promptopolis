// A small round dot in an agent's status colour. Colour comes from the shared
// global `.status-<status>` utility, so it matches the map and the agent list.

import type { AgentStatus } from "../../../core/world.ts";
import { cx } from "../cx.ts";
import styles from "./StatusDot.module.css";

interface StatusDotProps {
  status: AgentStatus;
  /** For a session Promptopolis only watches. */
  hollow?: boolean;
}

export function StatusDot({ status, hollow }: StatusDotProps): JSX.Element {
  return <span className={cx(styles.dot, `status-${status}`, hollow && styles.hollow)} />;
}
