import type { ReactNode } from "react";
import styles from "./BoxForm.module.css";

interface BoxFormProps {
  title: string;
  /** What the button at the bottom says. */
  action: string;
  isBusy: boolean;
  /** Why it can't be done, or `null`. */
  problem: string | null;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** A form in the box over the map. */
export function BoxForm({
  title,
  action,
  isBusy,
  problem,
  onSubmit,
  onClose,
  children,
}: BoxFormProps): JSX.Element {
  return (
    <form
      className={styles.form}
      aria-label={title}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button type="button" className="quiet" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </header>
      {children}
      <div className={styles.actions}>
        {problem && <p role="alert">{problem}</p>}
        <button type="submit" className="primary" disabled={isBusy}>
          {action}
        </button>
      </div>
    </form>
  );
}
