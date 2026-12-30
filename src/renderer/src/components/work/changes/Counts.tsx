import styles from "./Counts.module.css";

interface CountsProps {
  added: number;
  removed: number;
}

/** How many lines were added and removed. */
export function Counts({ added, removed }: CountsProps): JSX.Element {
  return (
    <span className={styles.counts}>
      <span className={styles.added}>+{added}</span>{" "}
      <span className={styles.removed}>−{removed}</span>
    </span>
  );
}
