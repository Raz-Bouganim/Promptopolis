import { forge, library, lighthouse, tent } from "../art/buildings.ts";
import { RAMPS } from "../art/palette.ts";
import type { Pixels } from "../art/pixels.ts";
import * as props from "../art/props.ts";
import { pierPosts } from "./ground.ts";
import type { IslandLayout } from "./layout.ts";
import type { Stage } from "./look.ts";
import type { Point } from "./paths.ts";
import { drawPlant, growPlants } from "./plants.ts";
import type { Terrain } from "./terrain.ts";
import { pictureBook, standing, type Picture, type Thing } from "./thing.ts";

function building(sprite: Pixels, { x, y }: Point, halfWidth: number): Thing {
  return { sprite, x, y, shadow: { kind: "building", halfWidth } };
}

export function placeScenery(layout: IslandLayout, terrain: Terrain, stage: Stage): Thing[] {
  const picture = pictureBook();
  const post = picture("post", props.post);
  return [
    ...(stage === "bare" ? [] : placeBuildings(layout, stage === "overgrown", picture)),
    ...pierPosts(terrain.pier).map((p) => standing(post, p.x, p.y, 0)),
    ...growPlants(layout, terrain, stage).map((plant) => {
      const { kind, leaves, variant, x, y } = plant;
      return standing(
        picture(`${kind}-${leaves}-${variant}`, () => drawPlant(plant)),
        x,
        y,
      );
    }),
  ];
}

function placeBuildings(layout: IslandLayout, isOvergrown: boolean, picture: Picture): Thing[] {
  const { library: books, forge: smithy, gym, center: harbor, hall: camp } = layout.places;
  const roof = RAMPS[layout.roof];
  const lamp = picture("lamp", props.lamp);
  const dummy = picture("dummy", props.trainingDummy);
  const seat = picture("seat", props.logSeat);
  return [
    building(library(roof, isOvergrown), books, 36),
    standing(lamp, books.x - 34, books.y + 9),
    standing(lamp, books.x + 34, books.y + 9),
    standing(props.desk(), books.x + 22, books.y + 17),

    building(forge(RAMPS.brick, isOvergrown), smithy, 32),
    standing(props.anvil(), smithy.x + 2, smithy.y + 11),
    standing(props.logs(), smithy.x - 32, smithy.y + 13),

    standing(dummy, gym.x - 28, gym.y - 5),
    standing(dummy, gym.x - 11, gym.y - 9),
    standing(props.target(), gym.x + 8, gym.y - 5),
    standing(props.flagpole(), gym.x + 42, gym.y - 10, 4),
    standing(seat, gym.x - 14, gym.y + 19),

    building(lighthouse(roof, isOvergrown), harbor, 30),
    standing(props.barrel(), harbor.x + 38, harbor.y + 8),

    standing(props.fireRing(), camp.x, camp.y + 6),
    standing(tent(RAMPS[layout.tent]), camp.x - 27, camp.y - 7),
    standing(props.noticeBoard(), camp.x + 25, camp.y - 8),
    standing(seat, camp.x + 26, camp.y + 21),
  ];
}
