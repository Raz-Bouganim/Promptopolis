import type { Room } from "./events.ts";

/** Highest first. A command that touches several rooms goes to the most consequential. */
const ROOM_RANK: readonly Room[] = ["center", "forge", "gym", "library"];

/** First matching row wins, matched against one command with its wrappers and path removed. */
const COMMAND_ROOM: readonly { readonly match: RegExp; readonly room: Room }[] = [
  { match: /^git(?:\s|$)/, room: "center" },
  {
    match:
      /^(?:vitest|jest|pytest|mocha|ava|rspec|phpunit|playwright|cypress|ctest|tox|tsc|eslint|prettier|biome|ruff|mypy|make|cmake|ninja|webpack|rollup|turbo|gradle|gradlew|mvn|rake|xcodebuild)(?:\s|$)/,
    room: "gym",
  },
  {
    match:
      /^(?:npm|pnpm|yarn|bun)\s+(?:-\S+\s+(?:[^-\s]\S*\s+)?)*(?:run\s+)?(?:test|build|lint|check|typecheck)\b/,
    room: "gym",
  },
  {
    match:
      /^(?:go|cargo|mix|dotnet|swift|deno|bazel|docker|vite|next)\s+(?:test|build|check|clippy|vet|lint)\b/,
    room: "gym",
  },
  { match: /^node\s+--test\b/, room: "gym" },
  { match: /^(?:test|build|lint|check)[\w-]*\.\w+(?:\s|$)/, room: "gym" },
  { match: /^(?:touch|mkdir|mv|cp|rm|rmdir|ln|chmod|patch|truncate)(?:\s|$)/, room: "forge" },
  { match: /^(?:sed|perl)\s(?:.*\s)?(?:-[nprE0]*i|--in-place)/, room: "forge" },
  { match: /^find\s.*\s-(?:delete|exec(?:dir)?\s+(?:rm|mv|cp|sed))\b/, room: "forge" },
  { match: />{1,2}(?![>&]|\s*\/dev\/)\s*\S/, room: "forge" },
  {
    match:
      /^(?:cat|bat|head|tail|less|more|ls|tree|find|fd|grep|egrep|fgrep|rg|ag|ack|wc|file|stat|du|sed|awk|jq|diff|sort|uniq|cut|nl)(?:\s|$)/,
    room: "library",
  },
];

const HEREDOC = /<<-?\s*(['"]?)(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)?\s*\2(?=\s|\)|$)/g;
const QUOTED = /'[^']*'|"(?:\\[\s\S]|[^"\\])*"/g;

/** Blanks text that is data, not commands, so its words and symbols can't pick a room. */
export function withoutLiterals(command: string): string {
  return command
    .replace(HEREDOC, "$3\n")
    .replace(QUOTED, '""')
    .replace(/\d*>&[\d-]+/g, " ")
    .replace(/&>/g, ">");
}

const LEADING_NOISE =
  /^(?:[\s({!]+|\w+=\S*\s+|(?:do|then|else|if|while|time|sudo|command|nohup|npx|bunx|xargs)\s+|timeout\s+\S+\s+|(?:pnpm|yarn|npm)\s+exec\s+(?:--\s+)?|(?:uv|poetry)\s+run\s+|bundle\s+exec\s+|python[\d.]*\s+-m\s+)+/;

/** The room of one command, with nothing piped or chained. */
export function roomForCommand(command: string): Room | undefined {
  const bare = command.replace(LEADING_NOISE, "").replace(/^[^\s"]*\/(?=[^\s/])/, "");
  return COMMAND_ROOM.find((rule) => rule.match.test(bare))?.room;
}

/** Reading further down a pipe only filters output, as in `npm install | tail`. */
function roomsForPipeline(pipeline: string): (Room | undefined)[] {
  const [source = "", ...filters] = pipeline.split("|");
  return [
    roomForCommand(source),
    ...filters.map(roomForCommand).filter((room) => room !== "library"),
  ];
}

/**
 * The room a shell command belongs in, judged by the programs it runs.
 *
 * Looser than the class guard's `shellSegments`, which refuses what it can't read: a wrong room is
 * cosmetic, a missed command there is not.
 *
 * @returns `undefined` when no program in it is recognised
 */
export function roomForBash(command: string): Room | undefined {
  const rooms = new Set(
    withoutLiterals(command)
      .split(/\|\||&&|[;&\n]/)
      .flatMap(roomsForPipeline),
  );
  return ROOM_RANK.find((room) => rooms.has(room));
}
