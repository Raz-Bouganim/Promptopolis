// Joined land, bridges and sandbars up close. Checked by eye, not by unit tests.

import { Container, Sprite } from "pixi.js";
import { boundsOf, type Rect } from "../island/paths.ts";
import { createWater, type Water } from "../sea/water.ts";
import { createTextureShelf, type TextureShelf } from "../textures.ts";
import { drawBridge } from "./bridge.ts";
import { drawNeckPiece } from "./neck-piece.ts";
import type { Crossings } from "./plot-crossings.ts";
import { drawSandbar } from "./sandbar.ts";
import type { Tile } from "./tiles.ts";

export interface CrossingsView {
  /** Lies under the islands: only the gaps between their pictures show it. */
  readonly land: Container;
  /** Lies over the islands' water. */
  readonly sandbars: Container;
  /** Lies over the islands and the ship, which sails under it. */
  readonly bridges: Container;
  show(crossings: Crossings): void;
  /** @param zoom - screen pixels to one art pixel */
  update(isInView: (area: Rect) => boolean, seconds: number, zoom: number): void;
  destroy(): void;
}

/** Something drawn the first time it is in view. */
interface Piece {
  readonly area: Rect;
  readonly draw: () => void;
  isDrawn: boolean;
}

export function createCrossingsView(): CrossingsView {
  const land = new Container();
  const sandbars = new Container();
  const bridges = new Container();
  let shelf = createTextureShelf();
  let waters: Water[] = [];
  let pieces: Piece[] = [];

  const clear = (): void => {
    for (const water of waters) {
      water.mesh.removeFromParent();
      water.destroy();
    }
    for (const parent of [sandbars, bridges]) {
      for (const child of parent.removeChildren()) child.destroy();
    }
    shelf.destroy();
    shelf = createTextureShelf();
    waters = [];
    pieces = [];
  };

  return {
    land,
    sandbars,
    bridges,
    show(crossings) {
      clear();
      const piece = (area: Rect, draw: () => void): Piece => ({ area, draw, isDrawn: false });
      pieces = [
        ...crossings.necks.map((neck) =>
          piece(neck.gap, () => {
            const { origin, ground, shore } = drawNeckPiece(neck, neck.gap);
            const water = createWater({ origin, coast: { ground, shore }, scale: 1, band: 1 });
            waters.push(water);
            land.addChild(water.mesh);
          }),
        ),
        ...crossings.sandbars.map((plan) =>
          piece(boundsOf(plan.line), () => addTiles(sandbars, drawSandbar(plan), shelf)),
        ),
        ...crossings.bridges.map(({ line }) =>
          piece(boundsOf(line), () => addTiles(bridges, drawBridge(line), shelf)),
        ),
      ];
    },
    update(isInView, seconds, zoom) {
      for (const piece of pieces) {
        if (piece.isDrawn || !isInView(piece.area)) continue;
        piece.isDrawn = true;
        piece.draw();
      }
      for (const water of waters) water.update(seconds, zoom, 1);
    },
    destroy() {
      clear();
      shelf.destroy();
      land.destroy({ children: true });
      sandbars.destroy({ children: true });
      bridges.destroy({ children: true });
    },
  };
}

function addTiles(parent: Container, tiles: readonly Tile[], shelf: TextureShelf): void {
  for (const { picture, x, y } of tiles) {
    const sprite = new Sprite(shelf.textureOf(picture));
    sprite.position.set(x, y);
    parent.addChild(sprite);
  }
}
