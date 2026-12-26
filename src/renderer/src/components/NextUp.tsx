import type { Need } from "../../../core/needs.ts";
import { needHeadline } from "../../../core/text/need-text.ts";
import type { AgentState } from "../../../core/world.ts";
import styles from "./NextUp.module.css";

interface NextUpProps {
  agent: AgentState;
  kind: Need["kind"];
  /** The project's name on the map. */
  home: string;
  /** How many wait besides this one. */
  others: number;
  onGo: () => void;
}

/** The next thing that needs you, one press away. */
export function NextUp({ agent, kind, home, others, onGo }: NextUpProps): JSX.Element {
  return (
    <button className={styles.next} aria-keyshortcuts="N Meta+J Control+J" onClick={onGo}>
      <kbd aria-hidden>N</kbd>
      <span>
        Next: {needHeadline(agent, kind)}{" "}
        <small>
          {home}
          {others > 0 && `, ${others} more`}
        </small>
      </span>
    </button>
  );
}
