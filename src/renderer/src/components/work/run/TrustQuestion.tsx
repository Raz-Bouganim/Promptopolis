import styles from "./TrustQuestion.module.css";

/** Asked before anything the project itself brings along can be run. */
export function TrustQuestion({ onTrust }: { onTrust: () => void }): JSX.Element {
  return (
    <div className={styles.question} role="group" aria-label="Trust this project?">
      <p>
        <strong>Do you trust this project?</strong> Running or testing it runs its own code on your
        computer. Trusting it also lets agents use the project&apos;s own Claude settings, which can
        run commands without asking.
      </p>
      <button onClick={onTrust}>Trust this project</button>
    </div>
  );
}
