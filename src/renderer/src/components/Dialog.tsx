import type { ReactNode } from "react";
import styles from "./Dialog.module.css";

interface DialogProps {
  /** How many more asks are queued behind this one. */
  waiting: number;
  children: ReactNode;
}

/** The frame around anything an agent is stopped on. */
export function Dialog({ waiting, children }: DialogProps): JSX.Element {
  return (
    <div className={styles.backdrop}>
      <div className={styles.dialog} role="dialog" aria-modal="true">
        {children}
        {waiting > 0 && <p className={styles.moreWaiting}>{waiting} more waiting</p>}
      </div>
    </div>
  );
}
