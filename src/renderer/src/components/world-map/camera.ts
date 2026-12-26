import type { Point } from "./island/paths.ts";
import { CHART_SCALE } from "./sea/chart-soil.ts";

/** Close-up zooms, in CSS pixels to one art pixel. */
const ZOOM_LEVELS = [1, 1.5, 2, 3, 4, 5];
const MAX_ZOOM = 6;
/** Zooms below this show the chart. */
export const CHART_ZOOM = 0.8;
/** The size of a chart pixel, in CSS pixels. It always covers whole screen pixels. */
const SMALLEST_CHART_PIXEL = 1.5;
const LARGEST_CHART_PIXEL = 5;
/** Letting a bit of coast run off the canvas beats dropping to a much smaller zoom. */
const FIT_TOLERANCE = 1.12;
const STEP_SECONDS = 0.35;
/** The share of the way covered each second grows with this. */
const FOLLOW_RATE = 5;

export interface View extends Point {
  /** CSS pixels to one art pixel. */
  readonly zoom: number;
}

export interface Extent {
  readonly center: Point;
  readonly radius: Point;
}

export interface Camera {
  /** Tells the camera the canvas size in CSS pixels, and how many screen pixels each one has. */
  resize(width: number, height: number, density: number): void;
  /** CSS pixels at the bottom that something else covers. The picture stays where it is. */
  cover(bottom: number): void;
  /** Tells the camera what there is to see. It never leaves this. */
  setSea(sea: Extent): void;
  /** All of the sea, or as much as fits around a point. */
  seaView(around?: Point): View;
  islandView(island: Extent): View;
  place(view: View): void;
  flyTo(view: View, seconds: number): void;
  /** One zoom level in (1) or out (-1), keeping the point at `anchor` still. */
  step(direction: 1 | -1, anchor?: Point): void;
  /** Zooms freely by a factor; `settle` then rests it on whole pixels. */
  pinch(factor: number, anchor: Point): void;
  settle(): void;
  /** Moves the picture by CSS pixels. */
  drag(dx: number, dy: number): void;
  /** Drifts towards a point on an island, but no further than its shores. */
  follow(point: Point, island: Extent, seconds: number): void;
  advance(seconds: number, isStill: boolean): void;
  isFlying(): boolean;
  /** The view, moved to whole screen pixels so the art never shimmers. */
  current(): View & { readonly left: number; readonly top: number };
}

const clamp = (value: number, low: number, high: number): number =>
  low > high ? (low + high) / 2 : Math.max(low, Math.min(high, value));

/** Between two views, with the zoom changing evenly to the eye. */
export function blendViews(from: View, to: View, share: number): View {
  return {
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
    zoom: from.zoom * (to.zoom / from.zoom) ** share,
  };
}

