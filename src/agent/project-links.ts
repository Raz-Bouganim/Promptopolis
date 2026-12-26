import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import type { FoundLink } from "../core/links.ts";
import { relatedByName } from "../core/related-names.ts";

/** Reaches the packages of a monorepo, such as `packages/ui`. */
const MANIFEST_DEPTH = 2;

/** Bounds the search in a folder that isn't really a project. */
const FOLDER_LIMIT = 200;

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
] as const;

interface Packages {
  readonly project: string;
  /** The names its `package.json` files declare. */
  readonly names: ReadonlySet<string>;
  readonly dependencies: ReadonlySet<string>;
  /** Folders its `file:` and `link:` dependencies point to. */
  readonly folders: readonly string[];
}

/** Looks for signs that some of these projects belong together. */
export async function findProjectLinks(projects: readonly string[]): Promise<FoundLink[]> {
  const packages = await Promise.all(projects.map(readPackages));
  const named = relatedByName(projects.map((project) => ({ project, name: basename(project) })));
  return [
    ...usedPackages(packages),
    ...nestedProjects(projects),
    ...named.map((pair) => ({ ...pair, reason: "named" as const })),
  ];
}

function usedPackages(packages: readonly Packages[]): FoundLink[] {
  const owners = new Map<string, string[]>();
  for (const { project, names } of packages) {
    for (const name of names) owners.set(name, [...(owners.get(name) ?? []), project]);
  }
  return packages.flatMap(({ project, names, dependencies, folders }) => {
    const used = new Set<string>();
    for (const name of dependencies) {
      const [owner, ...others] = owners.get(name) ?? [];
      // A name that several projects declare doesn't say which one is meant.
      if (owner !== undefined && others.length === 0 && !names.has(name)) used.add(owner);
    }
    for (const folder of folders) {
      const owner = containerOf(
        folder,
        packages.map((p) => p.project),
      );
      if (owner !== undefined) used.add(owner);
    }
    used.delete(project);
    return [...used].map((to) => ({ from: project, to, reason: "uses" as const }));
  });
}

function nestedProjects(projects: readonly string[]): FoundLink[] {
  const containers = projects.filter(isWorkspace);
  return projects.flatMap((from) => {
    const to = containerOf(
      from,
      containers.filter((path) => path !== from),
    );
    return to === undefined ? [] : [{ from, to, reason: "inside" as const }];
  });
}

/** Rules out folders that only happen to hold projects, such as `~/Documents`. */
function isWorkspace(project: string): boolean {
  if (project === homedir()) return false;
  return [".git", "CLAUDE.md", ".claude"].some((name) => existsSync(join(project, name)));
}

/** The innermost of these projects that holds a folder, or is it. */
function containerOf(folder: string, projects: readonly string[]): string | undefined {
  return projects
    .filter((project) => folder === project || folder.startsWith(project + sep))
    .sort((a, b) => b.length - a.length)[0];
}

async function readPackages(project: string): Promise<Packages> {
  const names = new Set<string>();
  const dependencies = new Set<string>();
  const folders: string[] = [];
  for (const folder of await manifestFolders(project)) {
    const manifest = await readManifest(folder);
    if (typeof manifest["name"] === "string") names.add(manifest["name"]);
    for (const field of DEPENDENCY_FIELDS) {
      for (const [name, spec] of Object.entries(manifest[field] ?? {})) {
        const path = typeof spec === "string" ? /^(?:file|link):(.+)$/.exec(spec)?.[1] : undefined;
        if (path === undefined) dependencies.add(name);
        else folders.push(resolve(folder, path));
      }
    }
  }
  return { project, names, dependencies, folders };
}

async function manifestFolders(project: string): Promise<string[]> {
  const all = [project];
  let level = [project];
  for (let depth = 0; depth < MANIFEST_DEPTH && all.length < FOLDER_LIMIT; depth++) {
    level = (await Promise.all(level.map(subfolders))).flat().slice(0, FOLDER_LIMIT - all.length);
    all.push(...level);
  }
  return all;
}

/** Without the folders that are projects of their own. */
async function subfolders(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
  return entries
    .filter((e) => e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules")
    .map((e) => join(folder, e.name))
    .filter((path) => !existsSync(join(path, ".git")));
}

/** Empty when there is none, or it can't be read. */
async function readManifest(folder: string): Promise<Record<string, unknown>> {
  try {
    const manifest: unknown = JSON.parse(await readFile(join(folder, "package.json"), "utf8"));
    return typeof manifest === "object" && manifest !== null
      ? (manifest as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
