import type { ReactNode } from "react";
import styles from "./SidePanel.module.css";

interface SidePanelProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function SidePanel({ title, onClose, children }: SidePanelProps): JSX.Element {
  return (
    <aside className={`paper ${styles.panel}`} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button className="quiet" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </header>
      <div className={styles.body}>{children}</div>
    </aside>
  );
}
