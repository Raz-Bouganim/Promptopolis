import { describe, expect, it } from "vitest";
import type { CheckRun } from "../checks.ts";
import type { PromptopolisEvent } from "../events.ts";
import { reduce } from "../reducer.ts";
import {
  NO_CHOICES,
  RECENT_PROJECT_LIMIT,
  UNTOUCHED_AFTER_MS,
  addProject,
  buildingNews,
  hideProject,
  isUntouched,
  isUnused,
  layOutTown,
  withOutsideUse,
  type OutsideSession,
  type ProjectRecord,
  type Town,
  type TownBuilding,
} from "../town.ts";
import { initialWorld, type WorldState } from "../world.ts";

function ev(
  fields: { seq: number; agentId: string; kind: PromptopolisEvent["kind"] } & Record<
    string,
    unknown
  >,
): PromptopolisEvent {
  return {
    v: 1,
    ts: `2026-09-08T10:00:${String(fields.seq).padStart(2, "0")}.000Z`,
    source: "agent",
    sessionId: null,
    ...fields,
  } as unknown as PromptopolisEvent;
}

function spawn(
  seq: number,
  id: string,
  cwd: string,
  extra: Record<string, unknown> = {},
): PromptopolisEvent {
  return ev({
    seq,
    agentId: id,
    kind: "agent.spawned",
    name: id,
    agentClass: "Builder",
    cwd,
    ...extra,
  });
}

function world(...events: PromptopolisEvent[]): WorldState {
  let w = initialWorld();
  for (const e of events) w = reduce(w, e);
  return w;
}

/** `/p1` is the latest used. */
function history(count: number): ProjectRecord[] {
  return Array.from({ length: count }, (_, i) => ({
    path: `/p${i + 1}`,
    lastUsed: 1000 - i,
    sessions: 1,
  }));
}

function shown(town: Town): string[] {
  return town.buildings.map((b) => b.project);
}

const buildingsOf = (w: WorldState): readonly TownBuilding[] =>
  layOutTown(w, { history: [] }, NO_CHOICES).buildings;

describe("layOutTown", () => {
  it("is empty without history or agents", () => {
    expect(layOutTown(initialWorld(), { history: [] }, NO_CHOICES)).toEqual({
      buildings: [],
      elsewhere: [],
    });
  });

  it("opens with the most recent projects and lists the rest as elsewhere", () => {
    const town = layOutTown(
      initialWorld(),
      { history: history(RECENT_PROJECT_LIMIT + 2) },
      NO_CHOICES,
    );
    expect(town.buildings).toHaveLength(RECENT_PROJECT_LIMIT);
    expect(town.buildings[0]).toMatchObject({ project: "/p1", lastUsed: 1000, agents: [] });
    expect(town.elsewhere.map((p) => p.project)).toEqual(["/p13", "/p14"]);
  });

  it("keeps the history's order when an agent starts working", () => {
    const town = layOutTown(world(spawn(1, "a", "/p2")), { history: history(3) }, NO_CHOICES);
    expect(shown(town)).toEqual(["/p1", "/p2", "/p3"]);
    expect(town.buildings[1]!.agents.map((a) => a.id)).toEqual(["a"]);
  });

  it("gives an agent's project a building even when the history doesn't know it", () => {
    const town = layOutTown(world(spawn(1, "a", "/new")), { history: history(1) }, NO_CHOICES);
    expect(shown(town)).toEqual(["/p1", "/new"]);
  });

  it("groups by project, not by the folder an agent runs in", () => {
    const [building, ...others] = buildingsOf(
      world(
        spawn(1, "a", "/code/api/packages/x", { project: "/code/api" }),
        spawn(1, "b", "/code/api"),
      ),
    );
    expect(others).toEqual([]);
    expect(building!.agents.map((a) => a.id)).toEqual(["a", "b"]);
  });

  it("adds the parent folder to the names of projects that share one", () => {
    const records = ["/work/api", "/home/api", "/home/web"].map((path) => ({
      path,
      lastUsed: 1,
      sessions: 1,
    }));
    const { buildings } = layOutTown(initialWorld(), { history: records }, NO_CHOICES);
    expect(buildings.map((b) => b.label)).toEqual(["work/api", "home/api", "web"]);
  });

  it("tallies the agents that are still here", () => {
    const [building] = buildingsOf(
      world(
        spawn(1, "blk", "/repo"),
        ev({
          seq: 2,
          agentId: "blk",
          kind: "permission.requested",
          toolCallId: "t1",
          tool: "Bash",
          input: {},
        }),
        spawn(1, "wrk", "/repo"),
        spawn(1, "ext", "/repo"),
        ev({ seq: 2, agentId: "ext", kind: "agent.exited", code: 0 }),
        spawn(1, "idl", "/repo"),
        ev({ seq: 2, agentId: "idl", kind: "agent.turn_finished" }),
        ev({ seq: 3, agentId: "idl", kind: "agent.stream_closed" }),
      ),
    );
    expect(building).toMatchObject({ needsAttention: 1, busy: 1, idle: 1 });
    expect(building!.agents.map((a) => a.id)).toEqual(["blk", "wrk", "idl"]);
  });

  it("counts an agent's activity as using the project", () => {
    const [building] = layOutTown(
      world(spawn(1, "a", "/p1")),
      { history: history(1) },
      NO_CHOICES,
    ).buildings;
    expect(building!.lastUsed).toBe(Date.parse("2026-09-08T10:00:01.000Z"));
  });
});

