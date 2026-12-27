// One island up close, with its agents. Checked by eye, not by unit tests.

import { Container, Sprite } from "pixi.js";
import { boat } from "./art/boats.ts";
import { boatSprites, type PlacedBoat } from "./boat-sprites.ts";
import type { Company } from "./company.ts";
import { createCrates } from "./crates.ts";
import { createCrew } from "./crew.ts";
import type { Island } from "./island/draw-island.ts";
import type { Stage } from "./island/look.ts";
import type { Point } from "./island/paths.ts";
import { createMist } from "./mist.ts";
import { createPlaceLife } from "./place-life.ts";
import { createRain } from "./rain.ts";
import { createWater } from "./sea/water.ts";
import { createTextureShelf } from "./textures.ts";

export interface SceneMoment {
  readonly company: Company;
  readonly boats: readonly PlacedBoat[];
  readonly selectedId: string | null;
  readonly unpushed: number;
  /** The last test or build an agent ran here failed. */
  readonly isStormy: boolean;
  /** Seconds since the map opened. */
  readonly elapsed: number;
  readonly isStill: boolean;
  /** Screen pixels to one art pixel. */
  readonly zoom: number;
}

export interface IslandScene {
  readonly container: Container;
  update(moment: SceneMoment): void;
  destroy(): void;
}

/** @param origin - the top left corner of the island's picture in the sea */
export function createIslandScene(island: Island, stage: Stage, origin: Point): IslandScene {
  const { layout } = island;
  const shelf = createTextureShelf();
  const water = createWater({ origin, coast: island, scale: 1, band: 1 });
  const standing = new Container({ sortableChildren: true });
  for (const { sprite: picture, x, y } of island.things) {
    const sprite = new Sprite(shelf.textureOf(picture));
    sprite.position.set(x - (picture.width >> 1), y - picture.height + 2);
    sprite.zIndex = y;
    standing.addChild(sprite);
  }
  const life = createPlaceLife(layout, shelf);
  standing.addChild(...life.parts);
  const crates = createCrates(layout.places.center, shelf);
  if (stage !== "bare") standing.addChild(crates.container);
  const mist = stage === "bare" ? createMist(layout.center, shelf) : null;
  const showBoats = boatSprites(standing, shelf, boat);
  const crew = createCrew(shelf, standing);
  const rain = createRain(layout.places.gym, shelf);

  const land = new Container();
  land.position.set(origin.x, origin.y);
  land.addChild(crew.tethers, standing, rain.container, crew.marks);
  if (mist) land.addChild(mist.container);
  const container = new Container();
  container.addChild(water.mesh, land);

  return {
    container,
    update({ company, boats, selectedId, unpushed, isStormy, elapsed, isStill, zoom }) {
      const time = isStill ? 0 : elapsed;
      water.update(time, zoom, 1);
      crew.update(company.members, selectedId, time, isStill);
      life.update(time, company.busyPlaces);
      showBoats(boats, time);
      crates.update(unpushed);
      mist?.update(time);
      rain.container.visible = isStormy;
      if (isStormy) rain.update(time);
    },
    destroy() {
      water.destroy();
      container.destroy({ children: true });
      shelf.destroy();
    },
  };
}
