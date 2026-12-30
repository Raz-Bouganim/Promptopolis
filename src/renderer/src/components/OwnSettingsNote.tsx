import { areLeftOut, type OwnSettings } from "../../../core/own-settings.ts";
import styles from "./OwnSettingsNote.module.css";

/** The rest only shows on hover. */
const SHOWN_FILES = 3;

interface OwnSettingsNoteProps {
  settings: OwnSettings;
  onTrust: () => void;
}

/** Asks whether to trust a project, and says what happens until then. */
export function OwnSettingsNote({ settings, onTrust }: OwnSettingsNoteProps): JSX.Element | null {
  if (!areLeftOut(settings)) return null;
  const { files } = settings;
  const more = files.length - SHOWN_FILES;
  return (
    <div className={styles.note} role="group" aria-label="Trust this project?">
      <p>
        <strong>Do you trust this project?</strong> It has its own Claude settings, which can run
        commands on your computer without asking. Until you trust it, agents work without them.
      </p>
      <p className={styles.files} title={files.join("\n")}>
        {files.slice(0, SHOWN_FILES).join(", ")}
        {more > 0 && ` and ${more} more`}
      </p>
      <button type="button" onClick={onTrust}>
        Trust this project
      </button>
    </div>
  );
}
