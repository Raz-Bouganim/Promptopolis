export const SKINS = ["porcelain", "peach", "tan", "brown", "deep"] as const;
export const HAIRS = ["black", "brown", "auburn", "blond", "gray", "teal"] as const;
export const COATS = ["navy", "red", "green", "gold", "purple", "teal"] as const;

export interface YourLook {
  readonly skin: (typeof SKINS)[number];
  readonly hair: (typeof HAIRS)[number];
  readonly coat: (typeof COATS)[number];
}

/** The user's own character. */
export interface You {
  readonly name: string;
  /** Free text; `""` when they gave none. */
  readonly role: string;
  readonly look: YourLook;
}

export const FIRST_LOOK: YourLook = { skin: "peach", hair: "brown", coat: "navy" };

/** The most a name on the map or a role in every prompt should take. */
export const NAME_LIMIT = 40;
export const ROLE_LIMIT = 2000;

/** @returns `null` when there is no name in it, so no character */
export function youFrom(saved: unknown): You | null {
  const { name, role, look } = record(saved);
  const trimmed = text(name).trim().slice(0, NAME_LIMIT);
  if (!trimmed) return null;
  const { skin, hair, coat } = record(look);
  return {
    name: trimmed,
    role: text(role).trim().slice(0, ROLE_LIMIT),
    look: {
      skin: oneOf(SKINS, skin) ?? FIRST_LOOK.skin,
      hair: oneOf(HAIRS, hair) ?? FIRST_LOOK.hair,
      coat: oneOf(COATS, coat) ?? FIRST_LOOK.coat,
    },
  };
}

/** What every new agent is told about the user, or `null` for nothing. */
export function introduction(you: You | null): string | null {
  if (!you?.role) return null;
  return [
    "# The user",
    `You are working for ${you.name}. Their role and how they like to work, in their own words:`,
    you.role,
    "Let this guide how you work and how you explain things.",
  ].join("\n\n");
}

function record(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function oneOf<T extends string>(options: readonly T[], value: unknown): T | undefined {
  return options.find((option) => option === value);
}
