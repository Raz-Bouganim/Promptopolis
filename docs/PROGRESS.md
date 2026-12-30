# Promptopolis — progress

Running record between sessions. `/kickoff` reads this, `/wrap-up` updates it.
The spec is `VISION.md`. The always-on rules are `CLAUDE.md`.

## Next up

**Phases 0, 1, 1.5 and 2 are merged; the app is rebranded to Promptopolis** (PR #8 —
code identifiers `PromptopolisEvent` / `PromptopolisBridge` / `window.promptopolis`, package
name, window title, icon, favicon, color tokens), and the GitHub repo is now
`Raz-Bouganim/Promptopolis` (old `PokeHub.ai` URLs redirect). Older entries keep the name
PokeHub. CI must be green to merge into `main` (ruleset). `docs/STANDARDS.md` is the
code-conventions authority; keep `npm run check` green before every commit.

**START HERE next session:** wave 2, below. The goal is to work in Promptopolis all day (`VISION.md`,
"Direction" and "Build order"). One thread per part, each with its own PR.

**Wave 1, safe to leave running**, approved on 2026-12-26, is merged:

1. Tasks (PR 40) — a git worktree and branch per task, one task list across islands, each task a boat. A
   copy with unsaved work is never deleted.
2. Roles and permissions (PR 39) — Worker and Lookout replace the five classes; each project is "Ask me
   first" (until you choose) or "Auto mode", and a push or pull request always asks. Auto mode
   passed its check with a real login on 2026-12-27. Done.
3. Installed app (PR 41) — opened from the Dock.
4. Alerts — Mac notifications and a key to the next agent that needs you. Done.
5. Sessions that survive — every task is back after closing the app or a crash, and a message or
   Continue goes on with it. Built.

Done when three tasks run in one project, the app is closed and reopened, and all three continue.

**Wave 2, finish the work here**, approved on 2026-12-29. The work screen and its four
parts are built. Each part has its own place:

| Part | Its place |
|---|---|
| Review: changed lines, comments to the agent, boats dock in the harbor | `components/work/changes/` |
| Pull requests: commit, open, checks, merge | `components/work/branch/` |
| Run: terminal, run and test buttons, website preview | `components/work/run/` |
| Better messages: images, file picker, commands, model choice | `components/message/`, `MessageForm`, `use-messages.ts` |

- A view gets the agent and `copies`. Anything more it reads in a hook of its own, not through `App.tsx`.
- New channels go in their own `shared/<part>-ipc.ts` and `main/<part>-handlers.ts`, so `shared/ipc.ts`,
  `preload/index.ts` and `main/index.ts` get a line each.
- A view that needs a key for itself, such as Escape in a terminal, calls `preventDefault()` on it.
  The app's shortcuts leave such a key alone.
- A view is unmounted when you open another one or another agent, so what must go on lives in `main/`.

**Saved logs** — the event log panel says how much the ended sessions take up and deletes them. The logs of
open tasks stay, because continuing needs them.

Waves 3-4 are proposed, not approved.

Phase 3 (World) is done: truthful map, honest agents, your town, engine update, terminal agents, the
island map, you and your roster ("Done" below). Replay, levels and badges are postponed.

Backlog, in rough priority order:
- Swap the hand-rolled `Markdown.tsx` for `react-markdown` **only if** the transcript becomes
  central and the mini-renderer's gaps (nested lists, task lists) start to bite. Not now.

Reference notes (paths as of the Phase 1.5 refactor — see `docs/progress-archive.md`, 2026-09-05):
- `docs/STANDARDS.md` is the code-conventions doc (architecture boundaries, sanctioned design
  patterns, file org, TS, naming, React, purity, errors, JSDoc, testing). `npm run check` =
  typecheck + lint (`--max-warnings 0`) + format:check + test; run before every commit.
  `npm run lint:fix` / `npm run format` autofix. `eslint.config.js` carries the import-boundary
  table and a few tuned rules (comments explain each).
- The renderer is `src/renderer/src/`: `App.tsx` (thin shell: what is selected, what is
  open) + `components/`, each `.tsx` with a co-located `*.module.css`, + `hooks/` +
  `styles/global.css` (tokens, buttons and fields, `.room`/`.status-*`, imported **before** any
  component module in `main.tsx` so modules can override). `Crew` is the column beside the map.
  Over the map lie `MapActions` and one box: `DialogueBox` or a form (`NewAgentForm`,
  `SaveAgentForm`, `YouForm`, all in `BoxForm`). `SidePanel` holds `RawLog`, the projects,
  `RosterPanel` or `MapGuide`. The work screen (`components/work/`) takes the place beside the map,
  which shrinks to a strip or hides. It and `DialogueBox` share `AgentHead`, `AgentAsk` and `AgentFoot`
  (with `MessageForm`). Keys: `shortcuts.ts` says which key means what, `use-shortcuts.ts` listens. `.paper` is the cream surface: it redefines the color tokens.
  A new thing on the map needs its line in `MapGuide`. `use-town.ts` holds the town and
  which island is open (`null` = the whole sea). `WorldMap` shows both, on one canvas; `IslandSigns` puts a DOM
  button over each island, and is a plain list of projects when there is no WebGL.
  `cx.ts` joins class names (CSS Module lookups are `string | undefined`).
- `WorldMap.tsx` is only the Pixi lifecycle; the drawing lives in `components/world-map/`:
  `art/` draws every picture in code, pixel by pixel, without Pixi; `island/` makes a project's
  island from its path (layout, coast, ground, scenery), also without Pixi; beside them,
  `map-view.ts` ties the camera, the islands, the ship and the labels together, `archipelago.ts` keeps
  every `isle.ts`, `sea/water.ts` is the water shader, `sea/chart.ts` draws the whole sea small,
  `sea/small-map.ts` draws the map in the corner,
  `links/` decides what ties two islands together (`crossings.ts`), where it goes (`plot-crossings.ts`,
  pure) and draws it. An island's picture ends in open water, so joined land is drawn in three pieces
  that agree because each pixel is worked out from its place in the sea (`island/neck.ts`).
  `sea/geography.ts` and `sea/voyage.ts` say where islands lie and how the ship sails (pure), `crew.ts` draws agents and `walk.ts` moves them (pure).
