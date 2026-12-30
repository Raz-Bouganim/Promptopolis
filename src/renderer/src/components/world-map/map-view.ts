// The map on its canvas: the sea, its islands, the ship and the camera. Checked by eye.

import { Container, type Application } from "pixi.js";
import type { You } from "../../../../core/you.ts";
import { Archipelago } from "./archipelago.ts";
import { blendViews, CHART_ZOOM, createCamera, type View } from "./camera.ts";
import type { Member } from "./company.ts";
import { lengthOf, type Point, type Rect } from "./island/paths.ts";
import type { Isle, IslandModel } from "./isle.ts";
import { createLabels } from "./labels.ts";
import { suggestionKey, type MapLinks } from "./links/crossings.ts";
import type { CrossingInView, SignedIsland } from "./links/sign-places.ts";
import { createChartView } from "./sea/chart-view.ts";
import { createSmallMap } from "./sea/small-map.ts";
import { createShipView } from "./sea/ship-view.ts";
import { pointAlong, seaRoute } from "./sea/voyage.ts";
import { createWater } from "./sea/water.ts";
import { createTextureShelf } from "./textures.ts";
import { createYourView } from "./your-view.ts";

/** Longer gaps, such as after the window was hidden, count as this much. */
const LONGEST_FRAME_SECONDS = 0.05;
const FLIGHT_SECONDS = 0.55;
/** Frames a second while nothing but the water moves. */
const CALM_FPS = 30;
const LIVELY_FPS = 60;

export interface MapState {
  readonly islands: readonly IslandModel[];
  readonly links: MapLinks;
  /** The island you are on, or `null` for the whole sea. */
  readonly open: string | null;
  readonly selectedId: string | null;
  /** A new number brings the selected agent back in view. */
  readonly jumps: number;
  /** `null` until the user has a character. */
  readonly you: You | null;
}

/** Where labels go on the canvas, in CSS pixels. What is missing here is out of view. */
export interface SignSpots {
  readonly projects: ReadonlyMap<string, Omit<SignedIsland, "project" | "sign">>;
  /** What an island's sign would hide, or seem tied to. */
  readonly crossings: readonly CrossingInView[];
  /** Points along each suggestion's sandbar by `suggestionKey`, the best one first. */
  readonly suggestions: ReadonlyMap<string, readonly Point[]>;
}

/** Where along a sandbar its question may go, as shares of its length. */
const PROMPT_SHARES = [0.5, 0.35, 0.65, 0.2, 0.8];

/** How far the ship on the chart reaches below its mooring as it bobs, in art pixels. */
const SHIP_DRAFT = 32;

export interface MapEvents {
  onOpen(project: string): void;
  /** The user zoomed out to the whole sea. */
  onLeave(): void;
  onSelect(agentId: string): void;
  onSelectYou(): void;
  onFrame(signs: SignSpots): void;
}

export interface MapView {
  show(state: MapState): void;
  resize(width: number, height: number): void;
  /** CSS pixels at the bottom of the canvas that something else covers. */
  cover(bottom: number): void;
  zoom(direction: 1 | -1, anchor?: Point): void;
  pinch(factor: number, anchor: Point): void;
  settle(): void;
  drag(dx: number, dy: number): void;
  click(point: Point): void;
  /** Whether a click there would do something. */
  isClickable(point: Point): boolean;
  /** @param share - a point of the small map, from 0 to 1 */
  clickSmallMap(share: Point): void;
  destroy(): void;
}

interface Voyage {
  readonly to: Isle;
  readonly route: readonly Point[];
  readonly seconds: number;
  readonly from: View;
  progress: number;
  /** The user took over the camera. */
  isUnwatched: boolean;
}

export interface MapOptions {
  readonly isStill: boolean;
  readonly smallMap: HTMLCanvasElement;
}

