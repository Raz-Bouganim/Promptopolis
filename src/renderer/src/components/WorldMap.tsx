// A PixiJS canvas showing every project as an island in one sea, with a sign over each. It
// draws what it is given and reports what the user points at. Verified live via the stub.

import { useEffect, useRef, useState } from "react";
// The page forbids `unsafe-eval`, so this must load before `Application.init()`.
import "pixi.js/unsafe-eval";
import { Application } from "pixi.js";
import { isUntouched, type TownBuilding } from "../../../core/town.ts";
import { cx } from "../cx.ts";
import { useMapGestures } from "../hooks/use-map-gestures.ts";
import { useNow } from "../hooks/use-now.ts";
import { IslandSigns } from "./IslandSigns.tsx";
import { LABEL_FONT } from "./world-map/labels.ts";
import {
  createMapView,
  type MapState,
  type MapView,
  type SignSpots,
} from "./world-map/map-view.ts";
import styles from "./WorldMap.module.css";

/** "Untouched" is counted in days. */
const TICK_MS = 60_000;

interface WorldMapProps {
  buildings: readonly TownBuilding[];
  /** The project whose island you are on, or `null` for the whole sea. */
  open: string | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onEnter: (project: string) => void;
  onLeave: () => void;
}

export function WorldMap({
  buildings,
  open,
  selectedId,
  onSelect,
  onEnter,
  onLeave,
}: WorldMapProps): JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<MapView | null>(null);
  const [signs] = useState(() => new Map<string, HTMLElement>());
  const [error, setError] = useState<string | null>(null);
  const now = useNow(TICK_MS);
  const islands = buildings.flatMap((b) =>
    b.berth === null
      ? []
      : [
          {
            project: b.project,
            berth: b.berth,
            agents: b.agents,
            isOvergrown: isUntouched(b, now),
            isStormy: b.lastCheck?.ok === false,
          },
        ],
  );
  const state: MapState = { islands, open, selectedId };

  // Events stream in while init() runs, so the view opens on whatever is latest by then.
  const latest = useRef({ state, onSelect, onEnter, onLeave });
  useEffect(() => {
    latest.current = { state, onSelect, onEnter, onLeave };
    viewRef.current?.show(state);
  });

  // init() is async; a fast unmount (StrictMode, HMR) can clean up first, and destroy()
  // throws before init resolves.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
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
        viewRef.current = createMapView(app, isStill, {
          onOpen: (project) => latest.current.onEnter(project),
          onLeave: () => latest.current.onLeave(),
          onSelect: (id) => latest.current.onSelect(id),
          onFrame: (spots) => placeSigns(signs, spots),
        });
        fit(app, host, viewRef.current);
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
  }, [signs]);

  useMapGestures(hostRef, viewRef);

  return (
    <div className={cx(styles.host, error !== null && styles.broken)} ref={hostRef}>
      {error && <p className={styles.error}>The map can&apos;t be drawn: {error}</p>}
      <IslandSigns
        buildings={buildings}
        now={now}
        isList={error !== null}
        elements={signs}
        onEnter={onEnter}
      />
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

/** Runs every frame, so it moves the signs without rendering React. */
function placeSigns(signs: ReadonlyMap<string, HTMLElement>, spots: SignSpots): void {
  for (const [project, sign] of signs) {
    const spot = spots.get(project);
    const place = spot ? `translate(${spot.x}px, ${spot.y}px) translate(-50%, -100%)` : "";
    if (sign.style.transform === place) continue;
    sign.style.transform = place;
    sign.style.visibility = place ? "visible" : "hidden";
  }
}
