// A PixiJS canvas showing every project as an island in one sea, with a sign over each. It
// draws what it is given and reports what the user points at. Verified live via the stub.

import {
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
// The page forbids `unsafe-eval`, so this must load before `Application.init()`.
import "pixi.js/unsafe-eval";
import { Application } from "pixi.js";
import { SUGGESTIONS_SHOWN, type TownLinks } from "../../../core/links.ts";
import { isUntouched, isUnused, type TownBuilding } from "../../../core/town.ts";
import type { Unpushed } from "../../../core/unpushed.ts";
import type { You } from "../../../core/you.ts";
import { cx } from "../cx.ts";
import { useMapGestures } from "../hooks/use-map-gestures.ts";
import { useNow } from "../hooks/use-now.ts";
import { IslandSigns } from "./IslandSigns.tsx";
import { LinkPrompts } from "./LinkPrompts.tsx";
import type { Stage } from "./world-map/island/look.ts";
import { LABEL_FONT } from "./world-map/labels.ts";
import type { Point, Rect } from "./world-map/island/paths.ts";
import { boxAbove, clearSpot, type Room, type Size } from "./world-map/links/clear-spot.ts";
import { signPlaces } from "./world-map/links/sign-places.ts";
import {
  createMapView,
  type MapState,
  type MapView,
  type SignSpots,
} from "./world-map/map-view.ts";
import styles from "./WorldMap.module.css";

/** "Untouched" is counted in days. */
const TICK_MS = 60_000;

/** How far each arrow key drags the map: the land moves the other way. CSS pixels. */
const ARROW_STEPS: Readonly<Partial<Record<string, readonly [dx: number, dy: number]>>> = {
  ArrowLeft: [80, 0],
  ArrowRight: [-80, 0],
  ArrowUp: [0, 80],
  ArrowDown: [0, -80],
};

interface WorldMapProps {
  buildings: readonly TownBuilding[];
  /** The agents whose work is ready to review. */
  ready: ReadonlySet<string>;
  unpushed: Unpushed;
  links: TownLinks;
  /** The project whose island you are on, or `null` for the whole sea. */
  open: string | null;
  selectedId: string | null;
  jumps: MapState["jumps"];
  you: You | null;
  /** What lies over the map's corner, for the signs to keep clear of. */
  cornerRef: RefObject<HTMLElement>;
  /** CSS pixels at the bottom that something else covers. */
  covered: number;
  onSelect: (id: string) => void;
  onSelectYou: () => void;
  onEnter: (project: string) => void;
  onLeave: () => void;
  onJoin: (a: string, b: string) => void;
  onSeparate: (a: string, b: string) => void;
}

export function WorldMap({
  buildings,
  ready,
  unpushed,
  links,
  open,
  selectedId,
  jumps,
  you,
  cornerRef,
  covered,
  onSelect,
  onSelectYou,
  onEnter,
  onLeave,
  onJoin,
  onSeparate,
}: WorldMapProps): JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null);
  const smallMapRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<MapView | null>(null);
  const [signs] = useState(() => new Map<string, HTMLElement>());
  const [error, setError] = useState<string | null>(null);
  const now = useNow(TICK_MS);
  const islands = buildings.flatMap((b) =>
    b.berth === null
      ? []
      : [
          {
            look: { project: b.project, size: b.size, stage: stageOf(b, now) },
            berth: b.berth,
            agents: b.agents,
            ready,
            unpushed: unpushed[b.project] ?? 0,
            isStormy: b.lastCheck?.ok === false,
          },
        ],
  );
  const suggested = links.suggested.slice(0, SUGGESTIONS_SHOWN);
  const state: MapState = {
    islands,
    links: { ...links, suggested },
    open,
    selectedId,
    jumps,
    you,
  };

  // Events stream in while init() runs, so the view opens on whatever is latest by then.
  const latest = useRef({ state, covered, onSelect, onSelectYou, onEnter, onLeave });
  useEffect(() => {
    latest.current = { state, covered, onSelect, onSelectYou, onEnter, onLeave };
    viewRef.current?.cover(covered);
    viewRef.current?.show(state);
  });

  // init() is async; a fast unmount (StrictMode, HMR) can clean up first, and destroy()
  // throws before init resolves.
  useEffect(() => {
    const host = hostRef.current;
    const smallMap = smallMapRef.current;
    if (!host || !smallMap) return;
    let isDisposed = false;
    let isInitialised = false;
    const app = new Application();
    const watcher = new ResizeObserver(() => fit(app, host, viewRef.current));

    void Promise.all([
      app.init({
        width: 1,
        height: 1,
        background: 0x2f86a8,
        // The water is a WebGL shader, so no other renderer will do.
        preference: ["webgl"],
        resolution: window.devicePixelRatio,
        autoDensity: true,
      }),
      // Drawn text keeps the font it was first drawn with.
      document.fonts.load(`16px "${LABEL_FONT}"`),
    ])
      .then(() => {
        isInitialised = true;
        if (isDisposed) {
          app.destroy(true, { children: true });
          return;
        }
        host.prepend(app.canvas);
        const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        viewRef.current = createMapView(
          app,
          { isStill, smallMap },
          {
            onOpen: (project) => latest.current.onEnter(project),
            onLeave: () => latest.current.onLeave(),
            onSelect: (id) => latest.current.onSelect(id),
            onSelectYou: () => latest.current.onSelectYou(),
            onFrame: (spots) => {
              const inTheWay = [...Array.from(cornerRef.current?.children ?? []), smallMap].flatMap(
                (e) => boxIn(host, e),
              );
              const canvas = { width: host.clientWidth, height: host.clientHeight };
              placeSigns(signs, spots, { canvas, taken: inTheWay });
            },
          },
        );
        fit(app, host, viewRef.current);
        viewRef.current.cover(latest.current.covered);
        viewRef.current.show(latest.current.state);
        watcher.observe(host);
      })
      .catch((err: unknown) => {
        console.error("[WorldMap] Pixi init failed", err);
        if (!isDisposed) setError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      isDisposed = true;
      watcher.disconnect();
      viewRef.current?.destroy();
      viewRef.current = null;
      if (isInitialised) app.destroy(true, { children: true });
    };
  }, [signs, cornerRef]);

  useMapGestures(hostRef, viewRef);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    const view = viewRef.current;
    if (!view || e.target !== e.currentTarget) return;
    const step = ARROW_STEPS[e.key];
    if (step) view.drag(...step);
    else if (e.key === "+" || e.key === "=") view.zoom(1);
    else if (e.key === "-") view.zoom(-1);
    else return;
    e.preventDefault();
  };

  return (
    <div
      className={cx(styles.host, error !== null && styles.broken)}
      ref={hostRef}
      tabIndex={0}
      role="group"
      aria-label="Map"
      style={{ "--covered": `${covered}px` } as CSSProperties}
      onKeyDown={onKeyDown}
    >
      {error && <p className={styles.error}>The map can&apos;t be drawn: {error}</p>}
      <IslandSigns
        buildings={buildings}
        now={now}
        isList={error !== null}
        elements={signs}
        onEnter={onEnter}
      />
      {error === null && (
        <LinkPrompts
          suggested={suggested}
          labelOf={(project) => buildings.find((b) => b.project === project)?.label ?? project}
          elements={signs}
          onJoin={onJoin}
          onSeparate={onSeparate}
        />
      )}
      {/* The task list and the signs lead to the same islands from the keyboard. */}
      <button
        className={styles.smallMap}
        tabIndex={-1}
        aria-hidden
        hidden={open === null || error !== null}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          viewRef.current?.clickSmallMap({
            x: (e.clientX - box.left) / box.width,
            y: (e.clientY - box.top) / box.height,
          });
        }}
      >
        <canvas ref={smallMapRef} width={214} height={133} />
      </button>
      {!error && (
        <div className={styles.zoom}>
          <button aria-label="Zoom in" onClick={() => viewRef.current?.zoom(1)}>
            +
          </button>
          <button aria-label="Zoom out" onClick={() => viewRef.current?.zoom(-1)}>
            −
          </button>
        </div>
      )}
    </div>
  );
}

