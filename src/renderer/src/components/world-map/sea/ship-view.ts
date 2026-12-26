// The ship: it lies at the island you are on. Checked by eye.

import { Container, Graphics, Sprite } from "pixi.js";
import { miniShip } from "../art/minis.ts";
import { ship } from "../art/ship.ts";
import type { Point } from "../island/paths.ts";
import type { TextureShelf } from "../textures.ts";
import { CHART_SCALE } from "./chart-soil.ts";

const FOAM = 0xfffaea;
const WAKE_SECONDS = 1;
/** Art pixels between two ripples of the wake. */
const WAKE_GAP = 45;

export interface ShipView {
  readonly container: Container;
  /** @param at - the ship's waterline in the sea, or `null` while you have been nowhere */
  update(at: Point | null, seconds: number, elapsed: number, chartAlpha: number): void;
}

export function createShipView(shelf: TextureShelf): ShipView {
  const large = new Sprite(shelf.textureOf(ship()));
  large.anchor.set(0.5, 0.93);
  const small = new Sprite(shelf.textureOf(miniShip()));
  small.anchor.set(0.5, 0.9);
  small.scale.set(CHART_SCALE);
  const foam = new Graphics();
  const container = new Container();
  container.addChild(foam, large, small);

  let last: Point | null = null;
  let isHeadingLeft = false;
  let wake: { at: Point; age: number }[] = [];

  return {
    container,
    update(at, seconds, elapsed, chartAlpha) {
      container.visible = at !== null;
      if (!at) return;
      if (last && Math.abs(at.x - last.x) > 0.5) isHeadingLeft = at.x < last.x;
      const isMoving = last !== null && Math.hypot(at.x - last.x, at.y - last.y) > 0.5;
      last = at;

      wake = wake.map((w) => ({ ...w, age: w.age + seconds })).filter((w) => w.age < WAKE_SECONDS);
      const latest = wake.at(-1)?.at;
      const gap = latest ? Math.hypot(at.x - latest.x, at.y - latest.y) : Infinity;
      if (isMoving && gap > WAKE_GAP) wake.push({ at, age: 0 });

      const unit = chartAlpha > 0.5 ? CHART_SCALE : 1;
      const snap = (value: number): number => Math.round(value / unit) * unit;
      const bob = (Math.floor(elapsed * 1.5) % 2) * unit;
      foam.clear();
      for (const { at: spot, age } of wake) {
        const spread = snap(5 + age * 22);
        const length = unit === 1 ? 4 : unit;
        foam.rect(snap(spot.x) - spread - length, snap(spot.y), length, unit);
        foam.rect(snap(spot.x) + spread, snap(spot.y), length, unit);
      }
      foam.fill(FOAM);

      large.alpha = 1 - chartAlpha;
      small.alpha = chartAlpha;
      const flip = isHeadingLeft ? -1 : 1;
      large.scale.x = flip;
      small.scale.x = flip * CHART_SCALE;
      large.position.set(Math.round(at.x), Math.round(at.y) + bob);
      small.position.set(snap(at.x), snap(at.y) + bob);
    },
  };
}
