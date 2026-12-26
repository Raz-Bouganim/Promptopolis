// One project's island in the sea: where it lies, who is there, and its close-up once drawn.

import type { AgentState } from "../../../../core/world.ts";
import type { Extent } from "./camera.ts";
import { Company } from "./company.ts";
import { createIslandScene, type IslandScene } from "./island-scene.ts";
import type { IslandStudio } from "./island-studio.ts";
import { islandLayout, type IslandLayout } from "./island/layout.ts";
import { isSameLook, type IslandLook } from "./island/look.ts";
import type { Point } from "./island/paths.ts";
import { pierOf } from "./island/terrain.ts";
import { berthSpot } from "./sea/geography.ts";

/** Where the ship lies, from the land end of the pier. */
const MOORING: Point = { x: 42, y: 30 };
const ROOM_FOR_SHIP = 14;

export interface IslandModel {
  readonly look: IslandLook;
  readonly berth: number;
  readonly agents: readonly AgentState[];
  /** Commits not pushed yet. */
  readonly unpushed: number;
  /** The last test or build an agent ran here failed. */
  readonly isStormy: boolean;
}

export class Isle implements Extent {
  readonly project: string;
  readonly layout: IslandLayout;
  readonly company: Company;
  /** The middle of the island in the sea. */
  readonly center: Point;
  readonly radius: Point;
  /** The top left corner of its picture. */
  readonly origin: Point;
  readonly mooring: Point;
  /** What to show of it close up: the island and the ship at its pier. */
  readonly frame: Extent;
  look: IslandLook;
  unpushed = 0;
  isStormy = false;
  scene: IslandScene | null = null;
  /** When it was last on screen up close, in seconds since the map opened. */
  lastSeen = 0;
  /** What the close-up was drawn from. */
  #drawn: IslandLook | null = null;
  #isBeingDrawn = false;
  #isGone = false;

  constructor({ look, berth }: IslandModel) {
    this.project = look.project;
    this.look = look;
    this.layout = islandLayout(look);
    this.company = new Company(this.layout);
    this.center = berthSpot(berth);
    this.radius = this.layout.radius;
    this.origin = {
      x: this.center.x - this.layout.center.x,
      y: this.center.y - this.layout.center.y,
    };
    this.frame = {
      center: { x: this.center.x, y: this.center.y + ROOM_FOR_SHIP },
      radius: this.radius,
    };
    const pier = pierOf(this.layout);
    this.mooring = {
      x: this.origin.x + pier.x + MOORING.x,
      y: this.origin.y + pier.y + MOORING.y,
    };
  }

  show({ look, agents, unpushed, isStormy }: IslandModel): void {
    this.company.show(agents);
    this.look = look;
    this.unpushed = unpushed;
    this.isStormy = isStormy;
  }

  /** Has the close-up drawn, unless it is there or on its way. */
  prepare(studio: IslandStudio, onReady: (scene: IslandScene) => void): void {
    const { look } = this;
    const isReady = this.scene !== null && this.#drawn !== null && isSameLook(this.#drawn, look);
    if (isReady || this.#isBeingDrawn) return;
    this.#isBeingDrawn = true;
    studio.draw(look, (island) => {
      this.#isBeingDrawn = false;
      if (this.#isGone) return;
      this.scene?.destroy();
      this.scene = createIslandScene(island, look.stage, this.origin);
      this.#drawn = look;
      onReady(this.scene);
    });
  }

  dropScene(): void {
    this.scene?.destroy();
    this.scene = null;
  }

  destroy(): void {
    this.#isGone = true;
    this.dropScene();
  }

  /** Whether a point in the sea is on the island or its beach. */
  covers({ x, y }: Point): boolean {
    const across = (x - this.center.x) / this.radius.x;
    const down = (y - this.center.y) / this.radius.y;
    return across ** 2 + down ** 2 < 1.05;
  }
}
