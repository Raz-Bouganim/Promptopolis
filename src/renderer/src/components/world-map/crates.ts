// Crates at the harbor, one for each commit that waits to be pushed. Checked by eye.

import { Container, Sprite } from "pixi.js";
import { crate } from "./art/props.ts";
import type { Point } from "./island/paths.ts";
import type { TextureShelf } from "./textures.ts";

/** Where each crate stands from the harbor, in the order they pile up. */
const PILE: readonly (Point & { readonly raised: number })[] = [
  { x: 17, y: 17, raised: 0 },
  { x: 32, y: 17, raised: 0 },
  { x: 24, y: 17, raised: 11 },
  { x: 47, y: 17, raised: 0 },
  { x: 39, y: 17, raised: 11 },
  { x: 32, y: 17, raised: 22 },
];

export interface Crates {
  readonly container: Container;
  /** Shows a full pile for any larger number. */
  update(count: number): void;
}

export function createCrates(harbor: Point, shelf: TextureShelf): Crates {
  const container = new Container({ zIndex: harbor.y + 17 });
  container.position.set(harbor.x, harbor.y);
  const texture = shelf.textureOf(crate());
  const crates = PILE.map(({ x, y, raised }) => {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5, 1);
    sprite.position.set(x, y + 2 - raised);
    container.addChild(sprite);
    return sprite;
  });
  return {
    container,
    update(count) {
      crates.forEach((sprite, i) => {
        sprite.visible = i < count;
      });
    },
  };
}
