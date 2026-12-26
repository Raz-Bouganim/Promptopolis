// The app shell: the crew beside the map, and over the map whoever you are talking to.
// It owns what is selected and what is open. Verified live via the stub.

import { useEffect, useState } from "react";
import { agentList } from "../../core/selectors.ts";
import styles from "./App.module.css";
import { AddProject } from "./components/AddProject.tsx";
import { AgentFocus } from "./components/AgentFocus.tsx";
import { BudgetGauge } from "./components/BudgetGauge.tsx";
import { Crew } from "./components/Crew.tsx";
import { DialogueBox } from "./components/DialogueBox.tsx";
import { MapActions } from "./components/MapActions.tsx";
import { MapGuide } from "./components/MapGuide.tsx";
import { NewAgentForm } from "./components/NewAgentForm.tsx";
import { ProjectLinks } from "./components/ProjectLinks.tsx";
import { RawLog } from "./components/RawLog.tsx";
import { SidePanel } from "./components/SidePanel.tsx";
import { WorldMap } from "./components/WorldMap.tsx";
import { useAsks } from "./hooks/use-asks.ts";
import { useHeight } from "./hooks/use-height.ts";
import { useMessages } from "./hooks/use-messages.ts";
import { useNewAgent } from "./hooks/use-new-agent.ts";
import { useTown } from "./hooks/use-town.ts";
import { useWorld } from "./hooks/use-world.ts";

type Panel = "agent" | "log" | "projects" | "guide";

/** The space between the box over the map and the map's edge, twice. CSS pixels. */
const BOX_MARGINS = 32;

export function App(): JSX.Element {
  const { world, log } = useWorld();
  const town = useTown(world);
  const asks = useAsks(world);
  const messages = useMessages();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Asks you closed without answering. They wait in the crew list. */
  const [putOff, setPutOff] = useState<readonly string[]>([]);
  const [isStartingAgent, setIsStartingAgent] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [boxRef, boxHeight] = useHeight();
  const newAgent = useNewAgent(world, (agentId, project) => {
    setSelectedId(agentId);
    setIsStartingAgent(false);
    town.enter(project);
  });

  const agents = agentList(world);
  const nextAsk = asks.open.find((e) => !putOff.includes(e.id));
  const talkingId = selectedId ?? nextAsk?.ask.agentId;
  const agent = talkingId === undefined ? undefined : world.agents[talkingId];
  const asksOf = (id: string): typeof asks.open => asks.open.filter((e) => e.ask.agentId === id);
  const labelOf = (project: string): string =>
    town.buildings.find((b) => b.project === project)?.label ?? project;

  const visit = (project: string): void => {
    town.enter(project);
    newAgent.setFolder(project);
    if (agent?.project !== project) setSelectedId(null);
  };
  const talkTo = (id: string): void => {
    setSelectedId(id);
    setIsStartingAgent(false);
    const chosen = world.agents[id];
    if (chosen && chosen.status !== "exited") town.enter(chosen.project);
  };
  const startAgent = (): void => {
    if (town.open) newAgent.setFolder(town.open.project);
    setIsStartingAgent(true);
  };
  const stopTalking = (): void => {
    if (agent) setPutOff((ids) => [...ids, ...asksOf(agent.id).map((e) => e.id)]);
    setSelectedId(null);
  };
  const toggle = (next: Panel): void => setPanel(panel === next ? null : next);
  const closePanel = (): void => setPanel(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== "Escape" || e.isComposing) return;
      if (panel) closePanel();
      else if (isStartingAgent) setIsStartingAgent(false);
      else if (agent) stopTalking();
      else town.leave();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <div className={styles.app}>
      <Crew
        agents={agents}
        outside={town.buildings.flatMap((b) => b.outside)}
        selectedId={agent?.id ?? null}
        labelOf={labelOf}
        onSelect={talkTo}
        onEnter={visit}
        onNewAgent={startAgent}
      >
        <BudgetGauge world={world} />
        <div className={styles.tools}>
          <button aria-pressed={panel === "guide"} onClick={() => toggle("guide")}>
            Map guide
          </button>
          <button aria-pressed={panel === "log"} onClick={() => toggle("log")}>
            Event log
          </button>
        </div>
      </Crew>

      <main className={styles.map}>
        <WorldMap
          buildings={town.buildings}
          unpushed={town.unpushed}
          links={town.links}
          open={town.open?.project ?? null}
          selectedId={agent?.id ?? null}
          covered={boxHeight > 0 ? boxHeight + BOX_MARGINS : 0}
          onSelect={talkTo}
          onEnter={visit}
          onLeave={town.leave}
          onJoin={town.join}
          onSeparate={town.separate}
        />
        <MapActions town={town} onNewAgent={startAgent} onProjects={() => toggle("projects")} />
        {(isStartingAgent || agent) && (
          <div className={`paper ${styles.box}`} ref={boxRef}>
            {isStartingAgent ? (
              <NewAgentForm
                newAgent={newAgent}
                projects={town.buildings}
                elsewhere={town.elsewhere}
                onClose={() => setIsStartingAgent(false)}
              />
            ) : (
              agent && (
                <DialogueBox
                  agent={agent}
                  home={labelOf(agent.project)}
                  asks={asksOf(agent.id)}
                  messages={messages}
                  onAnswer={asks.answer}
                  onDetails={() => toggle("agent")}
                  onClose={stopTalking}
                />
              )
            )}
          </div>
        )}
      </main>

      {panel === "agent" && agent && (
        <SidePanel title={agent.name} onClose={closePanel}>
          <AgentFocus key={agent.id} agent={agent} />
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
        </SidePanel>
      )}
      {panel === "projects" && (
        <SidePanel title="Projects" onClose={closePanel}>
          <ProjectLinks
            links={town.links}
            labelOf={labelOf}
            onJoin={town.join}
            onSeparate={town.separate}
          />
          <AddProject
            projects={town.elsewhere}
            onAdd={town.add}
            onChooseFolder={() => void town.addFolder()}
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
