// What everything on the map stands for, and where it comes from.

import styles from "./MapGuide.module.css";

interface Entry {
  readonly thing: string;
  readonly meaning: string;
}

const PLACES: readonly Entry[] = [
  { thing: "Library", meaning: "Reading and searching" },
  { thing: "Forge", meaning: "Writing and editing files" },
  { thing: "Gym", meaning: "Running tests, builds and checks" },
  { thing: "Harbor", meaning: "Git: commits, pushes and pull requests" },
  { thing: "Camp", meaning: "Thinking, waiting, and everything else" },
];

const SIGNS: readonly Entry[] = [
  { thing: "An island", meaning: "A project you have used with Claude" },
  { thing: "A bigger island", meaning: "More Claude sessions: 5 or more, then 25 or more" },
  { thing: "A bare island in clouds", meaning: "No Claude sessions there yet" },
  { thing: "A person", meaning: "An agent, at the place for the work it is doing" },
  { thing: "A yellow hard hat", meaning: "A Worker: it can do a whole task" },
  { thing: "A green hat with a brim", meaning: "A Lookout: it can only read and search" },
  { thing: "A boat", meaning: "A task, with its sail in its agent’s color" },
  { thing: "Sail up, sail down", meaning: "Its agent is at work, or waits for your next message" },
  { thing: "A yellow or red flag on a boat", meaning: "The task needs your answer, or it failed" },
  {
    thing: "A boat at the pier, with crates on deck",
    meaning: "Its task is done, and its own copy holds changes for you to review",
  },
  { thing: "You, in the captain’s cap", meaning: "The island you have open" },
  { thing: "A small person", meaning: "A helper another agent started" },
  { thing: "A lit place", meaning: "Somebody is working there now" },
  { thing: "“!” over an agent", meaning: "It needs your answer" },
  { thing: "“×” over an agent", meaning: "Something it did failed, or it was cut off" },
  {
    thing: "Crates at the Harbor",
    meaning: "Commits you haven't pushed, one crate each, up to six",
  },
  { thing: "Rain on the Gym", meaning: "The last test or build an agent ran there failed" },
  { thing: "An overgrown island", meaning: "Nobody has worked there for 30 days" },
  { thing: "“1 outside” on a sign", meaning: "A Claude session you started somewhere else" },
  { thing: "Joined land", meaning: "Projects you said belong together" },
  {
    thing: "A bridge",
    meaning: "Also joined, where land doesn't fit or several projects share a library",
  },
  {
    thing: "A dotted sandbar",
    meaning:
      "One project uses or contains the other, or their names match. Nothing is built until you join them",
  },
  { thing: "Your ship", meaning: "The island you opened last" },
];

const CONTROLS: readonly Entry[] = [
  { thing: "Click an island", meaning: "Sail there" },
  { thing: "Click an agent", meaning: "Talk to it" },
  { thing: "Click yourself", meaning: "Change your name, look or role" },
  { thing: "N, or Command+J while typing", meaning: "Go to the next agent that needs you" },
  {
    thing: "1 to 5, or Command and the number while typing",
    meaning:
      "Open the work screen of the agent you talk to: conversation, changes, branch, run, journal",
  },
  {
    thing: "Arrow keys, Enter and O in a changed file",
    meaning: "Move over its lines, comment on one, open it in your editor",
  },
  { thing: "M, or Command+B while typing", meaning: "Hide the map beside the work screen" },
  { thing: "Drag or arrow keys", meaning: "Move the map" },
  { thing: "Scroll, pinch, + and −", meaning: "Zoom" },
  { thing: "Escape", meaning: "Close what is open, then show the whole sea" },
];

export function MapGuide(): JSX.Element {
  return (
    <div className={styles.guide}>
      <Section title="Places" entries={PLACES} />
      <Section title="On the map" entries={SIGNS} />
      <Section title="Getting around" entries={CONTROLS} />
      <p>Trees, rocks and flowers are only scenery.</p>
    </div>
  );
}

function Section({ title, entries }: { title: string; entries: readonly Entry[] }): JSX.Element {
  return (
    <section>
      <h3>{title}</h3>
      <dl>
        {entries.map(({ thing, meaning }) => (
          <div key={thing}>
            <dt>{thing}</dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
