import type { Location } from "../events.ts";

/** What the map calls each location. */
export const PLACE_NAMES: Readonly<Record<Location, string>> = {
  library: "Library",
  forge: "Forge",
  gym: "Gym",
  center: "Harbor",
  hall: "Camp",
};
