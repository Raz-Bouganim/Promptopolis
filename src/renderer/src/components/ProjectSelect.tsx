import type { TownPlace } from "../../../core/town.ts";

/** Never a real path, because those are absolute. */
const PICK_FOLDER = "pick-folder";

interface ProjectSelectProps {
  /** The chosen folder, or "" for none yet. */
  folder: string;
  /** Projects with an island. */
  projects: readonly TownPlace[];
  /** Known projects without one. */
  elsewhere: readonly TownPlace[];
  onChoose: (folder: string) => void;
  /** Asked for a folder that isn't listed. */
  onPickFolder: () => void;
}

export function ProjectSelect({
  folder,
  projects,
  elsewhere,
  onChoose,
  onPickFolder,
}: ProjectSelectProps): JSX.Element {
  const isListed = [...projects, ...elsewhere].some((p) => p.project === folder);
  return (
    <select
      value={folder}
      title={folder}
      autoFocus={folder === ""}
      onChange={(e) => {
        if (e.target.value === PICK_FOLDER) onPickFolder();
        else onChoose(e.target.value);
      }}
    >
      <option value="" disabled>
        Choose a project, or click its island
      </option>
      {folder !== "" && !isListed && <option value={folder}>{folder}</option>}
      <Projects title="On the map" places={projects} />
      <Projects title="Used before" places={elsewhere} />
      <option value={PICK_FOLDER}>Another folder…</option>
    </select>
  );
}

function Projects({
  title,
  places,
}: {
  title: string;
  places: readonly TownPlace[];
}): JSX.Element | null {
  if (places.length === 0) return null;
  return (
    <optgroup label={title}>
      {places.map(({ project, label }) => (
        <option key={project} value={project}>
          {label}
        </option>
      ))}
    </optgroup>
  );
}
