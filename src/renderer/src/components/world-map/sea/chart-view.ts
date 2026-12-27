// The whole sea from far away: the chart, and what moves on it. Checked by eye.

import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import { isWaitingForYou } from "../../../../../core/town.ts";
import type { AgentState } from "../../../../../core/world.ts";
import { mistCloud, rainCloud } from "../art/effects.ts";
import { miniCampfire, miniCrates } from "../art/minis.ts";
import { helper, lookOf } from "../art/people.ts";
import { miniBoat } from "../art/boats.ts";
import { boatSprites } from "../boat-sprites.ts";
import type { Company, Member } from "../company.ts";
import type { Fleet } from "../fleet.ts";
import { hash } from "../island/noise.ts";
import type { IslandLayout } from "../island/layout.ts";
import type { Point } from "../island/paths.ts";
import { markTextures } from "../mark-textures.ts";
import type { TextureShelf } from "../textures.ts";
import type { ChartCrossings } from "./chart-crossings.ts";
import { CHART_SCALE } from "./chart-soil.ts";
import { chartedBoats } from "./charted-boats.ts";
import { drawChart, type Chart, type ChartIsland } from "./chart.ts";
import { createWater, type Water } from "./water.ts";

const EMBER = 0xf58b3c;
const SMOKE = 0xdfe5e8;
const LAMP = 0xffe27a;
const RAIN = 0xcfe6ee;

/** Shallows are drawn narrower than a ninth would be, or they would vanish. */
const BAND = 0.24;

/** Where agents stand around a place, in chart pixels. */
const SPREAD: readonly Point[] = [
  { x: -5, y: 5 },
  { x: 5, y: 5 },
  { x: 0, y: 7 },
];

export interface ChartedIsland extends ChartIsland {
  readonly company: Company;
  readonly fleet: Fleet;
  readonly isStormy: boolean;
  readonly unpushed: number;
}

export interface ChartView {
  readonly container: Container;
  /** Redraws the land. @returns the new chart, or `null` without islands */
  chart(islands: readonly ChartedIsland[], crossings: ChartCrossings): Chart | null;
  update(islands: readonly ChartedIsland[], elapsed: number, zoom: number, alpha: number): void;
  /** Where an agent is drawn, in art pixels. */
  feetOf(member: Member, origin: Point): Point;
  destroy(): void;
}

interface Figure {
  readonly body: Sprite;
  readonly mark: Sprite;
}

export function createChartView(shelf: TextureShelf): ChartView {
  const container = new Container();
  /** Drawn in chart pixels. */
  const life = new Container({ scale: CHART_SCALE });
  const glow = new Graphics();
  const people = new Container({ sortableChildren: true });
  const boats = new Container({ sortableChildren: true });
  const clouds = new Container();
  const marks = new Container();
  life.addChild(glow, boats, people, clouds, marks);
  const sea = createWater({ origin: { x: 0, y: 0 }, coast: null, scale: CHART_SCALE, band: BAND });
  container.addChild(sea.mesh, life);
  let land: Water | null = null;
  const figures = new Map<string, Figure>();
  const cloudTexture = shelf.textureOf(rainCloud(48, 22));
  const mistTexture = shelf.textureOf(mistCloud(MIST_SIZE.x, MIST_SIZE.y));
  const cratesTexture = shelf.textureOf(miniCrates());
  const fireTexture = shelf.textureOf(miniCampfire());

  const markOf = markTextures(shelf);
  const showBoats = boatSprites(boats, shelf, miniBoat);

  const figureOf = (agent: AgentState): Figure => {
    const known = figures.get(agent.id);
    if (known) return known;
    const body = new Sprite(shelf.textureOf(helper(lookOf(agent))));
    const mark = new Sprite();
    body.anchor.set(0.5, 1);
    mark.anchor.set(0.5, 1);
    people.addChild(body);
    marks.addChild(mark);
    const figure = { body, mark };
    figures.set(agent.id, figure);
    return figure;
  };

  const feetOf = ({ walker }: Member, origin: Point): Point => {
    const spread = SPREAD[walker.slot % SPREAD.length]!;
    const isWalking = walker.route.length > 0;
    return {
      x: origin.x + walker.position.x + (isWalking ? 0 : spread.x * CHART_SCALE),
      y: origin.y + walker.position.y + (isWalking ? 2 : spread.y) * CHART_SCALE,
    };
  };

  const showPeople = (islands: readonly ChartedIsland[], elapsed: number): void => {
    const present = new Set<string>();
    for (const { company, origin } of islands) {
      for (const member of company.members) {
        const { agent, walker } = member;
        present.add(agent.id);
        const { body, mark } = figureOf(agent);
        const feet = feetOf(member, origin);
        const x = Math.round(feet.x / CHART_SCALE);
        const y = Math.round(feet.y / CHART_SCALE);
        const hop = walker.route.length > 0 ? Math.floor(elapsed * 5) % 2 : 0;
        body.position.set(x, y - hop);
        body.zIndex = y;
        // From this far away only the marks that ask for you are shown.
        const texture = isWaitingForYou(agent.status) ? markOf(agent.status) : null;
        mark.visible = texture !== null;
        if (texture) mark.texture = texture;
        mark.position.set(x, y - 11 - (Math.floor(elapsed * 2.5) % 2));
      }
    }
    for (const [id, { body, mark }] of figures) {
      if (present.has(id)) continue;
      body.destroy();
      mark.destroy();
      figures.delete(id);
    }
  };

  return {
    container,
    chart(islands, crossings) {
      land?.mesh.removeFromParent();
      land?.destroy();
      land = null;
      if (islands.length === 0) return null;
      const chart = drawChart(islands, crossings);
      const { origin, ground, shore } = chart;
      land = createWater({ origin, coast: { ground, shore }, scale: CHART_SCALE, band: BAND });
      container.addChildAt(land.mesh, 1);
      return chart;
    },
    update(islands, elapsed, zoom, alpha) {
      life.alpha = alpha;
      sea.update(elapsed, zoom, alpha);
      land?.update(elapsed, zoom, alpha);
      glow.clear();
      for (const child of clouds.removeChildren()) child.destroy();
      for (const { layout, look, origin, company, isStormy, unpushed } of islands) {
        drawBusyPlaces(glow, clouds, fireTexture, layout, origin, company, elapsed);
        if (look.stage === "bare") drawMist(clouds, mistTexture, layout, origin, elapsed);
        else if (unpushed > 0) drawCrates(clouds, cratesTexture, layout, origin);
        if (isStormy) drawStorm(glow, clouds, cloudTexture, layout, origin, elapsed);
      }
      showBoats(
        islands.flatMap((island) =>
          chartedBoats(island).map(({ boat, at }) => ({ boat, at: toChart(island.origin, at) })),
        ),
        elapsed,
      );
      showPeople(islands, elapsed);
    },
    feetOf,
    destroy() {
      land?.destroy();
      sea.destroy();
      container.destroy({ children: true });
    },
  };
}

