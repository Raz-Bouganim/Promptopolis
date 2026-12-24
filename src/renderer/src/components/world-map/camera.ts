import type { Point } from "./island/paths.ts";

/** Whole-pixel zooms offered above the one that fits the island. */
const ZOOM_LEVELS = [1, 1.5, 2, 3, 4, 5];
const MAX_ZOOM = 6;
/** Letting a bit of coast run off the canvas beats dropping to a much smaller zoom. */
const FIT_TOLERANCE = 1.12;
const GLIDE_SECONDS = 0.35;
/** The share of the way covered each second grows with this. */
const FOLLOW_RATE = 5;

interface View extends Point {
  readonly zoom: number;
}

export interface Subject {
  readonly center: Point;
  readonly radius: Point;
}

export interface Camera {
  /** Tells the camera the canvas size in CSS pixels, and how many screen pixels each one has. */
  resize(width: number, height: number, density: number): void;
  /** Shows a whole island. */
  frame(subject: Subject): void;
  /** One zoom level in (1) or out (-1), keeping the point at `anchor` still. */
  step(direction: 1 | -1, anchor?: Point): void;
  /** Zooms freely by a factor; `settle` then rests it on whole pixels. */
  pinch(factor: number, anchor: Point): void;
  settle(): void;
  /** Moves the picture by CSS pixels. */
  drag(dx: number, dy: number): void;
  /** Drifts towards a point, as far as the zoom leaves room to move. */
  follow(point: Point, seconds: number): void;
  advance(seconds: number, isStill: boolean): void;
  /** The view, moved to whole screen pixels so the art never shimmers. */
  current(): View & { readonly left: number; readonly top: number };
}

const clamp = (value: number, low: number, high: number): number =>
  low > high ? (low + high) / 2 : Math.max(low, Math.min(high, value));

export function createCamera(): Camera {
  let canvas = { width: 1, height: 1, density: 1 };
  let subject: Subject = { center: { x: 0, y: 0 }, radius: { x: 1, y: 1 } };
  let view: View = { x: 0, y: 0, zoom: 1 };
  let glide: { from: View; to: View; progress: number } | null = null;

  const onWholePixels = (zoom: number): number =>
    Math.max(1, Math.round(zoom * canvas.density)) / canvas.density;

  const fitZoom = (): number => {
    const room = Math.min(
      canvas.width / (subject.radius.x * 2.05),
      canvas.height / (subject.radius.y * 2.15),
    );
    return Math.max(1, Math.floor(room * FIT_TOLERANCE * canvas.density)) / canvas.density;
  };

  const levels = (): number[] => {
    const fit = fitZoom();
    return [fit, ...new Set(ZOOM_LEVELS.map(onWholePixels).filter((z) => z > fit))];
  };

  const within = ({ x, y, zoom }: View): View => {
    const { center, radius } = subject;
    const roomX = Math.max(0, radius.x * 1.25 - canvas.width / zoom / 2);
    const roomY = Math.max(0, radius.y * 1.35 - canvas.height / zoom / 2);
    return {
      x: clamp(x, center.x - roomX, center.x + roomX),
      y: clamp(y, center.y - roomY, center.y + roomY),
      zoom,
    };
  };

  const zoomedAt = (zoom: number, anchor: Point): View => {
    const dx = anchor.x - canvas.width / 2;
    const dy = anchor.y - canvas.height / 2;
    return within({
      x: view.x + dx / view.zoom - dx / zoom,
      y: view.y + dy / view.zoom - dy / zoom,
      zoom,
    });
  };

  const middle = (): Point => ({ x: canvas.width / 2, y: canvas.height / 2 });

  const glideTo = (to: View): void => {
    glide = { from: view, to, progress: 0 };
  };

  const nearestLevel = (zoom: number): number => {
    const all = levels();
    const gaps = all.map((z) => Math.abs(Math.log(z / zoom)));
    return gaps.indexOf(Math.min(...gaps));
  };

  return {
    resize(width, height, density) {
      const wasWhole = view.zoom <= fitZoom();
      canvas = { width, height, density };
      glide = null;
      view = within({ ...view, zoom: wasWhole ? fitZoom() : onWholePixels(view.zoom) });
    },
    frame(next) {
      subject = next;
      glide = null;
      view = { ...next.center, zoom: fitZoom() };
    },
    step(direction, anchor = middle()) {
      const all = levels();
      const index = nearestLevel(glide?.to.zoom ?? view.zoom) + direction;
      const zoom = all[Math.max(0, Math.min(all.length - 1, index))];
      if (zoom !== undefined) glideTo(zoomedAt(zoom, anchor));
    },
    pinch(factor, anchor) {
      glide = null;
      view = zoomedAt(clamp(view.zoom * factor, fitZoom(), MAX_ZOOM), anchor);
    },
    settle() {
      const zoom = levels()[nearestLevel(view.zoom)];
      if (zoom !== undefined) glideTo(zoomedAt(zoom, middle()));
    },
    drag(dx, dy) {
      glide = null;
      view = within({ ...view, x: view.x - dx / view.zoom, y: view.y - dy / view.zoom });
    },
    follow(point, seconds) {
      if (glide) return;
      const share = 1 - Math.exp(-seconds * FOLLOW_RATE);
      const to = within({ ...point, zoom: view.zoom });
      view = {
        x: view.x + (to.x - view.x) * share,
        y: view.y + (to.y - view.y) * share,
        zoom: view.zoom,
      };
    },
    advance(seconds, isStill) {
      if (!glide) return;
      const progress = isStill ? 1 : Math.min(1, glide.progress + seconds / GLIDE_SECONDS);
      const share = progress * progress * (3 - 2 * progress);
      const { from, to } = glide;
      view = {
        x: from.x + (to.x - from.x) * share,
        y: from.y + (to.y - from.y) * share,
        zoom: from.zoom * (to.zoom / from.zoom) ** share,
      };
      glide = progress < 1 ? { from, to, progress } : null;
    },
    current() {
      const { width, height, density } = canvas;
      const snap = (value: number): number => Math.round(value * density) / density;
      return {
        ...view,
        left: snap(width / 2 - view.x * view.zoom),
        top: snap(height / 2 - view.y * view.zoom),
      };
    },
  };
}