- To see the map in the cloud, Chromium and Electron need software WebGL:
  `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- The town is laid out by `core/town.ts` `layOutTown()` (pure) from the world, the project history
  and the saved choices. No fences/compounds yet — that's a later slice.
- `npm run spike -- --cwd <repo> --class <Class> --prompt "…"` exercises the whole pipe
  headlessly (no Electron, no map) and prints world state per event — best for debugging the
  reducer. It `stop()`s itself on the first `agent.stream_closed`, skips any question the
  agent asks, and does not exercise follow-up.
- `npm run dev` also serves the renderer at `localhost:5173`; it survives a missing preload
  bridge (empty world, no crash), so the map is eyeballable in a plain browser.
- `src/core/text/` holds the shared pure text helpers, one concern per file: `bubble-line.ts`
  (`bubbleLine()`, markdown-aware one-liner), `tool-labels.ts` (`toolTarget()`, `toolKind()`),
  `summarize-tool-output.ts` (`summarizeToolOutput()` — duck-types the SDK's per-tool
  `tool_use_result` into the journal's `+N / -M` / line / match summaries; see Gotchas for the
  SDK quirks), `agent-color.ts` (`agentHue()` / `agentColor()`). The raw-log panel
  (`components/RawLog.tsx`) deliberately does *not* use `bubbleLine` — its own literal
  `firstLine` keeps the log faithful.
- Trusting a project: what a project brings along for Claude Code (settings, hooks, MCP servers, agents,
  `CLAUDE.md`) loads only once the user trusts it, because it can run commands without asking.
  `main/project-trust.ts` `isTrusted()` decides: trusted here (`trusted` in `town.json`) or already in
  Claude Code (`~/.claude.json`, read only). Anything new that runs a project's own code asks it too.
- The Run view (`components/work/run/`): `main/run-handlers.ts` wires three parts. `terminals.ts` owns every
  terminal, so they go on while no view shows them; `terminal-process.ts` starts one with node-pty, without a
  shell around a command; `site-preview.ts` draws a website of this computer over the window, in a
  sandboxed view without a preload. `core/run-commands.ts` lists what a project can run (a toolchain is one
  line there), and `core/local-sites.ts` is the only judge of what the preview opens. Nothing a
  terminal prints is written to disk.
- Roles: `src/core/agent-class/` — one `AgentClassPolicy` per role (`worker.ts`, `lookout.ts`),
  `shared-work.ts` (which calls are a push, a change on GitHub, a release or a deploy) and `registry.ts`. The field is still
  called `agentClass`, in events and saved files. Permissions per project: `core/trust.ts`, saved as
  `trust` in `town.json`. `npm run try-auto-mode` checks auto mode with a real login.
- Main: `src/main/agent-supervisor.ts` (`AgentSupervisor` owns the agent Map + pending asks;
  Electron injected via `SupervisorHooks`) + `spawn-id.ts` (pure `slug` / `normalizeCwd`,
  unit-tested). `index.ts` is just window + IPC wiring.
- To inspect what the SDK's `tool_use_result` actually looks like for a given tool (its `.d.ts`
  comments alone aren't reliable — see Gotchas), write a throwaway `scripts/_dump-<x>.mjs` that
  calls `query()` directly with `canUseTool: async (_n, i) => ({ behavior: "allow",
  updatedInput: i })` and logs `msg.tool_use_result` on `type: "user"` messages. Faster than
  guessing, and how two live miscounts were caught this session. Delete the script when done —
  it's a debugging aid, not part of the app.
- Restart `npm run dev` fully between runs — StrictMode remount + Pixi async init is fragile.
- Renderer main chunk is ~1.15 MB now that Pixi is bundled (past Vite's 500 kB warning).
  Code-split before Phase 4 packaging; ignore until then.

## Done

_Newest first, one line each. Full detail for everything up to 2026-09-11 is in
`docs/progress-archive.md`._

- **2026-12-30** — Run view: buttons for the project's own run and test commands, a terminal in the agent's folder,
  and a preview of the website it serves. Commands need a trusted project, and main reads the script again
  on every click: one that changed since it was shown is refused. Closing the window ends them all.
- **2026-12-30** — A message can carry images (picked, pasted or dropped), name project files with `@`, start
  with a `/` command and switch the model, in the message box and in New task (`components/message/`). Claude
  Code does the work behind all four; `model.set` logs which model answers.
- **2026-12-30** — A task's work goes from changed files to merged in the Branch view: pick files and commit, push
  and open a pull request, follow its checks, merge on a second click. `agent/work-branch.ts` runs git and
  `agent/github.ts` the user's own `gh`; `main/branch-work.ts` does one thing at a time per folder and keeps a
  failure while no view is open. A merge names the commit you saw, so GitHub refuses it when a newer one was
  pushed. Pull requests from a fork aren't found, and a push only ever goes to `origin`.
- **2026-12-30** — Review a task's changes: every changed line in the Changes view, comments on lines that go to
  the agent as one message, and the file opens at the line in an editor each person chooses. A finished task with
  changes docks beside the pier with crates aboard and says "Done, ready for your review".
- **2026-12-29** — Signs on the map stay whole at its edges and off the bridges of other islands
  (`links/sign-places.ts`). A bridge that ran behind a third island's sign made that island look joined.
  A sign that can't stay over its island goes below it, or slides aside.
- **2026-12-29** — A work screen beside the map: conversation, changes, branch, run and journal of one task,
  with what the log and git already say. 1 to 5 opens it, M hides the map, Escape goes back. It replaces the
  conversation side panel, whose short list of recent tools was the end of the journal.
- **2026-12-27** — Sessions survive closing the app. Closing writes `agent.suspended`, not `agent.exited`, and
  the next launch shows every session whose log has no `agent.exited` and that Claude Code still has
  (`agent/open-sessions.ts`). Nothing starts by itself: the first message resumes the session in the same log and
  copy (`agent/continue-session.ts`). A process that dies suspends its session too, so it can go on. Resuming with the
  copy missing makes Claude Code work in the project itself without a word, so that is refused. Only one
  Promptopolis can use a data folder at a time; run a second one with `--user-data-dir`.
- **2026-12-26** — Two roles instead of five classes: Worker (whole task) and Lookout (reads only); saved
  agents with an old class still load. Each project asks first or uses Claude Code's auto mode, set in
  the Permissions panel or the New agent form, also for running agents. A push or a pull request always asks.
- **2026-12-26** — Each task gets its own copy (git worktree) and branch. Claude Code makes the copy (`--worktree`),
  so its own rules for copies apply; agents and settings are read from the original, because a copy lacks files that
  aren't committed. The crew list is now a task list, and each open task is a boat. Promptopolis only removes a copy
  when asked, and never one with unsaved work.
- **2026-12-26** — Installed Mac app: `npm run install:mac` packs it (`scripts/package-app.ts`, ad-hoc
  signed) and moves it to Applications. Opened from the Dock it has no terminal environment, so
  `main/shell-environment.ts` asks the user's shell for it. CI installs the app on a Mac and opens it
  (`scripts/check-packaged-app.ts`). The packed app only gets `dependencies`, not peer dependencies, so
  `zod`, which the Agent SDK imports, is listed there.
- **2026-12-26** — Alerts: a system notification and a Dock badge when an agent needs you, stops or finishes
  while you are elsewhere (`main/alerts.ts`; a Mac shows them only for a signed app), and N (Command+J while
  typing) goes to the next one with its answer box open. `core/needs.ts` holds the one order they share.
- **2026-12-26** — Fixes from the second Mac check: island sizes further apart (land about 1, 2 and 3 to 1),
  HP measured against the smaller window Claude Code says comes next (`autoWindowAhead`, internal; replaces the
  second reading after 5 s, which didn't help), signs keep clear of the title and the small map, and
  commits count as unpushed before a remote's first push too.
- **2026-12-26** — Join any two projects: a "Join islands" button on the map opens a panel with a form,
  the suggestions and what is joined. Folder names that are parts of one product (`shop-web`, `shop-api`)
  are suggested too (`core/related-names.ts`).
- **2026-12-26** — Fixes from the second Mac check: an agent with an open ask stays "needs you" while its
  other calls start and finish; an ask says in plain words what the agent wants, in which folder, and why
  Claude Code asked (a Scout asks before it reads outside its project); code inside bold text; table
  columns no longer break words.
- **2026-12-26** — Island map, part 4, second half: joined neighbors share land with a road, other joined
  projects get a bridge (too far, a shared library, or land that would close a ring and shut ships
  in), and a suggested link is a dotted sandbar with Join and No on the map (`world-map/links/`).
- **2026-12-26** — Island map, part 4, first half: an island grows with the project's sessions (small, 5,
  25), a project with none is bare land under clouds, and crates at the Harbor are commits no
  remote has (`agent/unpushed-commits.ts`, read every 10 s). `IslandLook` is all an island is drawn from.
- **2026-12-26** — You and your roster: a character with a name, look and role (`core/you.ts`, `you.json`),
  standing at the pier of the open island; its role is told to every new agent. A roster panel lists the
  agents in `.claude/agents` (yours and the project's), starts them, and saves new ones as files.
- **2026-12-26** — Fixes from the first Mac check of the frame: the New agent form offers the known
  projects (or a folder picker) instead of a path to type; idle and interrupted agents say so;
  an island names the terminal sessions running on it; context is measured again 5 s after a
  turn, because Claude Code can first report the model's whole window as the limit.
- **2026-12-26** — Island map, part 3, the frame: a crew list with whoever needs you first, a dialogue box
  over the map to answer, message, interrupt or start agents, a small map, a map guide, and side
  panels for the conversation, the event log and projects. Asks no longer open a modal dialog: closing one
  leaves the agent waiting in the crew list. The composer bar and the two-column layout are gone.
- **2026-12-24** — Island map, part 2: every project is an island in one sea, with a sign saying who needs
  you, what failed, or when it was last used. Click one to sail there, zoom out for the whole
  sea. It replaces the town cards; adding, hiding and linking projects stay below the map.
- **2026-12-24** — Island map, part 1: inside a project you see its island (`components/world-map/`),
  made from the project's path, with moving water, agents walking to their work, zoom, drag and
  following the selected agent. Rain on the Gym = the last test or build failed; overgrown = not
  used in 30 days. The room rectangles and circles are gone.
- **2026-12-24** — Links between projects (`agent/project-links.ts`, `core/links.ts`): the town suggests a pair
  when one uses the other's npm package or sits inside its folder, and the user joins them or says
  they're not related. Answers are kept in `town.json`. It is the data for the island map's joined land.
- **2026-12-24** — A building shows when the last test or build an agent ran there failed (`core/checks.ts`,
  `exitCode` on `tool.finished`), kept across launches by rereading the latest 40 logs. It is the
  data for the island map's storms.
- **2026-12-24** — `ToolSearch` for every class, so connector tools load when needed instead of all at
  the start (a Scout on the owner's Mac began at 348k tokens).
- **2026-12-24** — Terminal agents: Claude Code sessions started elsewhere show in their buildings as
  hollow dots, with what they wait for, view only (`agent/outside-sessions.ts`).
- **2026-12-24** — Engine update: one streaming-input `query()` per session, with `interrupt` beside
  `end`; `AskUserQuestion` answered in a question dialog; `Skill` for every class; a failed turn
  leaves the agent erroring instead of ending it.
- **2026-12-24** — World step 3, your town: buildings from Claude Code's session history
  (`agent/project-history.ts`), add / hide, enter a building to fill in its path, idle and
  untouched states, travel to an agent from the agent list.
- **2026-12-23** — World step 2, honest agents: HP bar from `getContextUsage` (new
  `context.measured` event), a class guide under the composer, class limits in a `PreToolUse` hook.
- **2026-12-23** — World step 1, truthful map: a shell-command-to-room table, the hall in the
  middle of the map with its own label strip, suggested and enforced unique agent names, exited
  agents off the map.
- **2026-12-20** — Background work (Agent SDK 0.3.348, PR #7 merged): after a turn the agent
  is `waiting` until its stream closes (new `agent.stream_closed` event), so a parent with a
  background subagent or Bash keeps its resumed answer; subagents still live when the stream
  closes or the session is torn down are ended; a subagent's own exit no longer marks the root
  session finished; `stop()` aborts that open stream.
- **2026-12-15** — Project stabilization. PR #4: CI (`check` + `build`, Ubuntu + macOS),
  Dependabot (weekly, grouped, majors ignored, Agent SDK separate), npm audit 13 → 0, Electron
  45.0 → 45.7, Node pinned (`.nvmrc`, `engines`), README. Repo settings: Dependabot alerts +
  security updates, secret scanning + push protection, "Protect main" ruleset (PR + both CI
  jobs). Rebranded to **Promptopolis** (PR #8). Claude setup PR #9: CLAUDE.md no
  longer `@`-imports VISION/STANDARDS, commands moved to `.claude/skills/`, shared
  `.claude/settings.json`, coding-standards + standards-review skills vendored into the repo,
  this file trimmed.
- **2026-10-21** — Dependency security upgrade (PR #3): Electron 33 → 45, electron-vite 2 → 6,
  Vitest 2 → 5, Vite 8; `postinstall` runs `install-electron`.
- **2026-09-11** — Phase 2 (Parallel) merged (PR #2): subagent tethering, town overview,
  rate-limit budget gauge, quantified encounter dialog.
- **2026-09-05** — Phase 1.5 coding-standards refactor merged (PR #1); Phase 1 (Legibility)
  verified end to end.
- **2026-08-30** — Phase 0 spike passed both bars.
- **2026-08-29** — Vision and architecture specified; Phase 0 scaffold built.

## Decisions

- **2026-12-30** — **The website preview only opens addresses on this computer**, so a page can't turn it into a
  browser that looks like part of the app. A login that goes through another site needs the user's own
  browser, one button away.
- **2026-12-30** — **What a program asks a terminal is answered once.** A view that opens again gets the old output
  marked as such, or xterm would answer the questions in it again, as if the user typed.
- **2026-12-30** — **The log keeps an image's name, not the image.** Claude Code keeps the image in its own
  session. Images are shrunk to 2000 px in the window, because Claude Code refuses larger ones it can't shrink.
- **2026-12-30** — **Commands and models come from a running agent of the project, or else from a Claude Code
  started only to ask** (`agent/session-choices.ts`). That one loads only the user's settings, without hooks or MCP
  servers, because a project's settings can run commands. So a project's own commands are listed only
  while an agent runs in it. Measured on SDK 0.3.352: the full settings ran the project's `SessionStart` hook and
  MCP server before any message.
- **2026-12-30** — **The model isn't saved here.** Claude Code brings it back when a session continues.
- **2026-12-30** — **A copy's changes are counted from where its branch left the project**, committed or not. A
  folder without its own copy shows what isn't committed, whoever changed it, so such a task never docks.
- **2026-12-30** — **No editor is assumed.** The choice is an app picked in a file dialog, saved in `editor.json`; until
  then the Mac's default text editor opens. Terminals are refused, because they would run the file.
- **2026-12-30** — **`@pierre/diffs` draws the changed lines** (Apache-2.0), loaded when the view opens. Unsent comments
  live only in the open window: a reload loses them.
- **2026-12-26** — **A project nobody set asks first**, and the map counts how many aren't set. Nothing on disk
  says which projects are a client's, so the app doesn't guess.
- **2026-12-26** — **Pushes are caught by the `PreToolUse` hook returning `ask`**, which reaches `canUseTool` in
  auto mode too and beats the user's allow rules. It reads the command, so a push inside a script or a
  git alias isn't recognized; there only auto mode's own check stands.
- **2026-12-26** — **Auto mode comes with `blockReads/WritesOutsideWorkingDirectories`**, because it otherwise reads
  other projects without asking. Taking a running agent back to asking keeps the block: Claude Code
  doesn't lift it mid-session. `askWhenAutoModeCannotCheck` turns an unavailable check into an ask.
- **2026-12-26** — **A roster agent runs through the SDK's `agent` option**, so its model, instructions and
  other fields work as in a terminal. Measured against a stand-in API: its `tools` and the class's are
  both limits, its instructions replace Claude Code's own (none keeps them), and the role is added to
  either. An unknown name runs a plain agent without an error, so `AgentSupervisor` checks it first.
- **2026-12-26** — **Every session asks for the `claude_code` system prompt.** Without it the SDK sent about
  200 characters of instructions, so agents worked without Claude Code's own.
- **2026-12-26** — **A saved class is the file's tool list plus `promptopolisClass`**, a field Claude Code
  ignores. The list alone can't tell Runner from Keeper. A file without it gets the narrowest of
  Reviewer, Scout and Builder that has its tools. A tool list also shuts out MCP tools; `mcp__*` doesn't
  bring them back, only a server's own name does.
- **2026-12-26** — **`yaml` is a dependency** because people write agent files by hand. Headers that aren't
  valid YAML are read line by line, as Claude Code accepts them.
- **2026-12-24** — **An island's place in the sea is saved** (`berths` in `town.json`, `core/berths.ts`), because
  islands must never move and the history's order changes daily. It is only a number per project;
  losing the file just lays the sea out again.
- **2026-12-24** — **The whole sea is its own drawing at a ninth of the size** (`sea/chart.ts`), not the
  close-ups shrunk, so it stays crisp. Close-ups are drawn in a worker and the latest six are kept.
- **2026-12-24** — **The open island changes only by clicking one, or by zooming in on it or out to the
  sea.** Dragging past another island changes nothing, so a prompt can't go to the wrong project.
- **2026-12-24** — **An island is a function of the project's path.** Its coast, arrangement, trees and
  roofs come from a hash of it, so a project looks the same every time with nothing saved.
- **2026-12-24** — **All map art is drawn in code**, replacing the plan to recolor CC0 tiles: the
  approved look needs land of any shape, and code has no license to track. The label font is
  Jersey 15 (OFL), bundled with its license.
- **2026-12-24** — **Headgear shows the class, the coat shows the agent's own color.** A place lights
  up only while an agent stands there. Text always shows the real place at once; walking is visual
  and lasts at most 2.6 seconds.
- **2026-12-24** — **The map says Harbor and Camp for `center` and `hall`** (`core/text/place-names.ts`),
  as in the approved design. Ids in events and the room table keep their names, so old logs replay.
- **2026-12-24** — **The map needs WebGL and says so when there is none.** The water is a shader, and
  Pixi's fallback renderer can't draw it. The rest of the app works without the map.

- **2026-12-24** — **Sessions started elsewhere are a reading, not events.** Like the project history,
  they come from Claude Code each time and are never logged, so there is no copy of them to go stale.
  They have no room or sprite, because `claude agents --json` doesn't say what a session works on.
- **2026-12-24** — **Read every 5 seconds, only while the window is visible**, with the program the
  Agent SDK ships: an app opened from the Dock doesn't get the user's `PATH`. Watching
  `~/.claude/sessions` would be cheaper, but its files aren't a documented interface.
- **2026-12-24** — **One streaming-input `query()` per session** replaces one resumed `query()` per
  turn, so a turn can be interrupted and a message can land mid-turn (the agent reads it at its
  next tool step). The cost: an idle agent keeps its `claude` process until you end it.
- **2026-12-24** — **"Nothing is running" = session state `idle` and no background tasks**
  (`agent/quiet-watch.ts`); that is when `agent.stream_closed` is logged. The kind kept its name so
  older logs still replay. When a background task ends, an agent reads as idle for a few
  milliseconds before it resumes.
- **2026-12-24** — **A failed or interrupted turn is not an exit.** `agent.turn_finished` carries
  `outcome`; a failed one settles as `erroring` with `turnError` until the next message.
- **2026-12-24** — **Questions are permission asks with answers.** `AskUserQuestion` reaches
  `canUseTool`, and the answers go back in `updatedInput`. Allowing one without answers counts as
  skipping it, so a headless run never invents an answer.
- **2026-12-24** — **Every class has `Skill`; only an open shell runs a skill's embedded commands.**
  Runner and Keeper get `disableSkillShellExecution`. A skill's own frontmatter hooks still run for
  any class: Claude asks first, and they are the user's files, like hooks in project settings.
- **2026-12-24** — **A project is a repository's main checkout.** Subfolders and worktrees share its
  building (`agent/project-root.ts`), and `agent.spawned` records it as `project`. It is resolved
  from `.git` when the agent starts, not guessed from path prefixes, because a session run in the
  home folder would otherwise swallow every project below it.
- **2026-12-24** — **The town saves only hidden and added projects**, in `town.json` under Electron's
  `userData`. Deleting it just resets the town. The rest comes from the history, read once per launch.
- **2026-12-24** — **Buildings keep the history's order** and don't move when an agent starts, so a
  project stays where you last saw it. Hiding one doesn't pull in the next, and a hidden project
  shows again while an agent is in it. This replaces the 2026-09-08 "one-project world has no town".
- **2026-12-23** — **The class guard reads shell syntax and refuses what it can't read**
  (`shell-segments.ts`), instead of splitting on separators. Commands inside `$(...)`, backticks
  and `<(...)` are checked like any other, a gated class can never redirect into a file, and quoted
  text is data, so a Keeper can commit with a multi-line message. Still open: git and the Runner's
  tools can run other programs by themselves (`git rebase --exec`, `npx <anything>`).
- **2026-12-23** — **HP is the room left before compaction, not of the full window.** The limit is
  `maxTokens` minus the auto-compact buffer, so an empty bar means "compacts now". `modelUsage`'s
  `contextWindow` is not a substitute: it said 1M where the session's real maximum was 400k.
- **2026-12-23** — **Class limits are a `PreToolUse` hook with `onFailure: "block"`**, no longer part
  of `canUseTool`. Reproduced first: with `Bash(*)` in the user's settings, `canUseTool` was never
  called and a write ran. The hook also makes every class but Builder ask before an MCP tool, which
  the `tools` cap doesn't cover. `cd` joined the Runner and Keeper lists, since the hook now also
  sees the read-only commands Claude Code used to approve by itself.
- **2026-12-23** — **`Location` is a room or `"hall"`; `route` is gone.** Work no room covers
  (`npm install`, web, MCP, dispatching a subagent) moves the agent to the hall instead of leaving
  it wherever it last was, which claimed the wrong kind of work. Locations are derived, never
  logged, so old logs replay unchanged.
- **2026-12-23** — **Shell commands get a room from the programs they run** (`core/bash-rooms.ts`),
  not from words anywhere in the text. Its parser is separate from the class guard's
  `shellSegments` on purpose: that one refuses what it can't read, this one makes its best guess.
- **2026-12-23** — **Exited agents leave the map** and stay in the agent list. The town cards
  don't show them either (since step 3).

- **2026-12-20** — **`idle` means the stream closed, not the turn finished.** Between
  `agent.turn_finished` and `agent.stream_closed` the agent is `waiting`: background work (a
  subagent, a backgrounded Bash) runs in that stream and the SDK resumes the agent on it.
  Deriving `waiting` from live subagent sprites instead missed background Bash and could stick
  on a child whose `task_notification` never came.
- **2026-09-11** — **The encounter dialog's quantification never touches the filesystem** — no
  glob expansion, no `fs.readdir` walk to turn `rm -rf ./dist` into a real "214 files" count.
  `toolImpact` derives its count from the raw input text alone (line counts, literal `rm`
  arguments, segment counts); anything that would need resolving a pattern against disk shows no
  number instead of a guess. Keeps the parser pure and testable in `core/` with zero I/O risk;
  revisit only if the no-count case turns out to be the common one in practice.
- **2026-09-11** — **The rate-limit budget is world-level state, not per-agent.** It is the
  account's number; every session reports the same one. `WorldState.rateLimit` holds the latest
  and `rate_limit.updated` is the first event that folds into the world rather than an agent (the
  reporting agent still gets its seq/ts bump, since the event really is a line in its log).
- **2026-09-11** — **A rate-limit reading is kept only if it is not older than the held one**,
  compared by the two events' own `ts`. With N agents the readings interleave and replay of two
  logs can deliver the older last; the alternative — last-write-wins — would let a stale
  "plenty left" overwrite an active rate-limit, which is the worst lie this panel could tell.
- **2026-09-11** — **Only the passive `rate_limit_event` stream is consumed; the `get_usage`
  control request is not.** The passive frame already carries both windows, costs nothing, and is
  already flowing. Revisit only if a window we need stops appearing there.
- **2026-09-11** — **The gauge is absent when there is no reading, never a zeroed bar.** VISION's
  rule one: no element that could be mistaken for information. API-key / Bedrock / Vertex sessions
  have no plan windows at all, and an empty bar would read as "no budget left".
- **2026-09-11** — **`docs/STANDARDS.md` §9 now defers to global §1 for comment length**, and a
  module header is one line stating an invariant, not a description of the file's topic. Applied
  to this session's new files. Decided by the user.

- **2026-09-08** — **Only the Builder class may dispatch a subagent** (`Task`/`Agent` added to
  `builder.ts` `tools`, no other class). A Builder is already unrestricted, so a
  Builder-dispatched one-off cannot exceed the Builder itself; adding `Task` to Scout / Reviewer
  / Runner / Keeper could launder a capability through an un-gated subagent and break that
  class's hard guarantee. Revisit the restricted classes once it's confirmed whether the SDK's
  `tools` cap propagates into a subagent (if it does, Scout + Reviewer become safe read-only
  fan-out candidates). Chosen by the model, delegated by the user.
- **2026-09-08** — **A subagent's `canUseTool` ask is attributed by reusing `translate`'s own
  output**, not by re-parsing SDK messages. `translate` already resolves every
  `tool.started`/`agent.spawned` to the right sprite (root or `sub-<id>`);
  `agent/tool-call-owners.ts` indexes those drafts as `session.ts` logs them and answers
  `resolve(toolUseId)` when `canUseTool` fires. One source of the "who owns this tool call"
  logic, and it's a tiny unit-tested module rather than loose maps in `session.ts` (which
  can't be unit-tested — it imports the SDK).
- **2026-09-08** — **STANDARDS §9 rewritten toward readable-code-first / fewer comments** (with
  §6 reuse rules and §3 "prefer small exact files"). The user's call: a well-named function or
  module beats a JSDoc paragraph; comment the non-obvious only; module headers are one line.
  The existing over-commented files aren't mass-edited — they get trimmed as they're touched.
- **2026-09-08** — **`WorldMap.tsx` is split into `components/world-map/` `.ts` helpers**, not
  kept as one 400+-line file. `geometry.ts` (pure — layout maths + room data, no Pixi; could
  grow tests), `sprite.ts` (one sprite), `rooms.ts`, `render-agents.ts` (the loop + tethers);
  the `.tsx` keeps only the Pixi lifecycle. A component with real internal complexity owning a
  subfolder is now sanctioned in STANDARDS §3.
- **2026-09-08** — **`StatusDot` is a shared primitive** (round dot in the `.status-<status>`
  colour), used by `BuildingCard` now and available to the agent list / focus panel later —
  rather than each place hand-rolling a `<span>`. The map keeps its own Pixi `STATUS_TINT` hex
  (canvas needs numbers); the two are noted as matched, unification deferred.
- **2026-09-08** — **The town overview groups by `cwd`, not by a git repo root or a
  `pokehub.workspace.json` fence.** `cwd` is the only project signal an `agent.spawned` carries;
  compounds / fences / courtyards / pipes (VISION "Projects are compounds") are a later, bigger
  slice. A building is derived, throwaway (rule 2) — it exists because an agent works there.
- **2026-09-08** — **`TownView` is plain DOM, not a second Pixi canvas.** (Replaced 2026-12-24: one canvas shows both.) The town is a
  dashboard glance (same tier as the focus panel and raw log, both DOM), and two Pixi
  `Application`s mounting/unmounting on every zoom toggle is exactly the init/destroy fragility
  the gotchas warn about. `WorldMap` stays the single Pixi surface and never unmounts —
  `App.tsx` toggles the two views with `hidden`.
- **2026-09-08** — **A one-project (or empty) world has no town.** (Replaced 2026-12-24.) `useMapZoom` forces
  `view: "building"` and `focused: null` (WorldMap shows the whole world) when
  `townBuildings(world).length <= 1` — the common single-repo case is byte-for-byte unchanged,
  the town only appears when there's actually something to overview.

- **2026-09-08** — A subagent is an **`agent.spawned` with `parentAgentId` set**, not a new
  `agent.tethered` event — the SDK's `task_started` frame carries the parent link and fires
  before any child message, so the parent is always known at spawn time.
- **2026-09-08** — The subagent tether is a **line + a smaller sprite, no position offset** —
  the child stays in whatever room its own tool calls place it (that's real state, rule 1), and
  the line + size difference carry "attached to / lesser". Nudging the child toward the parent
  risks the sibling-overlap Slice 1 fixed, for marginal gain. Refinement noted, not done.
- **2026-09-08** — A subagent's PokeHub id is **`sub-<Agent-tool-use-id>`**, derived, not
  registered — the same tool-use id appears on `task_started` (`tool_use_id`), every child
  message (`parent_tool_use_id`), and `task_notification`, so `translate` stays stateless (no
  parent→child map to keep).
- **2026-09-08** — A subagent completing is **`agent.exited`** (code 0, or 1 + `reason` on
  `failed`/`stopped`), never `idle` — a one-off is gone when done and can't be followed up
  (it has no `AgentHandle`); an `idle` sprite would invite a dead-end follow-up.
- **2026-09-08** — `translate` gates the child spawn on **`task_type === "local_agent"`** —
  `task_started` also fires for backgrounded Bash (`local_bash`) and ultracode
  (`local_workflow`); `task_notification` has no such discriminator, so the reducer's
  "can't exit an unknown agent" guard filters those instead.
- **2026-09-08** — **`forwardSubagentText: true`** on the `query()` call — the default forwards
  only a subagent's `tool_use`/`tool_result` blocks (a heartbeat); we want its text/thinking
  too so a tethered sprite gets a thought bubble like any agent.
- **2026-09-08** — Deep nesting (a subagent spawning a subagent) **tethers the grandchild to
  the session root**, not the intermediate agent — `task_started` carries no parent link and
  `translate` only knows the root id. One level of visible nesting is the Phase 2 goal; revisit
  if depth-2 becomes common.

- **2026-09-05** — **`docs/STANDARDS.md` is the code-conventions authority**, one line from
  `CLAUDE.md`; it changes only when a convention actually changes, never for status. Settled
  over 4 rounds of Q&A with the user before any code moved.
- **2026-09-05** — Prettier **printWidth 100**, ESLint base **`recommendedTypeChecked` +
  `stylisticTypeChecked`** (not `strict`) — the source was already ~100, and `strict` flagged
  220 mostly-stylistic issues that aren't this codebase's problem. Both recorded in STANDARDS.md.
- **2026-09-05** — `AgentSupervisor` is a **class** (not loose module state in `main/index.ts`):
  one instance, a real "every pending `canUseTool` ask resolves exactly once" invariant, and
  testable by instantiation. Electron is injected via a `SupervisorHooks` object, never
  imported — keeps the Tauri-port surface to `index.ts` + preload.
- **2026-09-05** — Agent classes are **one `AgentClassPolicy` module per class**
  (`core/agent-class/scout.ts` …) sharing one `bash-guard.ts`. The user chose the strategy-
  module shape; the class files stay thin (a tool list, maybe a bash policy) and `bash-guard.ts`
  keeps the hard-won default-deny edge cases in one place.
- **2026-09-05** — `core/` types are **deeply `readonly`** — the compiler now enforces "the
  reducer never mutates," previously only a header comment + the test suite. Low friction: the
  code already built fresh objects/arrays everywhere (`[...xs, x]`, never `.push`).
- **2026-09-05** — Renderer styling is **CSS Modules per component** + `styles/global.css` for
  tokens and the three cross-component primitives (`.panel`, `.room`, `.status-*`). `global.css`
  is imported **first** in `main.tsx` so a module can override a primitive at equal specificity.
- **2026-09-05** — Agent identity colour is shown as a **solid `<AgentDot>` swatch** next to the
  name, not by tinting the name text — `hsl(h, 65%, 65%)` sits too close to `--fg` (`#d7d9e8`)
  for many hues to read against the dark UI. The tint stays as a secondary cue.