describe("a building's last check", () => {
  const check = (ok: boolean, at: string): CheckRun => ({ command: "npm test", ok, at });

  it("comes from earlier launches until an agent runs a newer one", () => {
    const checks = { "/p1": check(false, "2026-09-08T09:00:00.000Z") };
    const records = { history: history(2), checks };
    const lastChecks = (w: WorldState): unknown[] =>
      layOutTown(w, records, NO_CHOICES).buildings.map((b) => b.lastCheck);
    expect(lastChecks(initialWorld())).toEqual([checks["/p1"], null]);

    const newer = check(true, "2026-09-08T10:00:00.000Z");
    expect(lastChecks({ ...initialWorld(), checks: { "/p1": newer } })).toEqual([newer, null]);
  });
});

describe("buildingNews", () => {
  const NOW = Date.parse("2026-09-10T10:00:00Z");
  const building = layOutTown(
    world(
      spawn(1, "a", "/p"),
      ev({ seq: 2, agentId: "a", kind: "tool.started", toolCallId: "t", tool: "Read", input: {} }),
    ),
    { history: [] },
    NO_CHOICES,
  ).buildings[0]!;
  const agent = building.agents[0]!;
  const failed: CheckRun = { command: "npm test", ok: false, at: "2026-09-10T09:00:00Z" };
  const quiet = {
    ...building,
    agents: [],
    busy: 0,
    lastUsed: NOW - 3 * 24 * 60 * 60 * 1000,
  };

  it("puts an agent that needs you before everything else", () => {
    const blocked = { ...agent, status: "blocked" as const };
    const one = { ...building, agents: [blocked], needsAttention: 1, lastCheck: failed };
    expect(buildingNews(one, NOW)).toEqual({ kind: "attention", text: "a needs you" });
    const two = { ...one, agents: [blocked, blocked], needsAttention: 2 };
    expect(buildingNews(two, NOW).text).toBe("2 need you");
  });

  it("puts a failed check before the agents at work", () => {
    expect(buildingNews({ ...building, lastCheck: failed }, NOW)).toEqual({
      kind: "failed",
      text: "npm test failed",
    });
    expect(buildingNews({ ...building, lastCheck: { ...failed, ok: true } }, NOW).text).toBe(
      "1 working",
    );
  });

  it("says when an empty building was last used", () => {
    expect(buildingNews(quiet, NOW).text).toBe("used 3d ago");
    expect(buildingNews({ ...quiet, lastUsed: null }, NOW).text).toBe("no sessions yet");
    expect(buildingNews({ ...quiet, idle: 2 }, NOW).text).toBe("2 idle");
  });
});

describe("isUnused", () => {
  it("holds only while no session is known", () => {
    const choices = addProject(NO_CHOICES, "/new");
    const [added] = layOutTown(initialWorld(), { history: [] }, choices).buildings;
    const [used] = layOutTown(initialWorld(), { history: history(1) }, NO_CHOICES).buildings;
    const [started] = layOutTown(world(spawn(1, "a", "/new")), { history: [] }, choices).buildings;
    expect([added, used, started].map((b) => isUnused(b!))).toEqual([true, false, false]);
  });
});

