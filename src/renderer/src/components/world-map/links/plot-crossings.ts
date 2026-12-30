// Where joined land, bridges and sandbars go between the islands. Pure.

import { landOf } from "../island/coast.ts";
import type { IslandLayout, IslandLinks } from "../island/layout.ts";
import type { IslandLook } from "../island/look.ts";
import type { Neck } from "../island/neck.ts";
import { resample, widened, type Point, type Rect } from "../island/paths.ts";
import { pierOf } from "../island/terrain.ts";
import { areBerthsAdjacent } from "../sea/geography.ts";
import { seaRoute, type Obstacle } from "../sea/voyage.ts";
import { crossingsOf, type MapLinks } from "./crossings.ts";
import { gapBetween } from "./neck-piece.ts";
import type { SandbarPlan } from "./sandbar.ts";
import { landRoad, overWater, seaRoad, type Landfall } from "./road.ts";

export interface CrossingEnd extends Obstacle {
  readonly project: string;
  readonly berth: number;
  readonly layout: IslandLayout;
  readonly origin: Point;
  /** What its picture covers in the sea. */
  readonly picture: Rect;
  readonly look: IslandLook;
}

export interface PlottedNeck extends Neck {
  /** Holds every part that neither island's picture shows. */
  readonly gap: Rect;
}

export interface PlottedBridge {
  readonly from: string;
  readonly to: string;
  readonly line: readonly Point[];
}

export interface PlottedSandbar extends SandbarPlan {
  readonly from: string;
  readonly to: string;
}

/** Every line is in sea pixels; bridges and sandbars go from shore to shore. */
export interface Crossings {
  readonly necks: readonly PlottedNeck[];
  readonly bridges: readonly PlottedBridge[];
  readonly sandbars: readonly PlottedSandbar[];
  readonly linksOf: ReadonlyMap<string, IslandLinks>;
  /** Joined land for ships to keep clear of. */
  readonly reefs: readonly Obstacle[];
}

export const NO_CROSSINGS: Crossings = {
  necks: [],
  bridges: [],
  sandbars: [],
  linksOf: new Map(),
  reefs: [],
};

/** How much further than a ship a bridge keeps from the coast. */
const BRIDGE_CLEARANCE = 25;

/** Lets a road run on past the edge of a picture, so its end never shows. */
const ROAD_MARGIN = 80;

const REEF_SPACING = 40;
const REEF_RADIUS: Point = { x: 12, y: 12 };

export function plotCrossings(ends: readonly CrossingEnd[], links: MapLinks): Crossings {
  const byProject = new Map(ends.map((e) => [e.project, e]));
  const landfalls = new Map(ends.map((e) => [e.project, landfallOf(e)]));
  const areNeighbors = (a: string, b: string): boolean =>
    areBerthsAdjacent(byProject.get(a)!.berth, byProject.get(b)!.berth);
  const areShown = (a: string, b: string): boolean => byProject.has(a) && byProject.has(b);
  const crossings = crossingsOf(
    {
      joined: links.joined.filter(([a, b]) => areShown(a, b)),
      suggested: links.suggested.filter(({ from, to }) => areShown(from, to)),
      libraries: links.libraries,
    },
    areNeighbors,
  );

  const necks: PlottedNeck[] = [];
  const necksOf = new Map<string, Neck[]>();
  const roadsOf = new Map<string, (readonly Point[])[]>();
  const addTo = <T>(lists: Map<string, T[]>, projects: readonly string[], item: T): void => {
    for (const project of projects) lists.set(project, [...(lists.get(project) ?? []), item]);
  };

  const addRoad = (from: string, to: string, road: readonly Point[]): void => {
    addTo(roadsOf, [from], partOn(byProject.get(from)!.picture, road));
    addTo(roadsOf, [to], partOn(byProject.get(to)!.picture, [...road].reverse()));
  };

  for (const { from, to } of crossings.filter((c) => c.kind === "land")) {
    const a = byProject.get(from)!;
    const b = byProject.get(to)!;
    const road = landRoad(landfalls.get(from)!, landfalls.get(to)!);
    const neck: Neck = { road, isOvergrown: [a, b].every((end) => end.look.stage === "overgrown") };
    necks.push({ ...neck, gap: gapBetween(a.picture, b.picture, neck) });
    addTo(necksOf, [from, to], neck);
    addRoad(from, to, road);
  }

  const reefs = necks.flatMap(({ road }) =>
    resample(road, REEF_SPACING).map((center) => ({ center, radius: REEF_RADIUS })),
  );
  const isLandOf = ({ project, layout, origin }: CrossingEnd): ((p: Point) => boolean) => {
    const land = landOf({ ...layout, origin, necks: necksOf.get(project) ?? [] });
    return ({ x, y }) => land(x - origin.x, y - origin.y) > 0;
  };
  const obstacles = [...ends, ...reefs].map(({ center, radius: { x, y } }) => ({
    center,
    radius: { x: x + BRIDGE_CLEARANCE, y: y + BRIDGE_CLEARANCE },
  }));
  const route = (from: Point, to: Point): Point[] => seaRoute(from, to, obstacles);

  const bridges: PlottedBridge[] = [];
  const sandbars: PlottedSandbar[] = [];
  for (const { from, to, kind } of crossings) {
    if (kind === "land") continue;
    const a = landfalls.get(from)!;
    const b = landfalls.get(to)!;
    const isShort = kind === "sandbar" && areNeighbors(from, to);
    const road = isShort ? landRoad(a, b) : seaRoad(a, b, route);
    const isOnA = isLandOf(byProject.get(from)!);
    const isOnB = isLandOf(byProject.get(to)!);
    const isLand = (p: Point): boolean => isOnA(p) || isOnB(p);
    const line = overWater(road, isLand);
    if (line.length === 0) continue;
    if (kind === "sandbar") {
      sandbars.push({ from, to, line, isLand });
    } else {
      bridges.push({ from, to, line });
      addRoad(from, to, road);
    }
  }

  const linksOf = new Map(
    ends.map(({ project, origin }) => [
      project,
      { origin, necks: necksOf.get(project) ?? [], roads: roadsOf.get(project) ?? [] },
    ]),
  );
  return { necks, bridges, sandbars, linksOf, reefs };
}

function landfallOf({ layout, origin, center, radius }: CrossingEnd): Landfall {
  const { places } = layout;
  const toSea = ({ x, y }: Point): Point => ({ x: x + origin.x, y: y + origin.y });
  return {
    center,
    radius,
    pier: toSea(pierOf(layout)),
    places: {
      library: toSea(places.library),
      forge: toSea(places.forge),
      gym: toSea(places.gym),
      center: toSea(places.center),
      hall: toSea(places.hall),
    },
  };
}

/** The start of a road, up to where it leaves the picture. */
function partOn(picture: Rect, road: readonly Point[]): readonly Point[] {
  const { left, top, right, bottom } = widened(picture, ROAD_MARGIN);
  const end = road.findIndex(({ x, y }) => x < left || x > right || y < top || y > bottom);
  return end === -1 ? road : road.slice(0, end);
}