export function createMapView(
  app: Application,
  { isStill, smallMap: canvas }: MapOptions,
  events: MapEvents,
): MapView {
  const density = app.renderer.resolution;
  const camera = createCamera();
  const shelf = createTextureShelf();
  const openSea = createWater({ origin: { x: 0, y: 0 }, coast: null, scale: 1, band: 1 });
  const chart = createChartView(shelf);
  const sea = new Archipelago(chart);
  const ship = createShipView(shelf);
  const yourself = createYourView(shelf);
  const world = new Container();
  const { land, sandbars, bridges } = sea.crossingsView;
  world.addChild(openSea.mesh, land, sea.closeUps, sandbars, yourself.sprite);
  world.addChild(chart.container, ship.container, bridges);
  const labels = createLabels(density);
  const smallMap = createSmallMap(canvas);
  app.stage.addChild(world, labels.container);

  /** The island you are on. The ship stays at the last one while you look at the sea. */
  let here: Isle | null = null;
  let harbor: Isle | null = null;
  let voyage: Voyage | null = null;
  let selectedId: string | null = null;
  let jumps = 0;
  /** Until the user moves the map, it keeps the selected agent in view. */
  let isFollowing = false;
  /** What a resize brings back in full, until the user moves the map. */
  let isFramed = true;
  let isHeld = false;
  let elapsed = 0;

  const toSea = ({ x, y }: Point): Point => {
    const { zoom, left, top } = camera.current();
    return { x: (x - left) / zoom, y: (y - top) / zoom };
  };
  const restingView = (): View =>
    here ? camera.islandView(here.frame) : camera.seaView(harbor?.center);

  const showSea = (): void => {
    here = null;
    isFramed = true;
    isFollowing = false;
    endVoyage();
    camera.flyTo(restingView(), FLIGHT_SECONDS);
  };

  const endVoyage = (): void => {
    if (voyage) harbor = voyage.to;
    voyage = null;
  };

  const travelTo = (isle: Isle): void => {
    endVoyage();
    const from = harbor;
    here = isle;
    isFramed = true;
    sea.prepare(isle);
    if (from === null || from === isle || isStill) {
      harbor = isle;
      camera.flyTo(restingView(), FLIGHT_SECONDS);
      return;
    }
    const route = seaRoute(from.mooring, isle.mooring, sea.obstacles);
    const seconds = Math.max(1, Math.min(1.9, 0.9 + lengthOf(route) / 2700));
    voyage = {
      to: isle,
      route,
      seconds,
      from: camera.current(),
      progress: 0,
      isUnwatched: false,
    };
  };

  /** Moves the ship on, with the camera following it to the island. */
  const sail = (seconds: number): Point => {
    const { route, to, from } = voyage!;
    voyage!.progress = Math.min(1, voyage!.progress + seconds / voyage!.seconds);
    const share = easeInOut(voyage!.progress);
    const at = pointAlong(route, share);
    if (!voyage!.isUnwatched) {
      const end = camera.islandView(to.frame);
      const toShip = Math.min(1, share * 3);
      const toIsland = easeInOut(Math.max(0, (share - 0.6) / 0.4));
      const track = blendViews({ ...from, zoom: 1 }, { ...at, zoom: 1 }, toShip);
      const { x, y } = blendViews(track, { ...end, zoom: 1 }, toIsland);
      camera.place({ x, y, zoom: blendViews(from, end, share).zoom });
    }
    if (voyage!.progress === 1) endVoyage();
    return at;
  };

  /** Opens the island the user zoomed into, and leaves it when they zoom out to the sea. */
  const noticeMove = (): void => {
    if (isHeld || voyage || camera.isFlying()) return;
    const { zoom, x, y } = camera.current();
    if (zoom < CHART_ZOOM) {
      if (!here) return;
      here = null;
      isFollowing = false;
      events.onLeave();
    } else if (!here) {
      const isle = sea.isleAt({ x, y });
      if (!isle) return;
      here = isle;
      harbor = isle;
      events.onOpen(isle.project);
    }
  };

  const placeSigns = (isFar: boolean): void => {
    const { zoom, left, top } = camera.current();
    const { width, height } = app.screen;
    const onCanvas = ({ x, y }: Point): Point => ({
      x: Math.round(x * zoom + left),
      y: Math.round(y * zoom + top),
    });
    const isInView = ({ x, y }: Point): boolean => x > 0 && x < width && y > 0 && y < height;

    const projects = new Map<string, Omit<SignedIsland, "project" | "sign">>();
    for (const isle of sea.isles) {
      if (!isFar && isle === here) continue;
      const { center, radius, mooring } = isle;
      const over = onCanvas({ x: center.x, y: center.y - radius.y - (isFar ? 58 : 50) });
      const bottom = Math.max(center.y + radius.y, mooring.y + SHIP_DRAFT);
      const below = onCanvas({ x: center.x, y: bottom });
      if (isInView(over)) projects.set(isle.project, { over, below, reach: radius.x * zoom });
    }
    const { bridges, sandbars } = sea.crossings;
    const crossings = [...bridges, ...sandbars].map(({ from, to, line }) => ({
      from,
      to,
      points: line.map(onCanvas).filter(isInView),
    }));
    const suggestions = new Map<string, readonly Point[]>();
    for (const { from, to, line } of sandbars) {
      const points = PROMPT_SHARES.map((share) => onCanvas(line[Math.floor(line.length * share)]!));
      suggestions.set(suggestionKey(from, to), points.filter(isInView));
    }
    events.onFrame({ projects, crossings, suggestions });
  };

  const tick = (): void => {
    const seconds = Math.min(app.ticker.deltaMS / 1000, LONGEST_FRAME_SECONDS);
    elapsed += seconds;
    const time = isStill ? 0 : elapsed;
    sea.advance(isStill ? Infinity : seconds);

    const shipAt = voyage ? sail(seconds) : (harbor?.mooring ?? null);
    const followed = isFollowing && !voyage && here && memberOf(here, selectedId);
    if (here && followed) {
      const { x, y } = followed.walker.position;
      const feet = { x: here.origin.x + x, y: here.origin.y + y };
      camera.follow(feet, here.frame, isStill ? Infinity : seconds);
    }
    camera.advance(seconds, isStill);
    noticeMove();

    const { zoom, left, top } = camera.current();
    world.scale.set(zoom);
    world.position.set(left, top);
    const chartAlpha = Math.max(0, Math.min(1, (CHART_ZOOM + 0.06 - zoom) / 0.12));
    const corner = toSea({ x: 0, y: 0 });
    const end = toSea({ x: app.screen.width, y: app.screen.height });
    const isAreaInView = (area: Rect): boolean =>
      area.left < end.x && area.top < end.y && area.right > corner.x && area.bottom > corner.y;
    const isInView = ({ picture }: Isle): boolean => isAreaInView(picture);

    // The chart stands in for a close-up that is still being drawn.
    const isComplete = chartAlpha === 1 || sea.prepareInView(isInView, elapsed);
    const isChartBehind = chartAlpha === 0 && !isComplete;
    world.setChildIndex(chart.container, isChartBehind ? 1 : 5);
    chart.container.visible = chartAlpha > 0 || isChartBehind;
    if (chart.container.visible) {
      chart.update(sea.isles, time, zoom * density, isChartBehind ? 1 : chartAlpha);
    }
    for (const layer of [openSea.mesh, land, sea.closeUps, sandbars, bridges]) {
      layer.visible = chartAlpha < 1;
    }
    bridges.alpha = 1 - chartAlpha;
    if (chartAlpha < 1) {
      const pixel = zoom * density;
      openSea.update(time, pixel, 1);
      sea.crossingsView.update(isAreaInView, time, pixel);
      sea.updateCloseUps(isInView, { selectedId, elapsed, isStill, zoom: pixel });
    }
    ship.update(shipAt, seconds, time, chartAlpha);

    // Aboard while the ship sails, and on it over the whole sea.
    yourself.stand(here && !voyage && chartAlpha < 1 ? here : null);

    const isNamed = here !== null && chartAlpha === 0;
    labels.container.visible = isNamed;
    if (here && isNamed) {
      const { origin, layout, look, company } = here;
      const places = look.stage === "bare" ? null : layout.places;
      labels.update(places, company.members, selectedId, yourself.label(), ({ x, y }) => ({
        x: (x + origin.x) * zoom + left,
        y: (y + origin.y) * zoom + top,
      }));
    }
    placeSigns(chartAlpha > 0.5);
    if (here) {
      const radius = { x: (end.x - corner.x) / 2, y: (end.y - corner.y) / 2 };
      const center = { x: corner.x + radius.x, y: corner.y + radius.y };
      smallMap.update({ center, radius }, sea.dots());
    }
    app.ticker.maxFPS = voyage || isHeld || camera.isFlying() ? LIVELY_FPS : CALM_FPS;
  };
  app.ticker.add(tick);

  const showIslands = ({ islands, links }: MapState): void => {
    const chartedLand = sea.show(islands, links);
    const isGone = (isle: Isle | null): boolean => isle !== null && !sea.isles.includes(isle);
    if (voyage && isGone(voyage.to)) voyage = null;
    if (isGone(harbor)) harbor = null;
    if (isGone(here)) {
      here = null;
      isFramed = true;
    }
    const extent = sea.extent();
    if (!chartedLand || !extent) return;
    camera.setSea(extent);
    smallMap.chart(chartedLand, extent);
    if (isFramed && !voyage) camera.place(restingView());
  };

  const agentAt = (point: Point): string | null => {
    const isFar = camera.current().zoom < CHART_ZOOM;
    const at = toSea(point);
    return sea.agentAt(at, isFar) ?? sea.boatAt(at, isFar);
  };
  /** An island to sail to, so not the one you are on. */
  const targetAt = (point: Point): Isle | null => {
    const isle = sea.isleAt(toSea(point));
    return isle && isle !== here ? isle : null;
  };

  const takeOver = (): void => {
    isFollowing = false;
    isFramed = false;
    if (voyage) voyage.isUnwatched = true;
  };

  return {
    show(state) {
      showIslands(state);
      yourself.show(state.you);
      if (state.selectedId !== selectedId || state.jumps !== jumps) {
        selectedId = state.selectedId;
        jumps = state.jumps;
        isFollowing = selectedId !== null;
      }
      if (state.open === (here?.project ?? null)) return;
      const isle = sea.isleOf(state.open);
      if (isle) travelTo(isle);
      else if (state.open === null) showSea();
    },
    resize(width, height) {
      app.renderer.resize(width, height);
      camera.resize(width, height, density);
      if (isFramed && !voyage) camera.place(restingView());
    },
    cover: (bottom) => camera.cover(bottom),
    zoom(direction, anchor) {
      if (direction === 1 && !anchor && !here && harbor) {
        events.onOpen(harbor.project);
        return;
      }
      takeOver();
      camera.step(direction, anchor);
    },
    pinch(factor, anchor) {
      isHeld = true;
      takeOver();
      camera.pinch(factor, anchor);
    },
    settle() {
      isHeld = false;
      camera.settle();
    },
    drag(dx, dy) {
      takeOver();
      camera.drag(dx, dy);
    },
    click(point) {
      if (voyage) {
        endVoyage();
        camera.flyTo(restingView(), FLIGHT_SECONDS);
        return;
      }
      const agentId = agentAt(point);
      if (agentId) {
        events.onSelect(agentId);
        return;
      }
      if (yourself.isAt(toSea(point))) {
        events.onSelectYou();
        return;
      }
      const isle = targetAt(point);
      if (isle) events.onOpen(isle.project);
    },
    isClickable: (point) =>
      agentAt(point) !== null || yourself.isAt(toSea(point)) || targetAt(point) !== null,
    clickSmallMap(share) {
      const isle = sea.isleNear(smallMap.toSea(share));
      if (isle && isle !== here) events.onOpen(isle.project);
    },
    destroy() {
      app.ticker.remove(tick);
      sea.destroy();
      chart.destroy();
      openSea.destroy();
      shelf.destroy();
    },
  };
}

function memberOf({ company }: Isle, agentId: string | null): Member | undefined {
  return company.members.find((m) => m.agent.id === agentId);
}

function easeInOut(share: number): number {
  return share * share * (3 - 2 * share);
}
