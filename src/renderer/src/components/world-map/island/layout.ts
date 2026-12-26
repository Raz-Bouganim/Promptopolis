import type { Location } from "../../../../../core/events.ts";
import type { ProjectSize } from "../../../../../core/project-size.ts";
import type { RampName } from "../art/palette.ts";
import type { IslandLook } from "./look.ts";
import type { Neck } from "./neck.ts";
import { hash, seedFrom } from "./noise.ts";
import { curveThrough, type Point } from "./paths.ts";

export type Workplace = Exclude<Location, "hall">;

export const WORKPLACES: readonly Workplace[] = ["library", "forge", "gym", "center"];

export type Woodland = "leaf" | "pine" | "palm" | "bloom" | "gold";

/** What ties an island to others. */
export interface IslandLinks {
  /** The top left corner of its picture in the sea. */
  readonly origin: Point;
  /** Land to other islands. */
  readonly necks: readonly Neck[];
  /** Roads from the camp to other islands, in sea pixels. */
  readonly roads: readonly (readonly Point[])[];
}

export const NO_LINKS: IslandLinks = { origin: { x: 0, y: 0 }, necks: [], roads: [] };

/** Everything about an island that is decided before drawing it, in its own pixels. */
export interface IslandLayout extends IslandLinks {
  readonly seed: number;
  readonly width: number;
  readonly height: number;
  readonly center: Point;
  readonly radius: Point;
  readonly places: Readonly<Record<Location, Point>>;
  /** From the camp to each place. */
  readonly paths: Readonly<Record<Workplace, readonly Point[]>>;
  readonly woodland: Woodland;
  readonly roof: RampName;
  readonly tent: RampName;
}

/** The largest just fits between its neighbors in the sea. */
const RADII: Readonly<Record<ProjectSize, Point>> = {
  small: { x: 172, y: 132 },
  medium: { x: 232, y: 176 },
  large: { x: 310, y: 232 },
};

/** Open water around the land, wide enough for every band of shallows to end. */
const SEA_MARGIN = 130;

type Spot = readonly [x: number, y: number];

/** Where the places stand, as shares of the radius from the center. */
const ARRANGEMENTS: readonly Readonly<Record<Location, Spot>>[] = [
  {
    library: [-0.5, -0.3],
    forge: [0.46, -0.26],
    gym: [-0.5, 0.44],
    center: [0.36, 0.64],
    hall: [-0.02, 0.14],
  },
  {
    library: [0.02, -0.44],
    forge: [-0.56, -0.08],
    gym: [0.58, -0.24],
    center: [0.46, 0.64],
    hall: [-0.02, 0.2],
  },
  {
    library: [-0.42, -0.34],
    forge: [0.52, 0.36],
    gym: [0.5, -0.32],
    center: [-0.44, 0.62],
    hall: [0, 0.1],
  },
  {
    library: [0, -0.42],
    forge: [0.56, -0.02],
    gym: [-0.56, -0.1],
    center: [0.1, 0.7],
    hall: [-0.14, 0.22],
  },
  {
    library: [-0.5, -0.24],
    forge: [0.54, 0.16],
    gym: [0.24, -0.42],
    center: [-0.34, 0.66],
    hall: [0.06, 0.16],
  },
  {
    library: [0.46, -0.3],
    forge: [-0.46, -0.28],
    gym: [-0.48, 0.42],
    center: [0.42, 0.64],
    hall: [0, 0.12],
  },
  {
    library: [-0.1, -0.42],
    forge: [-0.54, 0.24],
    gym: [0.54, -0.18],
    center: [0.34, 0.66],
    hall: [0, 0.18],
  },
  {
    library: [0.44, -0.32],
    forge: [-0.5, 0.5],
    gym: [-0.5, -0.24],
    center: [0.4, 0.64],
    hall: [0, 0.08],
  },
];

const WOODLANDS: readonly Woodland[] = ["leaf", "pine", "palm", "bloom", "gold"];
const ROOFS: readonly RampName[] = ["teal", "blue", "thatch", "pink", "brick"];
const TENTS: readonly RampName[] = ["teal", "brick", "gold"];

/** Where each path arrives beside its place, and how far its middle bends. */
const PATH_ENDS: Readonly<Record<Workplace, { readonly end: Point; readonly bend: Point }>> = {
  library: { end: { x: 0, y: 10 }, bend: { x: 6, y: 8 } },
  forge: { end: { x: 4, y: 12 }, bend: { x: -4, y: 8 } },
  gym: { end: { x: 8, y: 6 }, bend: { x: 8, y: -4 } },
  center: { end: { x: -10, y: 10 }, bend: { x: -6, y: 2 } },
};

/** The same project always gets the same island, though it can grow. */
export function islandLayout({
  project,
  size,
}: Pick<IslandLook, "project" | "size">): IslandLayout {
  const seed = seedFrom(project);
  const pick = <T>(options: readonly [T, ...T[]] | readonly T[], salt: number): T =>
    options[Math.trunc(hash(seed, salt) * options.length)] as T;

  const radius = RADII[size];
  const center = { x: radius.x + SEA_MARGIN, y: radius.y + SEA_MARGIN };
  const arrangement = pick(ARRANGEMENTS, 1);
  const place = ([x, y]: Spot): Point => ({
    x: Math.round(center.x + radius.x * x),
    y: Math.round(center.y + radius.y * y),
  });
  const places: Record<Location, Point> = {
    library: place(arrangement.library),
    forge: place(arrangement.forge),
    gym: place(arrangement.gym),
    center: place(arrangement.center),
    hall: place(arrangement.hall),
  };

  return {
    seed,
    width: center.x * 2,
    height: center.y * 2,
    center,
    radius,
    places,
    paths: {
      library: pathTo("library", places),
      forge: pathTo("forge", places),
      gym: pathTo("gym", places),
      center: pathTo("center", places),
    },
    woodland: pick(WOODLANDS, 2),
    roof: pick(ROOFS, 3),
    tent: pick(TENTS, 4),
    ...NO_LINKS,
  };
}

function pathTo(workplace: Workplace, places: Readonly<Record<Location, Point>>): Point[] {
  const camp = places.hall;
  const place = places[workplace];
  const { end, bend } = PATH_ENDS[workplace];
  return curveThrough([
    camp,
    { x: (camp.x + place.x) / 2 + bend.x, y: (camp.y + place.y) / 2 + bend.y },
    { x: place.x + end.x, y: place.y + end.y },
  ]);
}
