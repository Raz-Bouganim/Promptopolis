// Names over the map, at one size whatever the zoom. Checked by eye.

import { Container, Text } from "pixi.js";
import type { Location } from "../../../../core/events.ts";
import { PLACE_NAMES } from "../../../../core/text/place-names.ts";
import type { Member } from "./company.ts";
import { heightOf } from "./crew.ts";
import type { IslandLayout } from "./island/layout.ts";
import type { Point } from "./island/paths.ts";

export const LABEL_FONT = "Jersey 15";

const NAME_SIZE = 18;
const HELPER_NAME_SIZE = 15;
const PLACE_SIZE = 18;

/** Where each place's name goes: over the middle of what stands there. */
const PLACE_LABELS: Readonly<Record<Location, Point>> = {
  library: { x: 0, y: -72 },
  forge: { x: 0, y: -73 },
  gym: { x: 0, y: -44 },
  center: { x: 18, y: -95 },
  hall: { x: 25, y: -38 },
};

const PAPER = 0xfffaea;
const INK = 0x2b2438;
const SELECTED = 0xffe27a;

/** A name for someone who isn't an agent. */
export interface NameTag {
  readonly name: string;
  /** Where they stand, in the island's own art pixels. */
  readonly at: Point;
}

export type ToScreen = (point: Point) => Point;

export interface Labels {
  readonly container: Container;
  /** @param places - `null` on a bare island */
  update(
    places: IslandLayout["places"] | null,
    members: readonly Member[],
    selectedId: string | null,
    you: NameTag | null,
    toScreen: ToScreen,
  ): void;
}

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export function createLabels(density: number): Labels {
  const container = new Container();
  const makeText = (text: string, size: number): Text => {
    const label = new Text({
      text,
      resolution: density,
      style: {
        fontFamily: [LABEL_FONT, "monospace"],
        fontSize: size,
        fill: PAPER,
        stroke: { color: INK, width: 4, join: "round" },
      },
    });
    label.anchor.set(0.5, 0);
    container.addChild(label);
    return label;
  };

  const places = Object.entries(PLACE_NAMES).map(([place, name]) => ({
    place: place as Location,
    label: makeText(name, PLACE_SIZE),
  }));
  const names = new Map<string, Text>();
  const yourName = makeText("", NAME_SIZE);

  const nameOf = ({ agent }: Member): Text => {
    const existing = names.get(agent.id);
    if (existing) return existing;
    const size = agent.parentAgentId === null ? NAME_SIZE : HELPER_NAME_SIZE;
    const label = makeText(agent.name, size);
    names.set(agent.id, label);
    return label;
  };

  return {
    container,
    update(spots, members, selectedId, you, toScreen) {
      const present = new Set(members.map((m) => m.agent.id));
      for (const [id, label] of names) {
        if (present.has(id)) continue;
        label.destroy();
        names.delete(id);
      }

      const taken: Box[] = [];
      yourName.visible = you !== null;
      if (you) {
        if (yourName.text !== you.name) yourName.text = you.name;
        const { x, y } = toScreen(you.at);
        taken.push(settle(yourName, x, y + 3, taken));
      }
      const byDepth = [...members].sort((a, b) => a.walker.position.y - b.walker.position.y);
      for (const member of byDepth) {
        const label = nameOf(member);
        const color = member.agent.id === selectedId ? SELECTED : PAPER;
        // Setting a style redraws the text, even when nothing changed.
        if (label.style.fill !== color) label.style.fill = color;
        const { x, y } = toScreen(member.walker.position);
        taken.push(settle(label, x, y + 3, taken));
      }

      for (const { place, label } of places) {
        const offset = PLACE_LABELS[place];
        const spot = spots?.[place];
        if (!spot) {
          label.visible = false;
          continue;
        }
        const { x, y } = toScreen({ x: spot.x + offset.x, y: spot.y + offset.y });
        label.position.set(Math.round(x), Math.round(y - label.height));
        const box = boxOf(label);
        const isHiding = members.some(({ agent, walker }) => {
          const { x: footX, y: footY } = walker.position;
          const person = toScreen({ x: footX, y: footY - heightOf(agent) / 2 });
          return isInside(box, person);
        });
        label.visible = !isHiding && !taken.some((other) => overlaps(box, other));
      }
    },
  };
}

/** Puts a name under its agent, or lower when another name is already there. */
function settle(label: Text, x: number, y: number, taken: readonly Box[]): Box {
  label.position.set(Math.round(x), Math.round(y));
  for (let tries = 0; tries <= taken.length; tries++) {
    const box = boxOf(label);
    const other = taken.find((t) => overlaps(box, t));
    if (!other) return box;
    label.y = Math.ceil(other.bottom);
  }
  return boxOf(label);
}

function boxOf(label: Text): Box {
  const half = label.width / 2;
  return {
    left: label.x - half,
    right: label.x + half,
    top: label.y,
    // The line box is taller than the letters.
    bottom: label.y + label.height - 5,
  };
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function isInside(box: Box, { x, y }: Point): boolean {
  return x > box.left && x < box.right && y > box.top && y < box.bottom;
}
