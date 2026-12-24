// The island map on its canvas: the open island, the camera and the names. Checked by eye.

import { Container, type Application } from "pixi.js";
import { createCamera } from "./camera.ts";
import type { CrewMember } from "./crew.ts";
import type { Point } from "./island/paths.ts";
import { createIslandScene, type IslandModel, type IslandScene } from "./island-scene.ts";
import { createLabels } from "./labels.ts";

/** Longer gaps, such as after the window was hidden, count as this much. */
const LONGEST_FRAME_SECONDS = 0.05;

/** How far a click may miss an agent, in art pixels. */
const CLICK_MARGIN = 4;

export interface MapView {
  /** Shows an island, or the last one as it was for `null`. */
  show(model: IslandModel | null, selectedId: string | null): void;
  resize(width: number, height: number): void;
  zoom(direction: 1 | -1, anchor?: Point): void;
  pinch(factor: number, anchor: Point): void;
  settle(): void;
  drag(dx: number, dy: number): void;
  /** The agent drawn at a point on the canvas. */
  agentAt(point: Point): string | null;
  destroy(): void;
}

export function createMapView(app: Application, isStill: boolean): MapView {
  const density = app.renderer.resolution;
  const camera = createCamera();
  const world = new Container();
  const labels = createLabels(density);
  app.stage.addChild(world, labels.container);

  let scene: IslandScene | null = null;
  let drawn = "";
  let selected: string | null = null;
  /** Until the user moves the map, it keeps the selected agent in view. */
  let isFollowing = false;
  let elapsed = 0;

  const open = (model: IslandModel): void => {
    const wanted = JSON.stringify([model.project, model.isOvergrown]);
    if (scene && drawn === wanted) return;
    scene?.destroy();
    scene = createIslandScene(model.project, model.isOvergrown);
    drawn = wanted;
    world.addChild(scene.container);
    camera.frame(scene.layout);
  };

  const tick = (): void => {
    if (!scene) return;
    const seconds = Math.min(app.ticker.deltaMS / 1000, LONGEST_FRAME_SECONDS);
    elapsed += seconds;
    const followed = isFollowing && scene.members().find((m) => m.agent.id === selected);
    if (followed) camera.follow(followed.feet, isStill ? Infinity : seconds);
    camera.advance(seconds, isStill);
    const { zoom, left, top } = camera.current();
    world.scale.set(zoom);
    world.position.set(left, top);
    scene.update(seconds, elapsed, isStill, zoom * density);
    labels.update(scene.layout, scene.members(), selected, ({ x, y }) => ({
      x: x * zoom + left,
      y: y * zoom + top,
    }));
  };
  app.ticker.add(tick);

  return {
    show(model, selectedId) {
      if (!model) return;
      open(model);
      scene?.show(model, selectedId);
      if (selectedId !== selected) {
        selected = selectedId;
        isFollowing = true;
      }
    },
    resize(width, height) {
      app.renderer.resize(width, height);
      camera.resize(width, height, density);
    },
    zoom: (direction, anchor) => camera.step(direction, anchor),
    pinch: (factor, anchor) => camera.pinch(factor, anchor),
    settle: () => camera.settle(),
    drag(dx, dy) {
      isFollowing = false;
      camera.drag(dx, dy);
    },
    agentAt({ x, y }) {
      const { zoom, left, top } = camera.current();
      const point = { x: (x - left) / zoom, y: (y - top) / zoom };
      const hits = (scene?.members() ?? []).filter((m) => isOn(m, point));
      return hits.sort((a, b) => b.feet.y - a.feet.y)[0]?.agent.id ?? null;
    },
    destroy() {
      app.ticker.remove(tick);
      scene?.destroy();
      scene = null;
    },
  };
}

function isOn({ feet, height }: CrewMember, { x, y }: Point): boolean {
  return (
    Math.abs(x - feet.x) < 8 + CLICK_MARGIN &&
    y < feet.y + CLICK_MARGIN &&
    y > feet.y - height - CLICK_MARGIN
  );
}
