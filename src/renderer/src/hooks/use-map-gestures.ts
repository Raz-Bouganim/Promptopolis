import { useEffect, type RefObject } from "react";
import type { MapView } from "../components/world-map/map-view.ts";

/** A press that moves less than this is a click. CSS pixels. */
const DRAG_THRESHOLD = 5;
/** A wheel notch jumps at least this far; a trackpad moves in smaller steps. */
const WHEEL_NOTCH = 60;
const WHEEL_REST_MS = 170;
const LINE_HEIGHT = 33;

/** Drag to move, wheel or pinch to zoom, click an agent to select it. */
export function useMapGestures(
  hostRef: RefObject<HTMLElement>,
  viewRef: RefObject<MapView | null>,
  onSelect: (agentId: string) => void,
): void {
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let press: { x: number; y: number; moved: number } | null = null;
    let lastNotch = 0;
    let settling: ReturnType<typeof setTimeout> | undefined;

    const pointOf = (e: MouseEvent): { x: number; y: number } => {
      const box = host.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };

    const onPointerDown = (e: PointerEvent): void => {
      if (e.button !== 0 || (e.target instanceof Element && e.target.closest("button"))) return;
      press = { ...pointOf(e), moved: 0 };
      host.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent): void => {
      const point = pointOf(e);
      if (!press) {
        host.style.cursor = viewRef.current?.agentAt(point) ? "pointer" : "";
        return;
      }
      const dx = point.x - press.x;
      const dy = point.y - press.y;
      const moved = press.moved + Math.hypot(dx, dy);
      press = { ...point, moved };
      if (moved > DRAG_THRESHOLD) viewRef.current?.drag(dx, dy);
    };
    const onPointerUp = (e: PointerEvent): void => {
      const agentId =
        press && press.moved <= DRAG_THRESHOLD ? viewRef.current?.agentAt(pointOf(e)) : null;
      press = null;
      if (agentId) onSelect(agentId);
    };
    const onPointerCancel = (): void => {
      press = null;
    };
    const onWheel = (e: WheelEvent): void => {
      const view = viewRef.current;
      if (!view) return;
      e.preventDefault();
      const distance = e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE_HEIGHT : 1);
      if (Math.abs(distance) >= WHEEL_NOTCH && !e.ctrlKey) {
        if (e.timeStamp - lastNotch < WHEEL_REST_MS) return;
        lastNotch = e.timeStamp;
        view.zoom(distance < 0 ? 1 : -1, pointOf(e));
        return;
      }
      // The browser reports a trackpad pinch as a wheel with ctrl held.
      view.pinch(Math.exp(-distance * (e.ctrlKey ? 0.012 : 0.0045)), pointOf(e));
      clearTimeout(settling);
      settling = setTimeout(() => viewRef.current?.settle(), WHEEL_REST_MS);
    };

    host.addEventListener("pointerdown", onPointerDown);
    host.addEventListener("pointermove", onPointerMove);
    host.addEventListener("pointerup", onPointerUp);
    host.addEventListener("pointercancel", onPointerCancel);
    host.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      clearTimeout(settling);
      host.removeEventListener("pointerdown", onPointerDown);
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerup", onPointerUp);
      host.removeEventListener("pointercancel", onPointerCancel);
      host.removeEventListener("wheel", onWheel);
    };
  }, [hostRef, viewRef, onSelect]);
}
