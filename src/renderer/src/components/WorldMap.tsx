// A PixiJS canvas showing one project as an island with its agents. It draws what it is
// given and never writes back. Verified live via the stub.

import { useEffect, useRef, useState } from "react";
// The page forbids `unsafe-eval`, so this must load before `Application.init()`.
import "pixi.js/unsafe-eval";
import { Application } from "pixi.js";
import { isUntouched, type TownBuilding } from "../../../core/town.ts";
import { useMapGestures } from "../hooks/use-map-gestures.ts";
import { useNow } from "../hooks/use-now.ts";
import type { IslandModel } from "./world-map/island-scene.ts";
import { LABEL_FONT } from "./world-map/labels.ts";
import { createMapView, type MapView } from "./world-map/map-view.ts";
import styles from "./WorldMap.module.css";

/** "Untouched" is counted in days. */
const TICK_MS = 60_000;

interface WorldMapProps {
  /** `null` while no island is open. */
  building: TownBuilding | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function WorldMap({ building, selectedId, onSelect }: WorldMapProps): JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<MapView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(TICK_MS);
  const model: IslandModel | null = building && {
    project: building.project,
    agents: building.agents,
    isOvergrown: isUntouched(building, now),
    isStormy: building.lastCheck?.ok === false,
  };

  // Events stream in while init() runs, so the view opens on whatever is latest by then.
  const latest = useRef({ model, selectedId });
  useEffect(() => {
    latest.current = { model, selectedId };
    viewRef.current?.show(model, selectedId);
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
        viewRef.current = createMapView(app, isStill);
        fit(app, host, viewRef.current);
        viewRef.current.show(latest.current.model, latest.current.selectedId);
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
  }, []);

  useMapGestures(hostRef, viewRef, onSelect);

  return (
    <div className={styles.host} ref={hostRef}>
      {error ? (
        <div className={styles.error}>The map can&apos;t be drawn: {error}</div>
      ) : (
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
