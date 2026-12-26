// Not unit-tested — React render; verified live.

import { classGuide, type ClassAbility } from "../../../core/agent-class/class-guide.ts";
import type { ToolLimits } from "../../../core/agent-class/tool-limits.ts";
import styles from "./ClassGuide.module.css";

const MARK: Record<ClassAbility["level"], string> = { yes: "✓", limited: "◐", no: "✕" };
const SPOKEN: Record<ClassAbility["level"], string> = {
  yes: "can",
  limited: "limited",
  no: "can't",
};

interface ClassGuideProps {
  agentClass: string;
  /** What the agent's own file takes away. */
  limits?: ToolLimits;
}

export function ClassGuide({ agentClass, limits }: ClassGuideProps): JSX.Element | null {
  const guide = classGuide(agentClass, limits);
  if (!guide) return null;
  return (
    <div className={styles.guide}>
      <strong>{agentClass}</strong>
      <ul className={styles.abilities}>
        {guide.abilities.map(({ label, level, limit }) => (
          <li key={label} className={styles[level]}>
            <span role="img" aria-label={SPOKEN[level]}>
              {MARK[level]}
            </span>{" "}
            {label}
            {limit && `: ${limit}`}
          </li>
        ))}
      </ul>
    </div>
  );
}