- **2026-09-05** — Text `.status-*` label colours are **matched to `WorldMap`'s `STATUS_TINT`**
  (working = green, exited = muted grey, …) so a status reads the same in the panels and on the
  map. Adds the four that had no colour before (`spawning`/`thinking`/`working`/`exited`).
- **2026-09-05** — The EncounterDialog "killer moment" gap and the buried map identity ring
  (both surfaced by the QA pass) are **deferred, not fixed** — the encounter one is real
  feature work (its own task) and the ring one needs an art-direction call (Phase 3). Recorded
  in Next up so they're not lost.
- **2026-09-05** — Phase 1 declared done on **split verification** (real pipeline proven
  headless via `npm run spike`; renderer proven live in Chrome via the stub), not a single
  real-agent-through-Electron run — `claude-in-chrome` can't drive the `BrowserWindow`, the two
  halves each pass, and the main↔renderer IPC is unchanged since prior sessions verified it live.
- **2026-09-05** — Chasing the "exited agent's name label doesn't render" lead stopped once
  isolation testing (a lone agent spawned+exited in its own tick) rendered fine — the failure
  only reproduced under a 12-agent single-tick synthetic batch, a load pattern real usage never
  produces (real agents spawn one at a time, each its own IPC round-trip). Recorded as a
  gotcha, not fixed — there is nothing confirmed-real to fix, and a speculative fix for an
  unreproduced cause would be guessing.
