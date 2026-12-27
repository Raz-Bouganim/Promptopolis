/** Signs that a shell command writes a file without a redirect. */
export const WRITE_SMELLS: readonly RegExp[] = [
  /\b(python[0-9.]*|ruby|node|deno|bun|php|Rscript)\b[\s\S]*\s-(?:c|e)\b/,
  /\bnode\b[\s\S]*--eval\b/,
  /data:(?:text|application)\/(?:javascript|ecmascript)/i,
  /\bNODE_OPTIONS\s*=/,
  /\b(?:npm|pnpm|yarn)\s+config\s+(?:set|edit|delete)\b/,
  /\bnpm\s+pkg\s+(?:set|delete)\b/,
  /\bfind\b[\s\S]*(?:\s-(?:delete|exec(?:dir)?|ok(?:dir)?|fprint(?:0|f)?|fls)\b)/,
];
