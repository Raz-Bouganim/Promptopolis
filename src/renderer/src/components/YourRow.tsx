import type { YouModel } from "../hooks/use-you.ts";
import { YourFace } from "./AgentFace.tsx";
import styles from "./YourRow.module.css";

interface YourRowProps {
  model: YouModel;
  onEdit: () => void;
}

/** You, at the top of the crew. */
export function YourRow({ model: { you, isLoaded }, onEdit }: YourRowProps): JSX.Element | null {
  if (!isLoaded) return null;
  if (!you) {
    return (
      <button className={styles.create} onClick={onEdit}>
        Create your character
      </button>
    );
  }
  return (
    <button className={styles.you} title="Change your character" onClick={onEdit}>
      <YourFace look={you.look} />
      <span>
        <span className={styles.name}>{you.name}</span>
        <span className={styles.role} title={you.role}>
          {you.role || "No role yet"}
        </span>
      </span>
    </button>
  );
}
