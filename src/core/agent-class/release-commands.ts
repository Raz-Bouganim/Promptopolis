/** A program and what it does that others notice. Both can stand anywhere in the command, so
 *  `sudo`, `npx` and `bash -c` don't hide them. */
const RELEASES: readonly (readonly [program: string, action: string])[] = [
  ["npm|pnpm|yarn|bun", "publish|unpublish|deprecate|dist-tag|owner|access"],
  // Scripts named for what they do.
  ["npm|pnpm|yarn|bun|make|just|task|rake", "(?:deploy|release|publish)(?::[\\w:-]+)?"],
  ["cargo", "publish|yank"],
  ["gem|docker|podman|helm|nuget|trunk|supabase|prisma", "push"],
  ["twine", "upload"],
  ["poetry|uv|hatch|flit|vsce|ovsx|lerna|changeset|mvn|gradle|gradlew", "publish|deploy"],
  ["netlify|firebase|wrangler|fly|flyctl|serverless|sls|sst|cdk|gcloud|supabase|eas", "deploy"],
  ["wrangler|gcloud", "publish|delete"],
  ["vercel", "deploy|promote|rollback|remove|rm|alias|--prod"],
  ["railway|pulumi", "up|destroy"],
  ["terraform|tofu", "apply|destroy"],
  ["kubectl", "apply|create|delete|replace|patch|scale|rollout"],
  ["semantic-release|gh-pages", ""],
];

const RELEASE_COMMANDS: readonly RegExp[] = [
  ...RELEASES.map(([program, action]) => {
    const name = `(?<![\\w.@-])(?:${program})(?![\\w.-])`;
    return new RegExp(action ? `${name}\\s(?:[\\s\\S]*\\s)?(?:${action})(?![\\w./-])` : name);
  }),
  // Deploys when it is told nothing.
  /^(?:npx\s+)?vercel$/,
];

/** Whether a command publishes, deploys or changes something that runs elsewhere. */
export function releasesWork(command: string): boolean {
  return RELEASE_COMMANDS.some((re) => re.test(command));
}
