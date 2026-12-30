import { PLACE_NAMES } from "../../../core/text/place-names.ts";
import { trustNote } from "../../../core/trust.ts";
import { AgentFace } from "./AgentFace.tsx";
import styles from "./AgentHead.module.css";
import { HpBar } from "./HpBar.tsx";
import type { Talk } from "./talk.ts";

interface AgentHeadProps {
  talk: Talk;
  closeLabel: string;
  onClose: () => void;
}

/** Who you are talking to, and where they are. */
export function AgentHead({
  talk: { agent, home, trust },
  closeLabel,
  onClose,
}: AgentHeadProps): JSX.Element {
  const { name, agentClass, status, location, permissionMode } = agent;
  const place = status === "exited" ? home : `${PLACE_NAMES[location]}, ${home}`;
  const permissions = status === "exited" ? null : trustNote(permissionMode, trust);
  return (
    <header className={styles.head}>
      <AgentFace agent={agent} />
      <div className={styles.who}>
        <h2>
          {name} <small>{agentClass}</small>
        </h2>
        <p>
          {place}
          {permissions && ` · ${permissions}`}
        </p>
      </div>
      <div className={styles.hp}>
        <HpBar agent={agent} />
      </div>
      <button
        className="quiet"
        aria-label={closeLabel}
        aria-keyshortcuts="Escape"
        onClick={onClose}
      >
        ✕
      </button>
    </header>
  );
}
