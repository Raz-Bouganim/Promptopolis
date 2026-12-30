// Every island in the sea: who comes and goes, which close-ups are kept, what lies at a point.

import { Container } from "pixi.js";
import type { Extent } from "./camera.ts";
import { heightOf } from "./crew.ts";
import type { IslandScene, SceneMoment } from "./island-scene.ts";
import { openStudio } from "./island-studio.ts";
import type { Point } from "./island/paths.ts";
import { Isle, type IslandModel } from "./isle.ts";
import type { Chart } from "./sea/chart.ts";
import type { ChartView } from "./sea/chart-view.ts";
import { chartedBoats } from "./sea/charted-boats.ts";
import type { MapLinks } from "./links/crossings.ts";
import { createCrossingsView } from "./links/crossings-view.ts";
import { NO_CROSSINGS, plotCrossings, type Crossings } from "./links/plot-crossings.ts";
import type { Dot } from "./sea/small-map.ts";
import type { Obstacle } from "./sea/voyage.ts";

/** Close-ups kept in memory, about 4 MB each. */
const SCENES_KEPT = 6;
/** Sea around the outermost islands, with room for a name above them. */
const SEA_MARGIN: Point = { x: 90, y: 170 };
/** How far a click may miss an agent, in art pixels. */
const CLICK_MARGIN = 4;
const BOAT = { halfWidth: 14, height: 28 };
/** The boats and people of the chart, in art pixels. */
const CHART_BOAT = { halfWidth: 34, height: 78 };
const CHART_FIGURE = { halfWidth: 36, height: 90, margin: 9 };

export class Archipelago {
  readonly closeUps = new Container();
  readonly crossingsView = createCrossingsView();
  isles: readonly Isle[] = [];
  crossings: Crossings = NO_CROSSINGS;
  readonly #studio = openStudio();
  readonly #chart: ChartView;
  #charted = "";

  constructor(chart: ChartView) {
    this.#chart = chart;
  }

