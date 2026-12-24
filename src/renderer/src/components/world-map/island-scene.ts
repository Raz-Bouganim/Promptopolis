// One project's island with its agents. Checked by eye, not by unit tests.

import { Container, Sprite } from "pixi.js";
import type { AgentState } from "../../../../core/world.ts";
import { createCrew, type CrewMember } from "./crew.ts";
import { drawIsland } from "./island/draw-island.ts";
import type { IslandLayout } from "./island/layout.ts";
import { createPlaceLife } from "./place-life.ts";
import { createRain } from "./rain.ts";
import { createSea } from "./sea.ts";
import { createTextureShelf } from "./textures.ts";

export interface IslandModel {
  readonly project: string;
  readonly agents: readonly AgentState[];
  readonly isOvergrown: boolean;
  /** The last test or build an agent ran here failed. */
  readonly isStormy: boolean;
}

export interface IslandScene {
  readonly container: Container;
  readonly layout: IslandLayout;
  show(model: IslandModel, selectedId: string | null): void;
  /** @param elapsed - seconds since the map opened */
  update(seconds: number, elapsed: number, isStill: boolean, zoom: number): void;
  members(): CrewMember[];
  destroy(): void;
}

export function createIslandScene(project: string, isOvergrown: boolean): IslandScene {
  const island = drawIsland(project, isOvergrown);
  const { layout } = island;
  const shelf = createTextureShelf();
  const sea = createSea(island);
  const standing = new Container({ sortableChildren: true });
  for (const { sprite: picture, x, y } of island.things) {
    const sprite = new Sprite(shelf.textureOf(picture));
    sprite.position.set(x - (picture.width >> 1), y - picture.height + 2);
    sprite.zIndex = y;
    standing.addChild(sprite);
  }
  const life = createPlaceLife(layout, shelf);
  standing.addChild(...life.parts);
  const crew = createCrew(layout, shelf, standing);
  const rain = createRain(layout.places.gym, shelf);

  const container = new Container();
  container.addChild(sea.mesh, crew.tethers, standing, rain.container, crew.marks);

  return {
    container,
    layout,
    show(model, selectedId) {
      rain.container.visible = model.isStormy;
      crew.show(model.agents, selectedId);
    },
    update(seconds, elapsed, isStill, zoom) {
      const time = isStill ? 0 : elapsed;
      sea.update(time, zoom);
      crew.update(seconds, time, isStill);
      life.update(time, crew.busyPlaces());
      if (rain.container.visible) rain.update(time);
    },
    members: () => crew.members(),
    destroy() {
      sea.destroy();
      container.destroy({ children: true });
      shelf.destroy();
    },
  };
}