function stageOf(building: TownBuilding, now: number): Stage {
  if (isUnused(building)) return "bare";
  return isUntouched(building, now) ? "overgrown" : "tended";
}

/** Matches the canvas to its box, and rests while the box is hidden. */
function fit(app: Application, host: HTMLElement, view: MapView | null): void {
  const { clientWidth, clientHeight } = host;
  if (clientWidth === 0 || clientHeight === 0) {
    app.ticker.stop();
    return;
  }
  view?.resize(clientWidth, clientHeight);
  app.ticker.start();
}

/** Where an element lies in the map, or nothing while it isn't shown. */
function boxIn(host: HTMLElement, element: Element): Rect[] {
  const box = element.getBoundingClientRect();
  if (box.width === 0) return [];
  const { left, top } = host.getBoundingClientRect();
  return [
    {
      left: box.left - left,
      top: box.top - top,
      right: box.right - left,
      bottom: box.bottom - top,
    },
  ];
}

/**
 * Runs every frame, so it moves the signs without rendering React. A sign with no free place
 * waits until the user moves the map or zooms in; the Projects list has the suggestions too.
 */
function placeSigns(
  elements: ReadonlyMap<string, HTMLElement>,
  spots: SignSpots,
  { canvas, taken: inTheWay }: Room,
): void {
  const taken = [...inTheWay];
  const place = (element: HTMLElement, spot: Point | null): void => {
    if (spot) taken.push(boxAbove(spot, sizeOf(element)));
    const transform = spot ? `translate(${spot.x}px, ${spot.y}px) translate(-50%, -100%)` : "";
    if (element.style.transform === transform) return;
    element.style.transform = transform;
    element.style.visibility = spot ? "visible" : "hidden";
  };
  const islands = [...spots.projects].flatMap(([project, spot]) => {
    const element = elements.get(project);
    return element ? [{ ...spot, project, sign: sizeOf(element) }] : [];
  });
  const places = signPlaces(islands, spots.crossings, { canvas, taken: inTheWay });
  for (const [key, element] of elements) {
    if (!spots.suggestions.has(key)) place(element, places.get(key) ?? null);
  }
  for (const [key, points] of spots.suggestions) {
    const element = elements.get(key);
    if (element) place(element, clearSpot(points, sizeOf(element), { canvas, taken }));
  }
}

function sizeOf(element: HTMLElement): Size {
  return { width: element.offsetWidth, height: element.offsetHeight };
}
