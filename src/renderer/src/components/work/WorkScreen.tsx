// The full-size place to work on one task, beside the map. Verified live.

import { useEffect, type RefObject } from "react";
import { agentActivity } from "../../../../core/text/agent-activity.ts";
import type { WorkScreenModel } from "../../hooks/use-work-screen.ts";
import { AgentAsk } from "../AgentAsk.tsx";
import { AgentFoot } from "../AgentFoot.tsx";
import { AgentHead } from "../AgentHead.tsx";
import type { Talk } from "../talk.ts";
import type { WorkViewId } from "./work-view.ts";
import { WORK_VIEWS } from "./work-views.ts";
import styles from "./WorkScreen.module.css";

interface WorkScreenProps {
  boxRef: RefObject<HTMLElement>;
  talk: Talk;
  /** The one of `WORK_VIEWS` to show. */
  view: WorkViewId;
  screen: WorkScreenModel;
}

export function WorkScreen({ boxRef, talk, view, screen }: WorkScreenProps): JSX.Element {
  const { agent, copies, trusted, onTrustProject } = talk;
  const shown = WORK_VIEWS.find((v) => v.id === view);
  // What opened it is gone, and the keyboard with it.
  useEffect(() => boxRef.current?.focus(), [boxRef]);
  return (
    <section
      className={`paper ${styles.screen}`}
      ref={boxRef}
      tabIndex={-1}
      aria-label={`Work screen, ${agent.name}`}
    >
      <AgentHead talk={talk} closeLabel="Back to the map" onClose={screen.close} />
      <nav className={styles.views} aria-label="Work screen">
        {WORK_VIEWS.map(({ id, label }, i) => (
          <button
            key={id}
            aria-pressed={id === view}
            aria-keyshortcuts={`${i + 1} Meta+${i + 1} Control+${i + 1}`}
            onClick={() => screen.show(id)}
          >
            <kbd aria-hidden>{i + 1}</kbd> {label}
          </button>
        ))}
        <button
          className={styles.mapToggle}
          aria-pressed={screen.isMapHidden}
          aria-keyshortcuts="M Meta+B Control+B"
          onClick={screen.toggleMap}
        >
          <kbd aria-hidden>M</kbd> Hide map
        </button>
      </nav>
      <div className={styles.view} key={`${agent.id} ${view}`}>
        {shown && <shown.View {...{ agent, copies, trusted, onTrustProject }} />}
      </div>
      <div className={styles.answer}>
        <p className={`status-${agent.status}`} aria-live="polite">
          {agentActivity(agent)}
        </p>
        <AgentAsk talk={talk} />
        <AgentFoot talk={talk}>
          {agent.status !== "exited" && agent.parentAgentId === null && (
            <button
              title="Ends the whole session. The agent leaves the map."
              onClick={() => window.promptopolis.stopAgent(agent.id)}
            >
              End session
            </button>
          )}
        </AgentFoot>
      </div>
    </section>
  );
}
