// The app shell: the tasks beside the map, and whoever you are talking to, in a box over the map
// or on the work screen beside it.
// It owns what is selected and what is open. Verified live via the stub.

import { useEffect, useRef, useState } from "react";
import { knownClasses } from "../../core/agent-class/registry.ts";
import { nextNeed } from "../../core/needs.ts";
import { areLeftOut } from "../../core/own-settings.ts";
import { readyForReview } from "../../core/review.ts";
import type { RosterDraft } from "../../core/roster.ts";
import { agentList } from "../../core/selectors.ts";
import { trustIn } from "../../core/trust.ts";
import type { AgentState } from "../../core/world.ts";
import styles from "./App.module.css";
import { AddProject } from "./components/AddProject.tsx";
import { BudgetGauge } from "./components/BudgetGauge.tsx";
import { DialogueBox } from "./components/DialogueBox.tsx";
import { MapActions } from "./components/MapActions.tsx";
import { MapGuide } from "./components/MapGuide.tsx";
import { NewAgentForm } from "./components/NewAgentForm.tsx";
import { NextUp } from "./components/NextUp.tsx";
import { RosterPanel } from "./components/RosterPanel.tsx";
import { SaveAgentForm } from "./components/SaveAgentForm.tsx";
import { YouForm } from "./components/YouForm.tsx";
import { YourRow } from "./components/YourRow.tsx";
import { ProjectLinks } from "./components/ProjectLinks.tsx";
import { RawLog } from "./components/RawLog.tsx";
import { SavedLogsNote } from "./components/SavedLogsNote.tsx";
import { SidePanel } from "./components/SidePanel.tsx";
import type { Talk } from "./components/talk.ts";
import { TaskList } from "./components/TaskList.tsx";
import { WorldMap } from "./components/WorldMap.tsx";
import { TrustPanel } from "./components/TrustPanel.tsx";
import { WorkScreen } from "./components/work/WorkScreen.tsx";
import type { WorkViewId } from "./components/work/work-view.ts";
import { WORK_VIEWS } from "./components/work/work-views.ts";
import { cx } from "./cx.ts";
import { useAsks } from "./hooks/use-asks.ts";
import { useCopies } from "./hooks/use-copies.ts";
import { useHeight } from "./hooks/use-height.ts";
import { useMessages } from "./hooks/use-messages.ts";
import { useNeeds } from "./hooks/use-needs.ts";
import { useNewAgent } from "./hooks/use-new-agent.ts";
import { useShortcuts } from "./hooks/use-shortcuts.ts";
import { useTown } from "./hooks/use-town.ts";
import { useWorkScreen } from "./hooks/use-work-screen.ts";
import { useWorld } from "./hooks/use-world.ts";
import { useYou } from "./hooks/use-you.ts";

type Panel = "log" | "projects" | "links" | "guide" | "roster" | "permissions";

/** What is filled in over the map. */
type Form =
  | { readonly kind: "new-agent" | "you" }
  | { readonly kind: "save-agent"; readonly start: Pick<RosterDraft, "name" | "agentClass"> };

/** The space between the box over the map and the map's edge, twice. CSS pixels. */
const BOX_MARGINS = 32;

