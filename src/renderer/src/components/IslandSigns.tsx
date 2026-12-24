// The name over each island and its most important news. The map moves the signs; when it
// can't be drawn they are a plain list, so every project stays reachable.

import { buildingNews, type TownBuilding } from "../../../core/town.ts";
import { cx } from "../cx.ts";
import styles from "./IslandSigns.module.css";

interface IslandSignsProps {
  buildings: readonly TownBuilding[];
  now: number;
  isList: boolean;
  /** Filled with the sign of each project, for the map to move. */
  elements: Map<string, HTMLElement>;
  onEnter: (project: string) => void;
}

export function IslandSigns({
  buildings,
  now,
  isList,
  elements,
  onEnter,
}: IslandSignsProps): JSX.Element {
  return (
    <div className={isList ? styles.list : styles.signs}>
      {buildings.map((building) => {
        const { project, label, outside } = building;
        const news = buildingNews(building, now);
        return (
          <button
            key={project}
            ref={(element) => {
              if (element) elements.set(project, element);
              else elements.delete(project);
            }}
            className={styles.sign}
            title={project}
            onClick={() => onEnter(project)}
          >
            <span className={styles.name}>{label}</span>
            <span className={cx(styles.news, styles[news.kind])}>
              {news.text}
              {outside.length > 0 && (
                <span title="running outside Promptopolis"> ({outside.length} outside)</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