  /** @returns the new chart, or `null` when the land is as it was */
  show(models: readonly IslandModel[], links: MapLinks): Chart | null {
    const known = new Map(this.isles.map((i) => [i.project, i]));
    this.isles = models.map((model) => {
      const { project, size } = model.look;
      // Everything on an island lies elsewhere once it has grown.
      const existing = known.get(project)?.look.size === size ? known.get(project) : undefined;
      if (existing) known.delete(project);
      const isle = existing ?? new Isle(model);
      isle.show(model);
      return isle;
    });
    for (const gone of known.values()) gone.destroy();

    const wanted = JSON.stringify([
      this.isles.map((i) => i.look),
      links.joined,
      links.suggested,
      [...links.libraries],
    ]);
    if (wanted === this.#charted) return null;
    this.#charted = wanted;
    this.crossings = plotCrossings(this.isles, links);
    for (const isle of this.isles) isle.link(this.crossings.linksOf.get(isle.project)!);
    this.crossingsView.show(this.crossings);
    const { necks, bridges, sandbars } = this.crossings;
    return this.#chart.chart(this.isles, {
      necks,
      bridges: bridges.map((b) => b.line),
      sandbars: sandbars.map((s) => s.line),
    });
  }

  /** What ships keep clear of. */
  get obstacles(): Obstacle[] {
    return [...this.isles, ...this.crossings.reefs];
  }

  isleOf(project: string | null): Isle | undefined {
    return this.isles.find((i) => i.project === project);
  }

  /** All the islands, or `null` when there are none. */
  extent(): Extent | null {
    if (this.isles.length === 0) return null;
    const ends = (axis: "x" | "y", side: 1 | -1): number[] =>
      this.isles.map((i) => i.center[axis] + side * i.radius[axis]);
    const left = Math.min(...ends("x", -1)) - SEA_MARGIN.x;
    const right = Math.max(...ends("x", 1)) + SEA_MARGIN.x;
    const top = Math.min(...ends("y", -1)) - SEA_MARGIN.y;
    const bottom = Math.max(...ends("y", 1)) + SEA_MARGIN.y / 2;
    return {
      center: { x: (left + right) / 2, y: (top + bottom) / 2 },
      radius: { x: (right - left) / 2, y: (bottom - top) / 2 },
    };
  }

  advance(seconds: number): void {
    for (const { company } of this.isles) company.advance(seconds);
  }

  prepare(isle: Isle): void {
    isle.prepare(this.#studio, (scene: IslandScene) => this.closeUps.addChild(scene.container));
  }

  dots(): Dot[] {
    return this.isles.flatMap(({ company, origin }) =>
      company.members.map(({ agent, walker }) => ({
        x: origin.x + walker.position.x,
        y: origin.y + walker.position.y,
        status: agent.status,
      })),
    );
  }

  /**
   * Has the close-ups in view drawn, and lets go of the ones seen longest ago.
   *
   * @returns whether every one in view is there
   */
  prepareInView(isInView: (isle: Isle) => boolean, elapsed: number): boolean {
    const inView = this.isles.filter(isInView);
    for (const isle of inView) {
      isle.lastSeen = elapsed;
      this.prepare(isle);
    }
    const kept = this.isles.filter((i) => i.scene).sort((a, b) => b.lastSeen - a.lastSeen);
    for (const isle of kept.slice(SCENES_KEPT)) if (!isInView(isle)) isle.dropScene();
    return inView.every((i) => i.scene);
  }

  updateCloseUps(
    isInView: (isle: Isle) => boolean,
    moment: Omit<SceneMoment, "company" | "boats" | "unpushed" | "isStormy">,
  ): void {
    for (const isle of this.isles) {
      if (!isle.scene) continue;
      const { scene, company, mooredBoats: boats, unpushed, isStormy } = isle;
      scene.container.visible = isInView(isle);
      if (scene.container.visible) scene.update({ ...moment, company, boats, unpushed, isStormy });
    }
  }

  /** The agent drawn at a point in the sea, the front one first. */
  agentAt(at: Point, isFar: boolean): string | null {
    const hits = this.isles.flatMap(({ company, origin }) =>
      company.members.flatMap((member) => {
        const { x, y } = member.walker.position;
        const feet = isFar
          ? this.#chart.feetOf(member, origin)
          : { x: x + origin.x, y: y + origin.y };
        const { halfWidth, height, margin } = isFar
          ? CHART_FIGURE
          : { halfWidth: 8, height: heightOf(member.agent), margin: CLICK_MARGIN };
        const isHit =
          Math.abs(at.x - feet.x) < halfWidth + margin &&
          at.y < feet.y + margin &&
          at.y > feet.y - height - margin;
        return isHit ? [{ id: member.agent.id, y: feet.y }] : [];
      }),
    );
    return hits.sort((a, b) => b.y - a.y)[0]?.id ?? null;
  }

  /** The task whose boat is drawn at a point in the sea. */
  boatAt(at: Point, isFar: boolean): string | null {
    const { halfWidth, height } = isFar ? CHART_BOAT : BOAT;
    for (const isle of this.isles) {
      const boats = isFar ? chartedBoats(isle) : isle.mooredBoats;
      const hit = boats.find(({ at: spot }) => {
        const x = isle.origin.x + spot.x;
        const y = isle.origin.y + spot.y;
        return Math.abs(at.x - x) < halfWidth && at.y < y + CLICK_MARGIN && at.y > y - height;
      });
      if (hit) return hit.boat.agentId;
    }
    return null;
  }

  isleAt(at: Point): Isle | undefined {
    return this.isles.find((i) => i.covers(at));
  }

  /** The island nearest to a point, unless that is open sea. */
  isleNear({ x, y }: Point): Isle | undefined {
    const distance = ({ center, radius }: Isle): number =>
      Math.hypot((x - center.x) / radius.x, (y - center.y) / radius.y);
    return this.isles.filter((i) => distance(i) < 1.6).sort((a, b) => distance(a) - distance(b))[0];
  }

  destroy(): void {
    this.#studio.close();
    this.crossingsView.destroy();
    for (const isle of this.isles) isle.destroy();
  }
}
