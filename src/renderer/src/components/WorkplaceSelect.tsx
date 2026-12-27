import type { Workplace } from "../hooks/use-workplace.ts";
import styles from "./NewAgentForm.module.css";

const OPTIONS = {
  copy: {
    label: "Its own copy",
    meaning: "On its own branch, from your default branch. Work you haven't pushed may be missing.",
  },
  folder: {
    label: "The project folder",
    meaning: "It edits the same files as you and every other task there.",
  },
};

type Place = keyof typeof OPTIONS;

export function WorkplaceSelect({ workplace }: { workplace: Workplace }): JSX.Element {
  const { onlyFolderBecause, wantsCopy, setWantsCopy } = workplace;
  const place: Place = wantsCopy && onlyFolderBecause === null ? "copy" : "folder";
  return (
    <label className={styles.wide}>
      Works in
      <select
        value={place}
        disabled={onlyFolderBecause !== null}
        onChange={(e) => setWantsCopy(e.target.value === "copy")}
      >
        {Object.entries(OPTIONS).map(([value, { label }]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <span className={styles.meaning}>{onlyFolderBecause ?? OPTIONS[place].meaning}</span>
    </label>
  );
}
