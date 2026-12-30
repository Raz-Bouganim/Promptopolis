/** Packs the built app in `out/` into `dist/`, for this computer. */

import { packager } from "@electron/packager";

const SHIPPED = /^\/(package\.json$|resources$|resources\/icon\.png$|(out|node_modules)(\/|$))/;

/** Vite already put these in `out/`. The rest are only links to command line tools. */
const LEFT_OUT = /^\/node_modules\/(pixi\.js|react|react-dom|@xterm|\.bin)(\/|$)/;

/** Sources of the terminal, and what it needs on other computers. */
const OTHER_TERMINALS = new RegExp(
  `^/node_modules/node-pty/(deps|src|scripts|third_party|prebuilds/(?!${process.platform}-))`,
);

const PROJECTS_HERE = "Your agents work on the projects you keep here.";

const [folder] = await packager({
  dir: ".",
  out: "dist",
  overwrite: true,
  appBundleId: "io.github.raz-bouganim.promptopolis",
  appCategoryType: "public.app-category.developer-tools",
  icon: "resources/icon.icns",
  // Claude Code is a program inside `node_modules`, and a program can't run from an archive.
  asar: false,
  ignore: (path: string) =>
    path !== "" && (!SHIPPED.test(path) || LEFT_OUT.test(path) || OTHER_TERMINALS.test(path)),
  usageDescription: {
    DocumentsFolder: PROJECTS_HERE,
    DesktopFolder: PROJECTS_HERE,
    DownloadsFolder: PROJECTS_HERE,
  },
  osxSign: {
    // Ad-hoc, which needs no Apple account. macOS shows no notifications for an unsigned app.
    identity: "-",
    identityValidation: false,
    continueOnError: false,
    // Claude Code keeps Anthropic's own signature.
    ignore: (file: string) => /claude-agent-sdk-darwin-[^/]+\/claude$/.test(file),
    optionsForFile: () => ({ hardenedRuntime: false, timestamp: "none" }),
  },
});

console.log(`Packed ${folder}`);
