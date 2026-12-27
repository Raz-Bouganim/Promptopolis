// Keeps one sprite for each boat, with the right picture. Checked by eye.

import { Container, Sprite } from "pixi.js";
import type { BoatLook } from "./art/boats.ts";
import type { Pixels } from "./art/pixels.ts";
import type { Boat } from "./fleet.ts";
import type { Point } from "./island/paths.ts";
import type { TextureShelf } from "./textures.ts";

export interface PlacedBoat {
  readonly boat: Boat;
  /** The middle of its waterline. */
  readonly at: Point;
}

/** @returns shows exactly the boats it is given */
export function boatSprites(
  layer: Container,
  shelf: TextureShelf,
  draw: (look: BoatLook) => Pixels,
): (boats: readonly PlacedBoat[], elapsed: number) => void {
  const pictures = new Map<string, Pixels>();
  const pictureOf = (look: BoatLook): Pixels => {
    const key = JSON.stringify(look);
    const picture = pictures.get(key) ?? draw(look);
    pictures.set(key, picture);
    return picture;
  };
  const sprites = new Map<string, Sprite>();

  return (boats, elapsed) => {
    const present = new Set(boats.map(({ boat }) => boat.agentId));
    for (const [id, sprite] of sprites) {
      if (present.has(id)) continue;
      sprite.destroy();
      sprites.delete(id);
    }
    for (const { boat, at } of boats) {
      let sprite = sprites.get(boat.agentId);
      if (!sprite) {
        sprite = new Sprite();
        sprite.anchor.set(0.5, 1);
        sprites.set(boat.agentId, sprite);
        layer.addChild(sprite);
      }
      sprite.texture = shelf.textureOf(pictureOf(boat.look));
      // Neighbors rock in turn, not all at once.
      const bob = Math.floor(elapsed * 1.5 + boat.slot * 0.6) % 2;
      sprite.position.set(at.x, at.y + 2 + bob);
      sprite.zIndex = at.y;
    }
  };
}
