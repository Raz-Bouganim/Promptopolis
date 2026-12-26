# Promptopolis

A desktop app that drives the Claude Code you already have and shows your parallel agents as a
map. Each project is a building, each kind of work is a room, and permission prompts are
encounters you actually read.

Promptopolis runs entirely on your machine. It launches your own installed, already-signed-in
`claude` and never sees, stores or proxies a credential. There is no server and no account.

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

## Run from source

```sh
npm ci          # also downloads the Electron binary (postinstall)
npm run dev     # opens the app
```

## Develop

```sh
npm run check   # typecheck + lint + format check + tests (CI runs this on every PR)
npm run build   # production bundle
npm run spike -- --cwd <repo> --class Builder --prompt "…"   # headless pipeline run
```

- [`VISION.md`](VISION.md): what Promptopolis is and the decisions behind it.
- [`docs/STANDARDS.md`](docs/STANDARDS.md): how code in this repo is written.
- [`docs/PROGRESS.md`](docs/PROGRESS.md): running record of what's done and what's next.

## License

[MIT](LICENSE) for the code. The Promptopolis name and logo are not covered by the license.

---

Not affiliated with or endorsed by Nintendo, Game Freak or The Pokémon Company. All art is
original or CC0. Built on the Claude Agent SDK; powered by Claude.
