// The user's character, at the pier of the open island. Checked by eye.

import { Sprite } from "pixi.js";
import type { You } from "../../../../core/you.ts";
import { person, PERSON_HEIGHT, PERSON_WIDTH, yourLook } from "./art/people.ts";
import { pierOf } from "./island/terrain.ts";
import type { Point } from "./island/paths.ts";
import type { Isle } from "./isle.ts";
import type { NameTag } from "./labels.ts";
import type { TextureShelf } from "./textures.ts";

/** Beside the land end of the pier, clear of the path to it. */
const BESIDE_PIER: Point = { x: -18, y: -18 };

export interface YourView {
  readonly sprite: Sprite;
  show(you: You | null): void;
  /** @param isle - `null` while you are aboard */
  stand(isle: Isle | null): void;
  /** `null` while you can't be seen. */
  label(): NameTag | null;
  /** @param at - a point in the sea */
  isAt(at: Point): boolean;
}

export function createYourView(shelf: TextureShelf): YourView {
  const sprite = new Sprite({ visible: false });
  sprite.anchor.set(0.5, 1);
  let shown: You | null = null;
  let isle: Isle | null = null;
  let at: Point = { x: 0, y: 0 };

  return {
    sprite,
    show(you) {
      if (you === shown) return;
      if (you && you.look !== shown?.look) {
        sprite.texture = shelf.textureOf(person(yourLook(you.look), "down", 0));
      }
      shown = you;
    },
    stand(next) {
      if (next && next !== isle) {
        const pier = pierOf(next.layout);
        at = { x: pier.x + BESIDE_PIER.x, y: pier.y + BESIDE_PIER.y };
        sprite.position.set(next.origin.x + at.x, next.origin.y + at.y);
      }
      isle = next;
      sprite.visible = shown !== null && isle !== null;
    },
    label: () => (sprite.visible && shown ? { name: shown.name, at } : null),
    isAt({ x, y }) {
      if (!sprite.visible) return false;
      const { x: footX, y: footY } = sprite.position;
      return Math.abs(x - footX) <= PERSON_WIDTH / 2 && y <= footY && y >= footY - PERSON_HEIGHT;
    },
  };
}