export function App(): JSX.Element {
  const { world, log } = useWorld();
  const town = useTown(world);
  const yourself = useYou();
  const asks = useAsks(world);
  const messages = useMessages();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Asks you closed without answering. They wait in the task list. */
  const [putOff, setPutOff] = useState<readonly string[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const work = useWorkScreen();
  const [boxRef, boxHeight] = useHeight();
  const speakerRef = useRef<HTMLElement>(null);
  /** How often you were brought to an agent, by the next key or a notification. */
  const [jumps, setJumps] = useState(0);
  const cornerRef = useRef<HTMLDivElement>(null);
  const newAgent = useNewAgent(world, town.trusted, (agentId, project) => {
    setSelectedId(agentId);
    setForm(null);
    town.enter(project);
  });

  const agents = agentList(world);
  const copies = useCopies(agents);
  const ready = readyForReview(agents, copies.states);
  const nextAsk = asks.open.find((e) => !putOff.includes(e.id));
  const talkingId = selectedId ?? nextAsk?.ask.agentId;
  const agent = talkingId === undefined ? undefined : world.agents[talkingId];
  const needs = useNeeds(world, form ? null : (agent?.id ?? null));
  const next = nextNeed(needs.open, selectedId);
  const nextAgent = next ? world.agents[next.agentId] : undefined;
  const asksOf = (id: string): typeof asks.open => asks.open.filter((e) => e.ask.agentId === id);
  const labelOf = (project: string): string =>
    town.buildings.find((b) => b.project === project)?.label ?? project;

  /** New agents and the roster follow the island you are on. */
  const enter = (project: string): void => {
    town.enter(project);
    newAgent.setFolder(project);
  };
  const visit = (project: string): void => {
    enter(project);
    if (agent?.project === project) return;
    setSelectedId(null);
    work.close();
  };
  const talkTo = (id: string): void => {
    setSelectedId(id);
    setForm(null);
    const chosen = world.agents[id];
    if (chosen && chosen.status !== "exited") enter(chosen.project);
  };
  const jumpTo = (id: string): void => {
    talkTo(id);
    setJumps((n) => n + 1);
  };
  const startTask = (): void => {
    if (town.open) newAgent.setFolder(town.open.project);
    setForm({ kind: "new-agent" });
  };
  const closeForm = (): void => setForm(null);
  const editYou = (): void => setForm({ kind: "you" });
  const saveAgent = ({ name, agentClass, project }: AgentState): void => {
    enter(project);
    setForm({ kind: "save-agent", start: { name, agentClass } });
  };
  const { roster } = newAgent;
  const isUnsaved = (a: AgentState): boolean =>
    a.parentAgentId === null &&
    a.rosterName === null &&
    !roster.members.some((m) => m.name === a.name);
  const rosterFolder = town.open || form?.kind === "new-agent" ? newAgent.folder : "";
  const rosterProject = rosterFolder
    ? { project: rosterFolder, label: labelOf(rosterFolder) }
    : null;
  const stopTalking = (): void => {
    if (agent) setPutOff((ids) => [...ids, ...asksOf(agent.id).map((e) => e.id)]);
    setSelectedId(null);
  };
  const toggle = (next: Panel): void => setPanel(panel === next ? null : next);
  const closePanel = (): void => setPanel(null);

  /** Forms are filled in over the map, so the work screen makes way for them. */
  const workView = agent && !form ? work.view : null;
  /** Selects the agent too: one that only came up with its request would leave with the answer. */
  const openWork = (a: AgentState, view: WorkViewId): void => {
    setSelectedId(a.id);
    work.show(view);
  };
  const openNumbered = (a: AgentState, digit: number): void => {
    const view = WORK_VIEWS[digit - 1];
    if (view) openWork(a, view.id);
  };
  useShortcuts({
    goToNext: next ? () => jumpTo(next.agentId) : null,
    showView: agent && !form ? (digit) => openNumbered(agent, digit) : null,
    toggleMap: workView ? work.toggleMap : null,
    goBack: () => {
      if (panel) closePanel();
      else if (form) closeForm();
      else if (workView) work.close();
      else if (agent) stopTalking();
      else town.leave();
    },
  });

  useEffect(() => window.promptopolis?.onShowAgent(jumpTo));

  // The box itself, not a button in it: a second press of the key must not allow anything.
  useEffect(() => {
    if (jumps > 0) speakerRef.current?.focus();
  }, [jumps]);

  const talk: Talk | null = agent
    ? {
        agent,
        home: labelOf(agent.project),
        trust: trustIn(town.trust, agent.project),
        asks: asksOf(agent.id),
        onAnswer: asks.answer,
        messages,
        copies,
        trusted: town.trusted,
        onTrustProject: () => town.setTrusted(agent.project, true),
        onSaveToRoster: isUnsaved(agent) ? () => saveAgent(agent) : null,
      }
    : null;

  return (
    <div
      className={cx(
        styles.app,
        workView !== null && styles.working,
        workView !== null && work.isMapHidden && styles.mapHidden,
      )}
    >
      <TaskList
        agents={agents}
        seen={needs.seen}
        copies={copies.states}
        ready={ready}
        outside={town.buildings.flatMap((b) => b.outside)}
        selectedId={agent?.id ?? null}
        labelOf={labelOf}
        onSelect={talkTo}
        onEnter={visit}
        onNewTask={startTask}
        you={<YourRow model={yourself} onEdit={editYou} />}
      >
        <BudgetGauge world={world} />
        <div className={styles.tools}>
          <button aria-pressed={panel === "roster"} onClick={() => toggle("roster")}>
            Roster
          </button>
          <button aria-pressed={panel === "guide"} onClick={() => toggle("guide")}>
            Map guide
          </button>
          <button aria-pressed={panel === "log"} onClick={() => toggle("log")}>
            Event log
          </button>
        </div>
      </TaskList>

      <main className={styles.map}>
        <WorldMap
          buildings={town.buildings}
          ready={ready}
          unpushed={town.unpushed}
          links={town.links}
          open={town.open?.project ?? null}
          selectedId={agent?.id ?? null}
          jumps={jumps}
          cornerRef={cornerRef}
          covered={boxHeight > 0 ? boxHeight + BOX_MARGINS : 0}
          you={yourself.you}
          onSelect={talkTo}
          onSelectYou={editYou}
          onEnter={visit}
          onLeave={town.leave}
          onJoin={town.join}
          onSeparate={town.separate}
        />
        <MapActions
          cornerRef={cornerRef}
          town={town}
          onNewTask={startTask}
          onProjects={() => toggle("projects")}
          onJoinIslands={() => toggle("links")}
          onPermissions={() => toggle("permissions")}
        >
          {next && nextAgent && next.agentId !== selectedId && (
            <NextUp
              agent={nextAgent}
              kind={next.kind}
              home={labelOf(nextAgent.project)}
              others={needs.open.filter((n) => n.agentId !== selectedId).length - 1}
              onGo={() => jumpTo(next.agentId)}
            />
          )}
        </MapActions>
        {(form ?? (agent && !workView)) && (
          <div className={`paper ${styles.box}`} ref={boxRef}>
            {form?.kind === "you" && (
              <YouForm you={yourself.you} onSave={yourself.save} onClose={closeForm} />
            )}
            {form?.kind === "save-agent" && (
              <SaveAgentForm
                start={form.start}
                project={rosterProject}
                onSave={roster.save}
                onSaved={() => {
                  closeForm();
                  setPanel("roster");
                }}
                onClose={closeForm}
              />
            )}
            {form?.kind === "new-agent" && (
              <NewAgentForm
                newAgent={newAgent}
                projects={town.buildings}
                elsewhere={town.elsewhere}
                role={yourself.you?.role ?? ""}
                trust={town.trust}
                onTrust={town.setTrust}
                onTrustSettings={(project) => town.setTrusted(project, true)}
                onClose={closeForm}
              />
            )}
            {!form && talk && (
              <DialogueBox
                boxRef={speakerRef}
                talk={talk}
                isReady={ready.has(talk.agent.id)}
                onOpenWork={(view) => openWork(talk.agent, view)}
                onClose={stopTalking}
              />
            )}
          </div>
        )}
      </main>

      {talk && workView && (
        <WorkScreen boxRef={speakerRef} talk={talk} view={workView} screen={work} />
      )}
      {panel === "roster" && (
        <SidePanel title="Roster" onClose={closePanel}>
          <RosterPanel
            roster={roster}
            agents={agents}
            project={rosterProject}
            areAgentsLeftOut={areLeftOut(newAgent.ownSettings)}
            onStart={(member) => {
              newAgent.setMember(member.name);
              startTask();
              closePanel();
            }}
            onTalk={(id) => {
              talkTo(id);
              closePanel();
            }}
            onAdd={() => {
              setForm({
                kind: "save-agent",
                start: { name: "", agentClass: knownClasses()[0] ?? "Worker" },
              });
              closePanel();
            }}
          />
        </SidePanel>
      )}
      {panel === "log" && (
        <SidePanel title="Event log" onClose={closePanel}>
          <RawLog
            log={log}
            agents={world.agents}
            selectedId={agent?.id ?? null}
            selectedName={agent?.name}
          />
          <SavedLogsNote />
        </SidePanel>
      )}
      {panel === "projects" && (
        <SidePanel title="Projects" onClose={closePanel}>
          <AddProject
            projects={town.elsewhere}
            onAdd={town.add}
            onChooseFolder={() => void town.addFolder()}
          />
        </SidePanel>
      )}
      {panel === "links" && (
        <SidePanel title="Join islands" onClose={closePanel}>
          <ProjectLinks
            links={town.links}
            projects={town.buildings}
            open={town.open?.project ?? null}
            labelOf={labelOf}
            onJoin={town.join}
            onSeparate={town.separate}
          />
        </SidePanel>
      )}
      {panel === "permissions" && (
        <SidePanel title="Permissions" onClose={closePanel}>
          <TrustPanel
            projects={town.buildings}
            trust={town.trust}
            onChoose={town.setTrust}
            trusted={town.trusted}
            onDistrust={(project) => town.setTrusted(project, false)}
          />
        </SidePanel>
      )}
      {panel === "guide" && (
        <SidePanel title="Map guide" onClose={closePanel}>
          <MapGuide />
        </SidePanel>
      )}
    </div>
  );
}