export function createCamera(): Camera {
  let canvas = { width: 1, height: 1, density: 1 };
  let covered = 0;
  let sea: Extent = { center: { x: 0, y: 0 }, radius: { x: 1, y: 1 } };
  let view: View = { x: 0, y: 0, zoom: 1 };
  let flight: { from: View; to: View; seconds: number; progress: number } | null = null;

  const onWholePixels = (zoom: number): number =>
    Math.max(1, Math.round(zoom * canvas.density)) / canvas.density;

  const seaZoom = (): number => {
    const room = Math.min(canvas.width / sea.radius.x, canvas.height / sea.radius.y) / 2;
    const pixel = Math.floor(room * CHART_SCALE * canvas.density + 0.04);
    const largest = Math.floor(LARGEST_CHART_PIXEL * canvas.density);
    const smallest = Math.ceil(SMALLEST_CHART_PIXEL * canvas.density);
    return clamp(pixel, smallest, largest) / canvas.density / CHART_SCALE;
  };

  const openHeight = (): number => Math.max(1, canvas.height - covered);

  const levels = (): [number, ...number[]] => [
    seaZoom(),
    ...new Set(ZOOM_LEVELS.map(onWholePixels)),
  ];

  const within = ({ x, y, zoom }: View, { center, radius } = sea): View => {
    const roomX = Math.max(0, radius.x - canvas.width / zoom / 2);
    const roomY = Math.max(0, radius.y - openHeight() / zoom / 2);
    return {
      x: clamp(x, center.x - roomX, center.x + roomX),
      y: clamp(y, center.y - roomY, center.y + roomY),
      zoom,
    };
  };

  const zoomedAt = (zoom: number, anchor: Point): View => {
    const dx = anchor.x - canvas.width / 2;
    const dy = anchor.y - openHeight() / 2;
    return within({
      x: view.x + dx / view.zoom - dx / zoom,
      y: view.y + dy / view.zoom - dy / zoom,
      zoom,
    });
  };

  const middle = (): Point => ({ x: canvas.width / 2, y: openHeight() / 2 });

  const flyTo = (to: View, seconds: number): void => {
    flight = { from: view, to, seconds, progress: 0 };
  };

  const nearestLevel = (zoom: number): number => {
    const gaps = levels().map((z) => Math.abs(Math.log(z / zoom)));
    return gaps.indexOf(Math.min(...gaps));
  };

  return {
    resize(width, height, density) {
      canvas = { width, height, density };
      flight = null;
      const zoom = levels()[nearestLevel(view.zoom)] ?? view.zoom;
      view = within({ ...view, zoom });
    },
    cover(bottom) {
      const shift = (covered - bottom) / 2;
      const moved = (v: View): View => ({ ...v, y: v.y + shift / v.zoom });
      covered = bottom;
      view = moved(view);
      if (flight) flight = { ...flight, from: moved(flight.from) };
    },
    setSea(next) {
      sea = next;
    },
    seaView: (around = sea.center) => within({ ...around, zoom: seaZoom() }),
    islandView({ center, radius }) {
      const room = Math.min(canvas.width / (radius.x * 2.05), canvas.height / (radius.y * 2.15));
      const [, ...close] = levels();
      const zoom = close.filter((z) => z <= room * FIT_TOLERANCE).at(-1) ?? close[0] ?? 1;
      return within({ ...center, zoom });
    },
    place(next) {
      flight = null;
      view = next;
    },
    flyTo,
    step(direction, anchor = middle()) {
      const all = levels();
      const index = nearestLevel(flight?.to.zoom ?? view.zoom) + direction;
      const zoom = all[Math.max(0, Math.min(all.length - 1, index))];
      if (zoom !== undefined) flyTo(zoomedAt(zoom, anchor), STEP_SECONDS);
    },
    pinch(factor, anchor) {
      flight = null;
      view = zoomedAt(clamp(view.zoom * factor, seaZoom(), MAX_ZOOM), anchor);
    },
    settle() {
      const zoom = levels()[nearestLevel(view.zoom)];
      if (zoom !== undefined) flyTo(zoomedAt(zoom, middle()), STEP_SECONDS);
    },
    drag(dx, dy) {
      flight = null;
      view = within({ ...view, x: view.x - dx / view.zoom, y: view.y - dy / view.zoom });
    },
    follow(point, island, seconds) {
      if (flight) return;
      const share = 1 - Math.exp(-seconds * FOLLOW_RATE);
      view = blendViews(view, within({ ...point, zoom: view.zoom }, island), share);
    },
    advance(seconds, isStill) {
      if (!flight) return;
      const progress = isStill ? 1 : Math.min(1, flight.progress + seconds / flight.seconds);
      view = blendViews(flight.from, flight.to, progress * progress * (3 - 2 * progress));
      flight = progress < 1 ? { ...flight, progress } : null;
    },
    isFlying: () => flight !== null,
    current() {
      const { width, density } = canvas;
      const snap = (value: number): number => Math.round(value * density) / density;
      return {
        ...view,
        left: snap(width / 2 - view.x * view.zoom),
        top: snap(openHeight() / 2 - view.y * view.zoom),
      };
    },
  };
}
