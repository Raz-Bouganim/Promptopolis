// Rain over the gym: the last test or build an agent ran here failed. Checked by eye.

import { Container, Graphics, Sprite } from "pixi.js";
import { rainCloud } from "./art/effects.ts";
import type { Point } from "./island/paths.ts";
import { hash } from "./island/noise.ts";
import type { TextureShelf } from "./textures.ts";

const DROPS = 44;
const FALL = 112;
const DROP_COLOR = 0xd8edf2;

export interface Rain {
  readonly container: Container;
  update(seconds: number): void;
}

export function createRain(gym: Point, shelf: TextureShelf): Rain {
  const container = new Container();
  container.position.set(gym.x, gym.y);
  const drops = new Graphics();
  container.addChild(drops);
  const cloud = shelf.textureOf(rainCloud(64, 28));
  const clouds = [-74, 0].map((x, i) => {
    const sprite = new Sprite(cloud);
    sprite.position.set(x, -104 - i * 6);
    container.addChild(sprite);
    return { sprite, x };
  });
  return {
    container,
    update(seconds) {
      drops.clear();
      for (let i = 0; i < DROPS; i++) {
        const fallen = ((Math.floor(seconds * 14) / 14) * 1.5 + hash(i, 2, 5)) % 1;
        const x = Math.round(-60 + hash(i, 1, 5) * 116 - fallen * 8);
        const y = Math.round(-82 + fallen * FALL);
        drops.rect(x, y, 1, 5);
        if (fallen > 0.92) drops.rect(x - 1, y + 5, 3, 1);
      }
      drops.fill(DROP_COLOR);
      for (const { sprite, x } of clouds) {
        sprite.x = x + Math.round(Math.sin(seconds * 0.3 + x) * 6);
      }
    },
  };
}
