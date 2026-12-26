// Joins any two projects. Not unit-tested — React render; verified live.

import { useState } from "react";
import { areJoined, type ProjectPair } from "../../../core/links.ts";
import type { TownPlace } from "../../../core/town.ts";
import styles from "./JoinForm.module.css";

interface JoinFormProps {
  /** Projects with an island. */
  projects: readonly TownPlace[];
  joined: readonly ProjectPair[];
  /** The project chosen at first. */
  start: string | null;
  labelOf: (project: string) => string;
  onJoin: (a: string, b: string) => void;
}

export function JoinForm({ projects, joined, start, labelOf, onJoin }: JoinFormProps): JSX.Element {
  const [first, setFirst] = useState(start ?? "");
  const [second, setSecond] = useState("");
  const isChosen = first !== "" && second !== "";
  const isJoined = isChosen && areJoined(joined, first, second);
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        onJoin(first, second);
      }}
    >
      <label>
        Join
        <IslandSelect value={first} projects={projects} except={second} onChoose={setFirst} />
      </label>
      <label>
        with
        <IslandSelect value={second} projects={projects} except={first} onChoose={setSecond} />
      </label>
      <button className="primary" disabled={!isChosen || isJoined}>
        Join
      </button>
      {isJoined && (
        <p role="status">
          {labelOf(first)} and {labelOf(second)} are joined.
        </p>
      )}
    </form>
  );
}

interface IslandSelectProps {
  value: string;
  projects: readonly TownPlace[];
  /** The other choice: a project can't be joined with itself. */
  except: string;
  onChoose: (project: string) => void;
}

function IslandSelect({ value, projects, except, onChoose }: IslandSelectProps): JSX.Element {
  return (
    <select value={value} title={value} onChange={(e) => onChoose(e.target.value)}>
      <option value="" disabled>
        Choose a project
      </option>
      {projects
        .filter((p) => p.project !== except)
        .map(({ project, label }) => (
          <option key={project} value={project}>
            {label}
          </option>
        ))}
    </select>
  );
}
