<div align="center">

<img src="resources/logo-mark.svg" alt="" width="88">

# Promptopolis

**A living map for your coding agents, and a workbench to finish what they start.**

[![CI](https://github.com/Raz-Bouganim/Promptopolis/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Raz-Bouganim/Promptopolis/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2F6F6A)](LICENSE)

[What you can do](#what-you-can-do) · [Read the map](#read-the-map) · [Install](#install-on-a-mac) · [Privacy](#privacy) · [Develop](#develop)

</div>

![An island in Promptopolis: one agent runs tests in the Gym, one writes a file at the Forge, one searches in the Library, and the task list says that another needs an answer](docs/readme/island.png)

Running one agent in a terminal is fine. Running five means five scrollbacks and no quick way to see
which one is stuck. Promptopolis is a desktop app that shows them on a map instead: each project is an
island, each agent is a character, and where it stands is what it is doing. When a task is done, you
can review it, test it and merge it without leaving the app.

It runs Claude Code with the login, settings and project history you already have. There is no
Promptopolis account or server.

> [!NOTE]
> **Early development.** There is no download yet: you build the app yourself, with two commands. It is
> made and tested for the Mac.

## What you can do

- **Run many tasks at once.** Each task can get its own copy of the project (a git worktree) and its own
  branch, so agents don't overwrite each other's work.
- **Know who needs you.** The task list puts them first, a notification reaches you in other apps, and
  <kbd>N</kbd> takes you to the next one.
- **Choose how much agents ask.** Set each project to ask you first or to Claude Code's auto mode. A
  Worker does whole tasks. A Lookout only reads and searches.
- **Review every line.** See all the lines a task changed, comment on them, and send your comments to the
  agent as one message. Files open in the editor you choose.
- **Finish the work.** Run the project's tests, use a terminal, preview the website, then commit, open a pull
  request and merge it.
- **Say more than text.** Add images, name files with `@`, use `/` commands and pick the model.
- **Pick up where you left off.** Close the app, and your tasks are there when you open it again.
- **Make it yours.** Create your character, tell every new agent how you like to work, and keep a roster of
  agents in `.claude/agents`, where Claude Code finds them too.

### See all your projects at once

![The whole sea: eight project islands, two of them joined by land, one with rain because its tests failed, and one with an agent that needs an answer](docs/readme/sea.png)

### Read a request before you allow it

An agent that needs permission stops and says what it wants and why. Pushing, publishing and deploying
always ask, also in auto mode. [`SECURITY.md`](SECURITY.md) says where that protection ends.

![An agent at the Harbor asks to run git push, with the buttons Allow once and Refuse](docs/readme/ask.png)

### Review the changes line by line

![The Changes view: a changed file with a comment under one of its lines, and a button that sends the comment to the agent](docs/readme/review.png)

### Go from a finished task to a merged pull request

![The work screen beside the map: a task's commits, its pull request with three passed checks, and a button to merge it](docs/readme/branch.png)

<sub>The screenshots show the app with made-up projects.</sub>

## Read the map

Everything on the map stands for something real, except trees, rocks and flowers.

| On the map | What it means |
| --- | --- |
| Library | Reading and searching |
| Forge | Writing and editing files |
| Gym | Running tests, builds and checks |
| Harbor | Git: commits, pushes and pull requests |
| Camp | Thinking, waiting and everything else |
| A bigger island | More Claude Code sessions in that project |
| Rain on the Gym | The last test or build an agent ran there failed |
| Crates at the Harbor | Commits you haven't pushed |
| An overgrown island | Nobody has worked there for 30 days |
| Joined islands | Projects you said belong together |
| A boat | A task, with its sail up while its agent works |
| A boat at the pier with crates on deck | A finished task with changes for you to review |
| An agent's HP | How much of its context is left |

The Map guide in the app explains the rest.

## Install on a Mac

You need:

- Node 22.18 or newer (see [`.nvmrc`](.nvmrc)) and git.
- Claude Code, [installed and logged in](https://code.claude.com/docs/en/quickstart). Promptopolis brings
  its own copy of the program and uses your login.
- For pull requests, [GitHub's command line tool](https://cli.github.com), signed in with `gh auth login`.

```sh
git clone https://github.com/Raz-Bouganim/Promptopolis.git
cd Promptopolis
npm ci
npm run install:mac   # builds the app and puts it in Applications
```

Open Promptopolis from Applications. Your latest projects are already on the map, from Claude Code's own
history. Click an island to go there, then choose **New task here**.

To update, quit the app, run `git pull` and then the same two commands. Your character, map and
joined islands stay: they are in `~/Library/Application Support/Promptopolis`, which `npm run dev`
uses too. macOS can ask again for access to your folders after an update, because the app isn't
signed with an Apple developer account. For the same reason, a copy sent to another Mac is
blocked there until its owner allows it in System Settings > Privacy & Security.

## Privacy

- **What leaves your computer.** Promptopolis itself sends your work only when you click to push it or to
  open a pull request: then it goes to your project's own git remote and GitHub, with your own
  sign-in. While a task's Branch view is open, it also asks GitHub about that branch. (On Windows and
  Linux, Electron can download a spelling dictionary from Google.) The agents are Claude Code, which
  sends your messages and what the agents read to Anthropic, or to the provider you set up. How long
  that is kept, and whether it trains models, depends on your Claude account:
  [Claude Code's data usage](https://code.claude.com/docs/en/data-usage). Agents can also use the
  network through the commands and tools you allow.
- **What stays on it.** Promptopolis logs every session as plain text: your messages, the commands and
  the files agents write. On a Mac the logs are in `~/Library/Application Support/Promptopolis/sessions`.
- **How to delete it.** Event log > Delete removes the logs of ended sessions. To remove everything,
  quit the app and delete the `Promptopolis` folder above. Claude Code keeps its own history in
  `~/.claude/projects`, for 30 days unless you change that.

What Promptopolis asks you first, and how to report a security problem: [`SECURITY.md`](SECURITY.md).

## Develop

```sh
npm ci          # also downloads the Electron binary
npm run dev     # opens the app from source
npm run check   # typecheck, lint, format check and tests (CI runs this on every pull request)
npm run build   # production bundle
```

Built with Electron, React, TypeScript, PixiJS and the Claude Agent SDK. What agents do is written to a log on
disk, and the map is drawn from that log.

- [`VISION.md`](VISION.md): what Promptopolis is and the decisions behind it.
- [`docs/STANDARDS.md`](docs/STANDARDS.md): how code in this repo is written.
- [`docs/PROGRESS.md`](docs/PROGRESS.md): what's done and what's next.

## License

[MIT](LICENSE) for the code. The Promptopolis name and logo are not covered by the license.

---

Not affiliated with or endorsed by Nintendo, Game Freak or The Pokémon Company. All art is
original or CC0. Built on the Claude Agent SDK; powered by Claude.