describe("hiding and adding projects", () => {
  it("moves a hidden project out of town without pulling in another", () => {
    const records = history(RECENT_PROJECT_LIMIT + 1);
    const town = layOutTown(initialWorld(), { history: records }, hideProject(NO_CHOICES, "/p1"));
    expect(shown(town)).not.toContain("/p1");
    expect(shown(town)).not.toContain("/p13");
    expect(town.elsewhere.map((p) => p.project)).toEqual(["/p1", "/p13"]);
  });

  it("shows a hidden project while an agent is in it", () => {
    const hidden = hideProject(NO_CHOICES, "/p1");
    const working = world(spawn(1, "a", "/p1"));
    expect(shown(layOutTown(working, { history: history(1) }, hidden))).toEqual(["/p1"]);

    const finished = reduce(working, ev({ seq: 2, agentId: "a", kind: "agent.exited", code: 0 }));
    expect(shown(layOutTown(finished, { history: history(1) }, hidden))).toEqual([]);
  });

  it("adds an older project, a folder with no history, and a hidden project again", () => {
    let choices = hideProject(NO_CHOICES, "/p1");
    for (const path of ["/p13", "/fresh", "/p1"]) choices = addProject(choices, path);
    const town = layOutTown(initialWorld(), { history: history(13) }, choices);
    expect(shown(town)).toEqual([...history(13).map((p) => p.path), "/fresh"]);
    expect(town.buildings.at(-1)!.lastUsed).toBeNull();
    expect(town.elsewhere).toEqual([]);
  });

  it("records each project once, on one side", () => {
    const twice = addProject(addProject(NO_CHOICES, "/a"), "/a");
    expect(twice).toEqual({ ...NO_CHOICES, added: ["/a"] });
    expect(hideProject(twice, "/a")).toEqual({ ...NO_CHOICES, hidden: ["/a"] });
  });
});

describe("isUntouched", () => {
  it("needs a long quiet spell and no agents", () => {
    const quiet = layOutTown(initialWorld(), { history: history(1) }, NO_CHOICES).buildings[0]!;
    expect(isUntouched(quiet, 1000 + UNTOUCHED_AFTER_MS)).toBe(false);
    expect(isUntouched(quiet, 1001 + UNTOUCHED_AFTER_MS)).toBe(true);
    expect(isUntouched({ ...quiet, lastUsed: null }, Number.MAX_SAFE_INTEGER)).toBe(false);

    const [active] = buildingsOf(world(spawn(1, "a", "/repo")));
    expect(isUntouched(active!, Number.MAX_SAFE_INTEGER)).toBe(false);
  });
});

describe("sessions outside Promptopolis", () => {
  const session = (project: string, fields: Partial<OutsideSession> = {}): OutsideSession => ({
    id: `s-${project}`,
    name: "proj-82",
    project,
    startedAt: 2000,
    status: "working",
    waitingFor: null,
    ...fields,
  });

  it("stand in their building and count with its agents", () => {
    const outside = [session("/p1"), session("/p1", { id: "b", status: "blocked" })];
    const [building] = layOutTown(
      world(spawn(1, "a", "/p1")),
      { history: history(1), outside },
      NO_CHOICES,
    ).buildings;
    expect(building).toMatchObject({ outside, busy: 2, needsAttention: 1, idle: 0 });
    expect(building!.agents).toHaveLength(1);
  });

  it("bring a new or hidden project into the town", () => {
    const hidden = hideProject(NO_CHOICES, "/p1");
    const town = layOutTown(
      initialWorld(),
      { history: history(1), outside: [session("/p1"), session("/new")] },
      hidden,
    );
    expect(town.buildings.map((b) => b.project)).toEqual(["/p1", "/new"]);
  });

  it("keep an old building from reading as untouched", () => {
    const [building] = layOutTown(
      initialWorld(),
      { history: history(1), outside: [session("/p1")] },
      NO_CHOICES,
    ).buildings;
    expect(isUntouched(building!, UNTOUCHED_AFTER_MS * 2)).toBe(false);
  });

  it("update when their project was used, without moving it", () => {
    const sessions = [session("/p2"), session("/p1", { status: "idle" }), session("/new")];
    expect(withOutsideUse(history(3), { sessions, readAt: 9000 })).toEqual([
      { path: "/p1", lastUsed: 2000, sessions: 1 },
      { path: "/p2", lastUsed: 9000, sessions: 1 },
      { path: "/p3", lastUsed: 998, sessions: 1 },
      { path: "/new", lastUsed: 9000, sessions: 1 },
    ]);
  });
});
