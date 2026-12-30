# Promptopolis

A desktop app that drives the Claude Code you already have and shows your parallel agents as a
map. Each project is a building, each kind of work is a room, and permission prompts are
encounters you actually read.

Promptopolis launches your own installed, already-signed-in `claude` and never sees, stores or
proxies a credential. It has no server, no account and no tracking of its own. Claude Code does send
your work to Anthropic: see [Privacy](#privacy).

> Status: early development. There is no download yet: you build the Mac app yourself, with one
> command.

## Install on a Mac

Prerequisites: Node 22.18+ (see `.nvmrc`), and Claude Code installed and logged in.

```sh
npm ci
npm run install:mac   # builds the app and puts it in Applications
```

Open Promptopolis from Applications. To keep it in the Dock, right-click its icon there and choose
Options > Keep in Dock.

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

## Run from source

```sh
npm ci          # also downloads the Electron binary (postinstall)
npm run dev     # opens the app
```

## Develop

```sh
npm run check   # typecheck + lint + format check + tests (CI runs this on every PR)
npm run build   # production bundle
npm run spike -- --cwd <repo> --class Worker --prompt "…"   # headless pipeline run
```

- [`VISION.md`](VISION.md): what Promptopolis is and the decisions behind it.
- [`docs/STANDARDS.md`](docs/STANDARDS.md): how code in this repo is written.
- [`docs/PROGRESS.md`](docs/PROGRESS.md): running record of what's done and what's next.

## License

[MIT](LICENSE) for the code. The Promptopolis name and logo are not covered by the license.

---

Not affiliated with or endorsed by Nintendo, Game Freak or The Pokémon Company. All art is
original or CC0. Built on the Claude Agent SDK; powered by Claude.