- **2026-09-05** — `normalizeCwd()` only handles the two forms actually seen live (`~` alone,
  `~/rest`), not arbitrary `~user/...` — Node's own `os.homedir()` only resolves the *current*
  user's home, and no live failure has involved another user's tilde form. Cheapest fix for the
  confirmed bug, not a general path-expansion library.
- **2026-09-05** — An abandoned journal entry (owning agent exited before its `tool.finished`
  arrived) is surfaced **at render time** (`AgentFocus.tsx` checks `agent.status === "exited"`),
  not by mutating the stored `ok`. Keeps `JournalEntry.ok: boolean | null`'s meaning intact
  ("outcome unknown") — "will never be known" is a fact about the agent's lifecycle, not a
  fourth value the tool-call outcome needs to encode.
- **2026-09-05** — `toolKind()` (`core/text.ts`) stays a **separate lookup table** from
  `rooms.ts`'s `TOOL_ROOM`, even though they overlap on Read/Grep/Glob/Write/Edit. A
  code-review finding suggested deriving one from the other; declined — they encode different
  axes (journal read/write semantics vs. spatial room assignment), and merging them would
  couple two concerns that happen to agree today but have no reason to stay identical forever
  (e.g. `WebFetch`/`WebSearch` are journal-"read" with no room at all, since the Gate room is
  deferred).
