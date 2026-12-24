// Not unit-tested — React render; verified live.

import type { CSSProperties } from "react";
import { contextLeft } from "../../../core/selectors.ts";
import type { AgentState } from "../../../core/world.ts";
import { cx } from "../cx.ts";
import styles from "./HpBar.module.css";

const tokens = (n: number): string => `${Math.round(n / 1000)}k`;

interface HpBarProps {
  agent: AgentState;
}

export function HpBar({ agent }: HpBarProps): JSX.Element {
  const left = contextLeft(agent);
  if (!left) {
    return (
      <div className={styles.hp}>
        <div className={styles.label}>HP · context remaining</div>
        <div className={cx(styles.track, styles.empty)} />
        <div className={styles.note}>
          {agent.parentAgentId === null ? "not yet measured" : "not measured for subagents"}
        </div>
      </div>
    );
  }

  const percent = Math.round(left.fraction * 100);
  return (
    <div
      className={cx(styles.hp, left.isLow && styles.low)}
      style={{ "--fill": `${percent}%` } as CSSProperties}
    >
      <div className={styles.label}>HP · context remaining</div>
      <div className={styles.track}>
        <div className={styles.fill} />
      </div>
      <div className={styles.note}>
        {percent}% · {tokens(left.tokens)} tokens left
      </div>
    </div>
  );
}
