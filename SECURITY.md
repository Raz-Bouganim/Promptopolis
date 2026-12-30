# Security

## Report a problem

Please don't open a public issue for a security problem. Use
[Report a vulnerability](https://github.com/Raz-Bouganim/Promptopolis/security/advisories/new)
instead: only the maintainer sees it. Say what happens, how to repeat it, and which commit you use.
Leave out real keys and private code.

There is no release yet, so fixes go to `main` only. To get one, update as the
[README](README.md#install-on-a-mac) describes.

## What Promptopolis protects

- **Your Claude login.** Your own `claude` signs in. Promptopolis never reads, stores or sends the
  login.
- **You, from a project you just downloaded.** A project's own Claude Code settings can run commands.
  They don't load until you say that you trust the project.
- **What others see.** Pushing, publishing, deploying and changing things on GitHub always ask you,
  also in auto mode.
- **Your files, from a Lookout.** It has no tools to edit files or run commands, and asks before it uses
  a tool from an MCP server.

## What it can't protect

- Agents run as you, on your computer, without a sandbox. A command you allow can do what you can do.
- The question before a push or a publish goes by the command. One hidden in a script or a git alias
  isn't recognized, and an upload with a general tool such as `curl` doesn't always ask.
- Trusting a project lets its settings run commands without asking. Trust only what you would run
  yourself.
