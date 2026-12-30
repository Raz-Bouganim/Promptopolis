// One project's island in the sea: where it lies, who is there, and its close-up once drawn.

import type { AgentState } from "../../../../core/world.ts";
import type { PlacedBoat } from "./boat-sprites.ts";
import type { Extent } from "./camera.ts";
import { Company } from "./company.ts";
import { Fleet } from "./fleet.ts";
import { createIslandScene, type IslandScene } from "./island-scene.ts";
import type { IslandStudio } from "./island-studio.ts";
import { islandLayout, type IslandLayout, type IslandLinks, NO_LINKS } from "./island/layout.ts";
import { isSameLook, type IslandLook } from "./island/look.ts";
import { docksOf, mooringsOf } from "./island/moorings.ts";
import type { Point, Rect } from "./island/paths.ts";
import { pierOf } from "./island/terrain.ts";
import { berthSpot } from "./sea/geography.ts";

/** Where the ship lies, from the land end of the pier. */
const MOORING: Point = { x: 42, y: 30 };
const ROOM_FOR_SHIP = 14;

export interface IslandModel {
  readonly look: IslandLook;
  readonly berth: number;
  readonly agents: readonly AgentState[];
  /** The agents whose work is ready to review. */
  readonly ready: ReadonlySet<string>;
  /** Commits not pushed yet. */
  readonly unpushed: number;
  /** The last test or build an agent ran here failed. */
  readonly isStormy: boolean;
}

export class Isle implements Extent {
  readonly project: string;
  readonly berth: number;
  layout: IslandLayout;
  readonly company: Company;
  readonly fleet = new Fleet();
  /** Where boats with work to review lie, in the island's own art pixels. */
  docks: readonly Point[];
  /** Where the other tasks' boats lie, likewise. */
  moorings: readonly Point[];
  /** The middle of the island in the sea. */
  readonly center: Point;
  readonly radius: Point;
  /** The top left corner of its picture. */
  readonly origin: Point;
  readonly mooring: Point;
  /** What its picture covers in the sea. */
  readonly picture: Rect;
  /** What to show of it close up: the island and the ship at its pier. */
  readonly frame: Extent;
  look: IslandLook;
  unpushed = 0;
  isStormy = false;
  scene: IslandScene | null = null;
  /** When it was last on screen up close, in seconds since the map opened. */
  lastSeen = 0;
  links: IslandLinks = NO_LINKS;
  /** What the close-up was drawn from. */
  #drawn: { readonly look: IslandLook; readonly links: string } | null = null;
  #linkLook = "";
  #isBeingDrawn = false;
  #isGone = false;

  constructor({ look, berth }: IslandModel) {
    this.project = look.project;
    this.berth = berth;
    this.look = look;
    this.layout = islandLayout(look);
    this.company = new Company(this.layout);
    this.docks = docksOf(this.layout);
    this.moorings = mooringsOf(this.layout);
    this.center = berthSpot(berth);
    this.radius = this.layout.radius;
    this.origin = {
      x: this.center.x - this.layout.center.x,
      y: this.center.y - this.layout.center.y,
    };
    this.picture = {
      left: this.origin.x,
      top: this.origin.y,
      right: this.origin.x + this.layout.width,
      bottom: this.origin.y + this.layout.height,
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

  show({ look, agents, ready, unpushed, isStormy }: IslandModel): void {
    this.company.show(agents);
    this.fleet.show(agents, ready);
    this.look = look;
    this.unpushed = unpushed;
    this.isStormy = isStormy;
  }

  /** Raises land and lays roads to other islands. */
  link(links: IslandLinks): void {
    this.links = links;
    this.layout = { ...this.layout, ...links };
    this.docks = docksOf(this.layout);
    this.moorings = mooringsOf(this.layout);
    this.#linkLook = JSON.stringify(links);
  }

  /** Has the close-up drawn, unless it is there or on its way. */
  prepare(studio: IslandStudio, onReady: (scene: IslandScene) => void): void {
    const { look, links } = this;
    const linkLook = this.#linkLook;
    const isReady =
      this.scene !== null &&
      this.#drawn !== null &&
      isSameLook(this.#drawn.look, look) &&
      this.#drawn.links === linkLook;
    if (isReady || this.#isBeingDrawn) return;
    this.#isBeingDrawn = true;
    studio.draw({ look, links }, (island) => {
      this.#isBeingDrawn = false;
      if (this.#isGone) return;
      this.scene?.destroy();
      this.scene = createIslandScene(island, look.stage, this.origin);
      this.#drawn = { look, links: linkLook };
      onReady(this.scene);
    });
  }

  /** The boats close up, in the island's own art pixels. */
  get mooredBoats(): PlacedBoat[] {
    return this.fleet.boats.flatMap((boat) => {
      const spots = boat.isDocked && this.docks.length > 0 ? this.docks : this.moorings;
      const at = spots[boat.slot % spots.length];
      return at ? [{ boat, at }] : [];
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