function toChart(origin: Point, place: Point): Point {
  return {
    x: Math.round((origin.x + place.x) / CHART_SCALE),
    y: Math.round((origin.y + place.y) / CHART_SCALE),
  };
}

function drawBusyPlaces(
  g: Graphics,
  sprites: Container,
  fire: Texture,
  { places }: IslandLayout,
  origin: Point,
  { busyPlaces }: Company,
  elapsed: number,
): void {
  if (busyPlaces.has("forge")) {
    const { x, y } = toChart(origin, places.forge);
    g.rect(x, y - 3, 3, 2).fill(EMBER);
    for (let i = 0; i < 3; i++) {
      const risen = (Math.floor(elapsed * 4) / 12 + i / 3) % 1;
      const size = risen > 0.5 ? 1 : 2;
      g.rect(x + 2 + Math.round(risen * 3), y - 12 - Math.round(risen * 7), size, size).fill(SMOKE);
    }
  }
  if (busyPlaces.has("library")) {
    const { x, y } = toChart(origin, places.library);
    g.rect(x - 4, y - 3, 2, 1).rect(x + 1, y - 3, 2, 1);
    g.fill(LAMP);
  }
  if (busyPlaces.has("center")) {
    const { x, y } = toChart(origin, places.center);
    g.rect(x, y - 9, 2, 1).fill(LAMP);
  }
  if (busyPlaces.has("gym")) {
    const { x, y } = toChart(origin, places.gym);
    g.rect(x + 4, y - 6, 1, 6).fill(0x4d3038);
    g.rect(x + 5, y - 6, 3 + (Math.floor(elapsed * 3) % 2), 2).fill(LAMP);
  }
  if (busyPlaces.has("hall")) {
    const { x, y } = toChart(origin, places.hall);
    const sprite = new Sprite(fire);
    sprite.position.set(x - 1, y - 2);
    sprites.addChild(sprite);
  }
}

const MIST_SIZE: Point = { x: 32, y: 15 };

/** Clouds over the middle of an island, in chart pixels. */
const MIST: readonly Point[] = [
  { x: -10, y: -9 },
  { x: 12, y: -3 },
  { x: -5, y: 8 },
];

function drawMist(
  sprites: Container,
  cloud: Texture,
  { center }: IslandLayout,
  origin: Point,
  elapsed: number,
): void {
  const { x, y } = toChart(origin, center);
  MIST.forEach((spot, i) => {
    const sprite = new Sprite(cloud);
    const drift = Math.round(Math.sin(elapsed * 0.25 + i * 2) * 2);
    sprite.position.set(x + spot.x - (MIST_SIZE.x >> 1) + drift, y + spot.y - (MIST_SIZE.y >> 1));
    sprites.addChild(sprite);
  });
}

function drawCrates(
  sprites: Container,
  crates: Texture,
  { places }: IslandLayout,
  origin: Point,
): void {
  const { x, y } = toChart(origin, places.center);
  const sprite = new Sprite(crates);
  sprite.position.set(x + 4, y - 2);
  sprites.addChild(sprite);
}

function drawStorm(
  g: Graphics,
  sprites: Container,
  cloud: Texture,
  { places }: IslandLayout,
  origin: Point,
  elapsed: number,
): void {
  const { x, y } = toChart(origin, places.gym);
  for (let i = 0; i < 11; i++) {
    const fallen = ((Math.floor(elapsed * 9) / 9) * 1.3 + hash(i, 2, 5)) % 1;
    const dropX = x - 15 + Math.round(hash(i, 1, 5) * 30 - fallen * 2);
    g.rect(dropX, y - 14 + Math.round(fallen * 14), 1, 2);
  }
  g.fill(RAIN);
  const sprite = new Sprite(cloud);
  sprite.position.set(x - 24 + Math.round(Math.sin(elapsed * 0.3) * 2), y - 34);
  sprites.addChild(sprite);
}