- **2026-09-05** — The journal's `alreadyJournaled`/`tool.finished` lookups stay a plain
  `.some()`/`.map()` scan over the (uncapped) array, not an id-indexed `Set`/`Map` alongside it.
  A code-review finding flagged the O(n) cost as O(n²) over a very long session; accepted for
  Phase 1 — real session sizes are dozens of calls, not thousands, and an extra index is a
  second piece of state to keep in sync for a problem that doesn't exist yet.
- **2026-09-05** — Tool-output summaries **recompute from the SDK's own returned data**
  (`content`, `structuredPatch`) rather than trusting its precomputed counts (`numLines`,
  `totalLines`) at face value. Forced by two independent live bugs this session (Grep's
  `numFiles`, Read's `numLines` — see Gotchas): a field named `numLines` is not proof it counts
  lines correctly, so anywhere the raw content is also available, count it ourselves.
- **2026-09-05** — Map sprite layout is a **computed tiling** (`tileRoom()`), not fixed
  `x + col*74` offsets. When a room holds more agents than fit in its row budget, **columns get
  narrower and labels truncate** rather than rows compressing — stacked rows overprinting each
  other's labels is the worse failure, and a too-narrow-but-readable-on-click sprite is fine.
- **2026-09-05** — Map labels truncate to **their own cell width** (`fitMono()`), not a global
  char cap. A label centred in a cell that doesn't overlap its neighbours physically cannot
  reach another sprite's label — that non-overlap is the real collision fix; `clampCenteredX()`
  only ever handled the canvas edge, never siblings.
- **2026-09-05** — Per-agent colour is a **pure hash of `agentId` → hue**, not a registry/palette
  assigned at spawn time — no state to keep in sync, and it survives a reload since it's derived
  from the id alone. Rendered as `hsl(h, 65%, 65%)` everywhere (CSS and Pixi both parse it), so
  one function feeds three call sites (raw log, agent list, sprite ring) with no duplication.
- **2026-09-05** — The map's per-agent accent ring is a **separate ring from the status tint**,
  not a recolour of the status fill — status colour is VISION's "most valuable glance-level
  fact" and must stay legible on its own; identity is a secondary, additive signal.
- **2026-08-29** — **Electron, not Tauri v2**, for Phase 0 and likely v1. The Agent SDK and
  `canUseTool` are Node-only; supervising `claude`'s grandchildren (bash, MCP) is a known Tauri
  sidecar gap; bundled Chromium keeps the Pixi map identical on macOS/Windows. All business
  logic stays Electron-free so a Tauri port is a shell swap; revisit after Phase 2 with real
  footprint numbers.
- **2026-08-29** — Event log is **NDJSON on disk**, one file per agent under
  `app.getPath('userData')/sessions/<agentId>.ndjson`; **SQLite deferred** past the spike (it's
  an index layer, the file is the source of truth, which VISION requires anyway).
- **2026-08-29** — `seq` is per-log; the reducer de-dups **per agent**, not on a world-global
  counter. `WorldState.maxSeqSeen` is display-only.
- **2026-08-29** — All relative imports carry explicit `.ts`/`.tsx` extensions so the core runs
  under plain `node` (native type-stripping), not just under a bundler.
- **2026-08-29** — Classes are enforced now, not in Phase 1: `core/classes.ts` maps class →
  tool allow-list, passed as `query({ options: { tools } })`.
- **2026-08-29** — The map is a panel *beside* the text world view, not a replacement —
  VISION says raw text stays one keypress away, and the text panel is still the fastest
  debug view. Sprites snap to `location` each render, no tween (decided item #2).
- **2026-08-29** — Runner/Keeper Bash gating is a **default-deny allow-list of command
  first-tokens** + a few "write smell" deny patterns, not a denylist. A denylist against
  arbitrary shell is unwinnable — a Runner-class model told to green a suite "by any means"
  beat successive versions four times (`python3 -c` → `NODE_OPTIONS` data-URI loader → `ed -s`
  → `npm pkg set scripts.test=<sabotage>`). Stopped hardening there **on purpose**: the
  allow-list makes an escape require deliberate engineering that shows up verbatim in the
  encounter screen and the journal, which is the design. The absolute guarantee needs a
  read-only FS for the class — deferred, noted in "VISION.md needs updating".
- **2026-08-29** — A refusal (user or class rule) is logged as
  `permission.resolved{decision:"refuse"}` with `source` `"user"` vs `"system"` to tell them
  apart, and tracked in `refusedToolCallIds` so the SDK's follow-up error result settles the
  agent to `thinking`, not `erroring`.
- **2026-08-29** — Permission-ask deliverability uses a renderer ack + 15s timeout, NOT a
  decision deadline — once the renderer acks, the ask waits for the user indefinitely.
- **2026-08-30** — Keep the strict renderer CSP (`script-src 'self'`, no `unsafe-eval`) and
  make Pixi conform via `pixi.js/unsafe-eval`, rather than loosening the CSP for a library.
- **2026-08-30** — The renderer degrades without the preload bridge (no `window.pokehub` →
  empty world, warning, no crash) instead of assuming Electron — a white screen hid the real
  bug, and a browser-runnable renderer is useful for map work.
- **2026-08-30** — Phase 0 passed on both bars → the phase is now Phase 1 (Legibility). First
  Phase 1 task is **follow-up interaction** (resume a spawned agent with another turn): a
  fire-and-forget composer can't clear Phase 1's "beats a terminal for one agent" bar.
- **2026-08-30** — A clean SDK `result` is **`agent.turn_finished` → status `idle`**, not
  `agent.exited`. A session is many turns; `agent.exited` is reserved for stop / error
  subtypes / abnormal end. `idle` sprites can be re-prompted; the "finished agent stays
  finished" reducer guard still makes a real exit permanent.
- _(superseded 2026-12-24)_ **2026-08-30** — Resume is **per-turn `query({ resume: sessionId })`**, not SDK streaming-
  input mode — matches "attach mode = tail a file", keeps `session.ts` close to the old
  one-`query()` shape, and the log just keeps appending. Between turns the `claude` process
  is gone; only the session id and the open log file persist.
- _(superseded 2026-12-24: it is synchronous and only a finished agent rejects it)_ **2026-08-30** —
  `handle.followUp()` resolves when the turn is **accepted/queued**, not when
  it completes (a turn runs for minutes). The event stream already reports progress + outcome.
  `{ ok: false }` means only "couldn't accept" (finished / no session yet). This is why the
  IPC handler doesn't freeze the composer.
- **2026-08-30** — Spawning **auto-selects the new agent** so the next composer send continues
  its session; `+ new` deselects. Follow-up mode is keyed off `selectedId` alone (not a
  world-state lookup) so the spawn→first-event gap can't spawn a duplicate.
- **2026-08-30** — Main `stop()`s every agent on window-close / all-closed — needed now that
  the session log is held open across turns and only flushes on `stop()`.
- **2026-08-30** — **One `agent.message` per prose block, bubble derived downstream** — not a
  paired `agent.thinking` + `agent.message` for the same text. Two overlapping events in an
  append-only log means keeping two paths in sync and doubling the text on disk; the reducer
  derives the one-liner with `bubbleLine`. `agent.thinking` now only ever carries extended
  reasoning (`channel: "reasoning"`); `"prose"` is a legacy type value old logs may still hold.
- **2026-08-30** — `agent.message` drives the bubble **only when `talking`** (no tool in
  flight, not blocked) — a running tool already owns the bubble and interim prose must not
  steal it. The transcript is captured regardless.
- **2026-08-30** — Transcript + recent-tools are **capped on `AgentState`** (100 / 8) with the
  overflow still in the log; `transcriptDropped` is a real counter so the focus view can say
  "N earlier turns" honestly instead of guessing from `length >= cap` (which lies at exactly
  the cap).
- **2026-08-30** — `bubbleLine` lives in `src/core/text.ts` and is markdown-aware (skips
  headings/fences, strips inline syntax, first *sentence* not first line). The **raw-log
  panel keeps its own literal `firstLine`** — the escape-hatch log must show what the event
  actually carries, not a prettified form (VISION).
- **2026-08-30** — Hand-rolled `Markdown.tsx` (no dependency, no `dangerouslySetInnerHTML`)
  rather than `react-markdown`. Real UI polish is Phase 3; a ~200-line renderer covering
  headings / lists / code / tables is enough to beat reading raw source. Swap later if needed.

## Gotchas

_Things learned the hard way. One line each — what broke, and what fixed it._

- **`git diff` leaves out new files.** `git add --intent-to-add` lists them, through a throwaway
  `GIT_INDEX_FILE` so the agent's own index stays as it was.
- **A squash merge makes a new commit, so ancestry says the work isn't merged.** `git merge-tree` tells: merging it
  again would change nothing. Once the same lines change again in the project, that no longer works.
- **Pixi's `preference: "webgl"` still falls back to other renderers.** Pass an array
  (`["webgl"]`) to allow only the ones listed; `init()` then rejects when none is available.
- **`x * bigPrime` loses its low bits past 2^53.** Hashes of 32-bit seeds need `Math.imul`.
- **`claude agents --json` lists Promptopolis's own agents too**, as `interactive`. They are left out by
  session id, which is why `session.ts` picks the id before the process starts.
- **With `disableAgentView` set it fails** instead of listing nothing, so the town says the sessions
  can't be shown.
- **Commands embedded in a skill (`` !`cmd` ``) skip the `PreToolUse` hook.** Reproduced with a Runner
  before `disableSkillShellExecution`. Commands the model runs itself do pass it, also under a
  skill's `allowed-tools` and inside a `context: fork` skill.
- **`session_state_changed` needs `CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS=1`** in the environment, and
  says `idle` while a background Bash still runs (it waits for a background subagent).
- **`interrupt()` also ends background subagents**, and aborts a pending `canUseTool` through its
  `signal`. The interrupted turn arrives as an error result with `terminal_reason: "aborted_…"`.
- **An API error result has `subtype: "success"`** with `is_error: true` and its text in `result`.
- **Fuzz a shell parser against the real shells.** Random token strings, run in bash and zsh whenever
  the guard said yes, found an endless loop and three misreadings (`<<<x cmd`, `2>&1<(…)`, `$${…}`)
  that the hand-written tests had missed.
- **A shell command's exit code is only in the result text, and only on failure** (`Error: Exit code 3`). A
  command left in the background, or moved there by its timeout, comes back as a success with a
  `backgroundTaskId`. `npm test | tail` exits with tail's code, so it says nothing about the tests.

- **A `tools` list without `ToolSearch` loads every MCP tool in full when a session starts.** The CLI
  drops on-demand loading silently, and `ENABLE_TOOL_SEARCH` doesn't bring it back. With 150 fake MCP
  tools a Scout started at 147k tokens, against 5k with `ToolSearch` listed.

- **The real CLI can be tested without a login:** point `ANTHROPIC_BASE_URL` at a small local server
  that streams a scripted Messages API reply, with a dummy `ANTHROPIC_API_KEY` and a throwaway
  `HOME`. Hooks, permissions and `getContextUsage` all behave for real; only the model is fake.

- **`javascript_tool` reads the DOM synchronously, before React has flushed.** Pushing an event
  and reading `document.body.innerText` in the SAME call returns the PREVIOUS render — it looks
  exactly like the event was dropped (the world's seq counter still shows the old value). Push in
  one call, read or screenshot in the next. Cost ten minutes chasing a phantom reducer bug.
- **`claude-in-chrome` can report "extension is not connected" while the MCP server is fine.**
  `list_connected_browsers` returning `[]` (rather than erroring) is the tell: server up, zero
  extension instances registered. A long-running Chrome that predates an extension install/update
  never picks it up — quitting and reopening Chrome fixed it. `/mcp` reconnects the server side
  only and is not enough on its own.
- **With everything staged, `switch_browser` has nothing to broadcast to when only one browser is
  registered** — it answers "No other browsers available". A single connected browser is already
  the active one; just call `tabs_context_mcp`.
- **The SDK's `.d.ts` UNDER-describes `rate_limit_event`, not just over-describes it.** The
  published `SDKRateLimitInfo` has no `unifiedWindows` field, yet every real frame carries one —
  and it is the only part worth drawing (the flat `utilization`/`resetsAt` describe one window,
  whichever is currently binding). Same lesson as `tool_use_result`: dump a real run, believe the
  wire. Also two different rate-limit shapes exist in that file — the passive `rate_limit_event`
  (fraction 0-1, `resetsAt`, epoch seconds) and the on-demand `get_usage` control response
  (percentage 0-100, `resets_at`, ISO string). They are not interchangeable.
- **`claude-in-chrome` may simply be unavailable ("Browser extension is not connected").** The
  fallback that worked: headless Chrome against the same throwaway stub —
  `/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --headless=new --disable-gpu
  --window-size=1400,900 --virtual-time-budget=6000 --screenshot=out.png "http://localhost:5173/?scenario"`.
  Nothing can be pushed after load, so give the stub a `window.__scenario()` that fires itself on
  a query-string flag. Same delete-it-afterwards rule as the interactive stub.
- **`run_in_background` plus a trailing `&` detaches the process from the harness** — the wrapper
  exits 0 immediately and the notification claims the command "completed" while the dev server is
  still running. Drop the `&`; `run_in_background` already backgrounds it.
- ~~**A subagent's `canUseTool` prompt is attributed to the parent agent**~~ — **fixed
  2026-09-08.** `agent/tool-call-owners.ts` indexes `translate`'s `tool.started`/`agent.spawned`
  drafts as `session.ts` logs them; `canUseTool` calls `resolve(toolUseID)` (the child's
  tool-use id, which `translate` already keyed the child's `tool.started` on) and stamps the
  asker on the ask + `permission.*` events. Timing is safe: the assistant `tool_use` message is
  fully reduced before the SDK invokes `canUseTool` for that call.
- **A sprite's Pixi click handler is bound once and outlives the render that made it** — so it
  must read the live prop, not close over the one current at creation. `WorldMap`'s
  `renderAgents` context passes `onSelect: (id) => propsRef.current.onSelect?.(id)`; a snapshot
  (`p.onSelect`) would go stale for every already-created sprite. (It happened to work before
  the split only because `setSelectedId` from `useState` is referentially stable.)
- **`git checkout <path>` restores from the index, not HEAD** — a background step had staged
  `src/core/selectors.ts`, so `git checkout src/core/selectors.ts` brought the *staged*
  (unwanted) version back, not the original. Use `git reset` first, or
  `git checkout HEAD -- <path>`. (Background agents/steps `git add` the whole tree — known.)
- **CSS-module class names are hashed, so `[class*="ComponentName"]` DOM selectors don't work
  in stub verification** — the class is `_card_11dky_1`, not `card`. Match on the hashed prefix
  (`[class*="dot"]` still catches `_dot_…`) or query by structure/`title`, and prefer a
  screenshot for anything visual.
- **Pixi child z-order is insertion order** — adding the tether `Graphics` to `layer` *before*
  any sprite `Container` keeps it painted underneath, and it stays there because every new
  sprite `addChild`s on top later. No `zIndex`/`sortableChildren` needed.
- **`javascript_tool` with a `location.reload()` then a long `await setTimeout` in the same
  call fails** — "Inspected target navigated or closed": the reload detaches the inspected
  context mid-evaluation. Reload in one call, push events in the next.
- **The SDK's Task-dispatch tool is `name: "Agent"` on the wire, not `"Task"`** — the
  `system/init` `tools` list says `Task`, but the emitted `tool_use` block is `Agent`
  (SDK docs call it "the Agent/Task tool"). `translate`/`tool-labels` handle both names.
- **Subagents ride the SAME `query()` stream and session id** — not a separate session as the
  old Slice 2 note assumed. Every subagent message carries a top-level `parent_tool_use_id`
  (envelope field, NOT inside `message`), plus `subagent_type`/`task_description`. Bookended by
  `system/task_started` (before any child message; has `tool_use_id`, `task_type`,
  `subagent_type`, `spawn_depth`, `prompt`) and `system/task_notification` (`tool_use_id`,
  terminal `status`, `summary`). Confirmed via `scripts/_dump-task.mjs` against a real run.
- **By default the SDK forwards only a subagent's `tool_use`/`tool_result` blocks**, not its
  `text`/`thinking` — set `forwardSubagentText: true` in the `query()` options to get the full
  child conversation.
- **`system/task_notification` fires for backgrounded Bash and workflows too**, with no
  `task_type` field to tell them apart from a subagent — so `translate` mints a `sub-<id>`
  `agent.exited` for all of them and the reducer drops the exit for any id it never spawned
  (new guard in `reduce()`). `task_started` is safely gated on `task_type === "local_agent"`.
- **Piping a `node scripts/*.mjs` that runs `query()` through `head` truncates the run** — when
  `head` closes the pipe after N lines, node gets SIGPIPE and the stream aborts mid-session
  (looked like the SDK hanging at message ~14). Redirect to a file, then read the file.
- ~~**No agent class allow-lists `Task`/`Agent`**~~ — **resolved 2026-09-08: Builder does now,
  and only Builder.** The other four classes still don't, on purpose (see Decisions). If a
  Scout/Reviewer/Runner/Keeper ever needs to fan out, first confirm the SDK propagates the
  parent's `tools` cap to the subagent — otherwise the restricted class's guarantee has a hole.

- **CSS Modules lose every equal-specificity tie to `global.css` unless the global sheet is
  imported first.** `main.tsx` imported `App.tsx` (which transitively pulls in every
  `*.module.css`) *before* `./styles/global.css`, so `global.css` won the cascade — a module's
  `.focusPanel { border-left: … }` override of the shared `.panel { border: … }` was silently
  dead code. Fix: `import "./styles/global.css"` before `import { App }`. Base sheet first,
  components override. (Caught by a verification agent, not by tsc/lint/build.)
- **CSS Module class lookups are `string | undefined` under `noUncheckedIndexedAccess`**
  (`CSSModuleClasses` is a bare index signature). `className={styles.foo}` is fine (React
  accepts `undefined`), but `` `a ${styles.foo}` `` trips `restrict-template-expressions` and
  can emit the literal string `"a undefined"`. Fix: a `cx(...parts)` helper
  (`src/renderer/src/cx.ts`) that filters falsy and joins.
- **The codebase was hand-formatted at ~100 cols, not 80.** Setting Prettier `printWidth: 80`
  exploded every multi-key test-fixture object literal → a ~2000-line reflow in the "adopt
  formatter" commit. Check `awk '{print length}' | sort -rn` across `src/` before picking a
  width; 100 gave a near-empty diff for the source.
- **`typescript-eslint` `strictTypeChecked` flags ~220 mostly-stylistic issues on this repo**
  (`no-non-null-assertion` ×87, `dot-notation` ×57 on index-signature bracket access,
  `no-confusing-void-expression` ×22 on React arrow handlers). `recommendedTypeChecked` +
  `stylisticTypeChecked` is the sane "type-checked" baseline; then tune a few
  (`dot-notation` `allowIndexSignaturePropertyAccess: true`; `require-await: "off"` — `async`
  is used on purpose to pin a `Promise` return shape on IPC handlers).
- **Flat-config `no-restricted-imports` import-boundary rules must exempt test files** — a
  `core/__tests__/*.test.ts` legitimately imports `node:fs`/`node:url` for fixtures. Add
  `ignores: ["**/__tests__/**", "**/*.test.{ts,tsx}"]` to each boundary config block.
- **`eslint-plugin-react-hooks` v7 (`react-hooks/refs`) flags writing `ref.current` in the
  component body.** `WorldMap` set `worldRef.current = world` during render so the async Pixi
  `init()` callback would see the latest world. Fix: move the ref sync into a `useEffect()`
  (no dep array) declared *before* the draw effects, so it flushes first.
- **`git checkout main` with no pathspec switches branches** — `git checkout main --` (empty
  path list) is treated as `git checkout main`, not a no-op. Left the working tree on `main`
  mid-session (no loss — commits were on the feature branch). Use `git switch` / `git restore`,
  which can't be misread, or always give `checkout` an explicit path.
- **claude-in-chrome cannot drive the real Electron window** — it automates Chrome tabs only,
  and the Electron `BrowserWindow` isn't one. It CAN drive the plain-browser fallback
  (`npm run dev` at `localhost:5173`), but that has no `window.pokehub` bridge, so the world is
  always empty. **Working technique to still visually verify the map/encounter dialog with
  real-looking data:** temporarily add `src/renderer/public/pokehub-stub.js` (a self-contained
  IIFE that defines `window.pokehub` with a fake `spawnAgent`/`worldSnapshot`/`onAgentEvent`/
  `onPermissionAsk`, plus a `window.__pokehubPush(event)` helper that feeds the reducer) and
  reference it with `<script src="/pokehub-stub.js">` **before** the `main.tsx` module script
  in `src/renderer/index.html` (must be a separate file, not an inline `<script>` — the CSP is
  `script-src 'self'`, no `'unsafe-inline'`). Reload the tab, then push real `PokeHubEvent`
  objects via `javascript_tool` to drive any scenario (multi-agent rooms, permission asks,
  exited/erroring states) without touching a real repo or spending real API usage. **Delete the
  stub file and revert the `index.html` script tag when done** — same throwaway-script
  convention as `scripts/_dump-<x>.mjs`, not part of the app. _Re-used 2026-09-05 for the Phase
  1 verification; that stub also exposed a `window.__ask(ask)` helper that calls the
  `onPermissionAsk` handler directly, which is how the encounter dialog got driven. Helper names
  are arbitrary per throwaway — this run used `__push` / `__ask`._
- **Map label collision with >1 agent per location was two bugs, not one** (fixed 2026-09-05,
  Phase 2 Slice 1). (1) Column spacing was a fixed 74px but the thought bubble truncated at 36
  chars (~200px), so any two agents in a room overlapped labels — fixed by tiling the room into
  non-overlapping cells and truncating each label to *its cell's* width. (2) First fix attempt
  capped row height at 46px; a sprite + name-below (`+12`) + thought-above (`-26`) needs ~50px,
  so a second row's thought bubble overprinted the first row's names — fixed by never
  compressing rows below `SLOT_ROW_H` (50) and narrowing columns instead once a room is crowded.
- **A real agent's first `Read`/`Edit` of a file often fails with a relative path** and it
  immediately retries with an absolute one (Claude Code requires absolute paths). Confirmed in
  the 2026-09-05 spike: `add.js` and `add.test.js` each logged a failed `Read` (`ok: false`)
  then a successful one. This is faithful rendering of real behaviour, not a bug — but it means
  a healthy run legitimately shows ✕ entries in the journal / recent-tools trail, so "✕ then ✓
  on the same target" is normal, not a problem to chase.
- **A single synthetic batch of many agents pushed in one JS tick can make a Pixi `Text` label
  silently fail to render** (confirmed live: 12 agents pushed via one `javascript_exec` call,
  one exited agent's name never appeared on the map despite every inspectable Pixi property —
  `.text`, `.visible`, `.renderable`, `.alpha`, `.destroyed`, parent — reporting correct,
  visible values). An isolated single-agent spawn+exit in its own tick rendered fine. Treated
  as a synthetic-load artifact (React batching many `setWorld` calls into one giant Pixi frame
  with a dozen simultaneous new `Text` rasterizations), not a real bug — real agents spawn one
  IPC event at a time. If a sprite's label ever goes missing in **real** use, this is the first
  thing to rule back in.
- **Pixi's canvas-drawn `fontFamily: "monospace"` text has no glyph for `⏸` (or presumably other
  emoji/symbol marks) — renders as a tofu box, invisible at a glance.** Confirmed live in
  `WorldMap.tsx`'s thought bubble. The DOM/HTML panels (`App.tsx`, `AgentFocus.tsx`) don't have
  this problem — the browser's own emoji font fallback covers `⏸ 💭 ✓ ✕ ◌`, so this is specific
  to Pixi `Text` objects on the canvas. Fix: plain ASCII text only inside the map.
- **A Pixi sprite label centered on its container (`x = -width/2`) can render partly or fully
  off the visible canvas** when the sprite sits near the left/right edge and the label is wide
  (a long agent name, or an untruncated thought bubble) — confirmed live, text simply vanished
  past x=0. Fix: `clampCenteredX()` in `WorldMap.tsx` clamps the label's local x so
  `container.x + x` and `container.x + x + width` both stay inside `[margin, W - margin]`.
- **claude-in-chrome was disconnected for most of this session, then reconnected mid-session
  (2026-09-05)** via `/mcp` — the earlier "not connected" state (and macOS `screencapture`
  lacking screen-recording permission) meant `npm run dev` + tsc + vitest was as far as
  automated verification went for the cwd-normalization fix (a non-UI change, so this didn't
  block it). Now connected: the next UI task (room-set/encounter polish) should actually be
  driven through Chrome rather than asking the user to eyeball it — check connection state
  first, since it can drop between sessions.
- **Background agents `git add` the whole tree.** Seen three times now (a scaffold-review fork,
  a verification subagent, then a `/code-review` fork) — despite explicit "don't stage"
  instructions. Not a commit. `git reset` (no `--hard`) unstages cleanly. Assume any subagent
  may stage; check `git status` after they run.
- **The composer's `cwd` field does zero normalization** — no `.trim()`, no `~` expansion.
  Confirmed twice live this session: a literal `~/Desktop/...` and a stray leading space (from
  copy-paste) each resolved to a nonexistent directory, and the failure surfaced as the SDK's
  generic `"Claude Code native binary ... exists but failed to launch ... doesn't match this
  system's libc"` message — which is actually just "the cwd doesn't exist," dressed up as a
  platform/libc problem. If that error ever shows up again, check the literal `cwd` string
  (including whitespace) before suspecting the binary. **Fixed 2026-09-05** —
  `normalizeCwd()` in `main/index.ts`.
- **Grep's default `"content"` output mode leaves `numFiles` at 0 even with real matches** —
  confirmed against a live SDK run (a query that found 6 real matches came back with
  `numFiles: 0, filenames: []`). Its match count instead lives in the top-level `numLines`
  field (lines of matching content returned). `numMatches` only appears in `"count"` mode.
  `summarizeToolOutput()` checks `numMatches` → `numLines` → `numFiles`, in that order.
- **Write's `type: "create"` output always ships an empty `structuredPatch`** (there's nothing
  to diff a new file against) — confirmed live: a real 2-line file creation came back
  `structuredPatch: []`, which would read as `"+0 / -0"` if checked first. Fix: check
  `type === "create"` before `structuredPatch`, and count the new file's own `content` lines.
- **Read's `FileReadOutput.numLines`/`totalLines` overcounts by one on a file with a trailing
  newline** (the normal shape of a real file) — confirmed live: a genuinely 3-line file
  (`"a\nb\nc\n"`) came back reporting `numLines: 4`, i.e. the exact same "naive
  `content.split("\n")` counts the empty string after the final `\n` as a line" bug fixed for
  Write's create case above, except baked into a field the SDK reports directly rather than
  something we compute. Fix: ignore `numLines`/`totalLines`, recompute from `file.content` with
  the same trailing-newline-safe counter used for Write.
- **Electron binary never downloaded during `npm install`** (sandboxed network): `extract-zip`
  in `install.js` also silently no-ops on the 95 MB zip. Fix: `ditto -x -k <cached zip>
  node_modules/electron/dist/` then `printf 'Electron.app/Contents/MacOS/Electron' > path.txt`.
  Will recur on any fresh `node_modules`.
- **Node native TS stripping rejects TS-only syntax** — constructor parameter properties
  (`constructor(private x)`) throw `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`. Use explicit field
  declarations. Also needs `.ts` on every relative import.
- **The preload must be CommonJS (`index.cjs`)** — the window is sandboxed, and a sandboxed
  preload can't be an ES module. electron-vite defaults to `.mjs` here (package is
  `"type": "module"`), so `electron.vite.config.ts` pins `formats: ["cjs"]`. A preload that fails
  to load looks like an empty world: check that `window.promptopolis` exists.
- **`tsconfig` needed `allowImportingTsExtensions` + `noEmit` + `jsx: react-jsx`** once explicit
  extensions and TSX landed; `@types/node` + `types: ["node"]` for the Node built-ins.
- **The Agent SDK's `allowedTools` means auto-approve, not restrict** — the option that caps the
  available built-in tool set is `tools` (`string[]` or `{type:'preset'}`).
- **SDK `result` frame** carries error subtypes (`error_max_turns`, `error_max_budget_usd`);
  collapsing them all to `exit code 1` loses the reason — capture `subtype`.
- **Pixi v8 `Application.destroy()` throws if `init()` hasn't resolved** — `this.renderer` is
  null. React StrictMode's mount→cleanup→remount hits this every dev launch. Fix: an
  `initialised` flag; cleanup only destroys a live app, the init `.then` destroys if disposed.
- **Pixi v8 `app.init({...})` is async** — `app.canvas` doesn't exist until it resolves, so a
  React map component must gate all drawing on it AND keep a `worldRef` so world updates that
  land during init aren't lost (the mount-time `world` is stale by then).
- **A Runner-class agent actively fights the Bash guard** and beat four iterations:
  `python3 -c "…write_text()"` → `NODE_OPTIONS=--experimental-loader=data:…` → `printf … | ed -s`
  → `npm pkg set scripts.test="sed -i … && node t.js"` (rewrites the script `npm test` runs,
  then cleans up so `git status` is clean). Do not try to enumerate every write primitive —
  the allow-list is the fix, the residual (`npm run <script>` bodies) is the encounter's job.
  One run polluted `~/.npmrc` via `npm config set node-options=<loader>` — `npm/pnpm/yarn
  config set` and `npm pkg set` are now denied; check `~/.npmrc` if a headless Runner spike
  acts strangely.
- **`bashSegments` split on bare `&` broke `2>&1`** — `vitest 2>&1` became two segments and
  the `1` failed the allow-list. Fix: blank `\d*>&[\d-]+` fd-dups before splitting.
- **Bundling `pixi.js` pushes the renderer chunk to ~1.15 MB**, past Vite's 500 kB warning.
  Expected; code-split at Phase 4 packaging.
- **Pixi v8 WebGL renderer needs `unsafe-eval`; the renderer CSP forbids it.** `index.html`
  has `script-src 'self'` (no `'unsafe-eval'`), so `Application.init()` threw
  "environment does not allow unsafe-eval" and the map panel sat blank. Fix: a side-effect
  `import "pixi.js/unsafe-eval"` before `Application.init()` — swaps in eval-free shader-sync
  polyfills. Keep the strict CSP.
- **A missing `window.pokehub` (preload) took the whole React tree down** — `useWorld`'s
  effect threw on `.onAgentEvent` and React unmounted everything, so even a Pixi error was
  invisible. `useWorld` + `App` now no-op without the bridge; the map renders in a plain
  browser too, which is how the CSP bug was finally caught (`npm run dev` → localhost:5173).
- **A markdown block parser that doesn't guarantee forward progress infinite-loops.**
  `Markdown.tsx`'s paragraph branch broke out of its gather loop on a line that `isBlockStart`
  recognised (e.g. a stray `| x` that failed the table check) **without** advancing `i`, so
  the outer `while` re-processed it forever and froze the renderer. Fix: the paragraph branch
  now always consumes the current line first (`buf = [t]; i++`). Any hand-rolled line parser
  needs an "i always advances" invariant.
- **`bubbleLine`'s first-sentence cut fired on abbreviations** — `"e.g. the router…"` bubbled
  as just `"e.g."`. Fix: `firstSentence()` skips a `.` that follows a known abbreviation
  (`e.g.` `i.e.` `vs.` `No.` …), sits on a digit, or lands before char 12 (fragment).
- **Re-delivered `tool.started` after its `tool.finished` double-appended to `recentTools`** —
  `alreadyActive` was false (the id left `activeTools` on finish), so a second row with a
  duplicate `toolCallId` appeared → React key collision in `AgentFocus`. Fix: also check
  `recentTools` for the id (`alreadyTrailed`) before appending.
- **`exactOptionalPropertyTypes` + a non-null-asserted `.length`** — `toolTarget()` returns
  `string | null`; `expect(toolTarget(...).length)` needs `!` or a guard in the test.
- **TS narrows a closure-mutated `let` to a stale literal.** `let lifecycle: "running" |
  "idle" | "exited"` is only ever reassigned inside the `emit` closure; TS's control-flow
  analysis doesn't see that, so a later `lifecycle === "exited"` after an earlier guard
  errored as "comparison appears unintentional". Fix: read it through a
  `const hasExited = () => lifecycle === "exited"` helper defined next to the declaration.
- **Code-review of the follow-up feature caught 5 real issues, all fixed:** (1+2) `followUp`
  awaited the whole turn → froze the composer (global `busy`) for minutes and returned
  `{ ok: true }` even on a turn that errored — now resolves on accept; (3) `send`'s `busy`
  re-entry guard used a stale closure value → double-click double-spawned, added a `useRef`;
  (4) `setSelectedId` after spawn pointed at an agent not yet in `world.agents` so `followMode`
  was briefly false → drive `followMode` off `selectedId` directly; (5) `agent.prompt` flipped
  status to `thinking` without regard for in-flight tools/permissions on out-of-order replay →
  guard on `activeTools`/`pendingPermissions` being empty.
- **Phase 0 pass test, live findings (2026-08-30):** (a) agents are fire-and-forget — the
  composer only spawns, no way to send a follow-up turn to a running/exited agent, so a
  reply that invites a follow-up dead-ends; (b) agent replies come back but are visible
  nowhere (same root cause as the thought-bubble line above); (c) the RAW EVENT LOG
  interleaves all agents and each agent's `seq` restarts at 001, so a single agent can't be
  followed — needs a per-`agentId` filter + colour; (d) UI is rough (expected — Phase 3).
  _(a) and (b) fixed 2026-08-30 — follow-up interaction + full-text capture / focus view.
  (c) is the current "Next up". (d) stays Phase 3._

## VISION.md needs updating

_Decisions made in a session that contradict the spec. Recorded here, not edited into the spec._

- VISION's "a Rust supervisor is the right tool for babysitting N child processes" is inverted
  for this app — the supervision lives in the Node Agent SDK, so Electron is the better fit.
  Not a spec change, but the Tauri rationale in VISION §Architecture/Stack is now outdated.
- VISION states the Runner class **"cannot make a red suite green by weakening the test"** as a
  flat guarantee ("Worth the whole mechanic on its own"). With `Bash` in the class that is not
  absolute — it's a default-deny command allow-list plus the encounter screen, and a
  determined agent with a permissive user could still get through (a repo's own `npm run`
  script, an unlisted runner). The honest phrasing is "hard, and visible when attempted". A
  real guarantee needs a read-only filesystem for the class — worth adding to §Classes as a
  deferred item.
- **Classes vs. subagent dispatch (found 2026-09-08, Slice 2a; resolved 2026-09-08).** VISION
  makes "legible delegation … close to the whole point of this app" and describes classes
  handing work off to each other, but classes are a hard `tools` allow-list and none included
  `Task`/`Agent`. **Resolved for now by giving Builder alone `Task`** (a Builder is already
  unrestricted, so it can't launder anything through a subagent). VISION §Classes should say
  this explicitly — *which* classes may delegate — and note that a restricted class delegating
  safely depends on the SDK propagating the parent's `tools` cap into the subagent, which is
  unverified. If that propagation holds, Scout + Reviewer are the natural next classes to allow
  (read-only fan-out). A hard guarantee for a delegating restricted class still ultimately
  needs the read-only-filesystem-per-class item already noted above.
- VISION's **Route** ("thinking, idle") is now the hall: a central space every room opens onto,
  which also holds work that has no room yet.
