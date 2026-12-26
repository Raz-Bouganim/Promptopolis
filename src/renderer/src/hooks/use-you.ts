import { useEffect, useState } from "react";
import type { You } from "../../../core/you.ts";

export interface YouModel {
  /** `null` until there is a character. */
  you: You | null;
  /** False while it isn't known whether there is one. */
  isLoaded: boolean;
  /** @returns whether it was saved */
  save: (you: You) => Promise<boolean>;
}

export function useYou(): YouModel {
  const [you, setYou] = useState<You | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    if (!window.promptopolis) return;
    window.promptopolis
      .loadYou()
      .then(setYou)
      .catch((error: unknown) => console.error("your character couldn't be read", error))
      .finally(() => setIsLoaded(true));
  }, []);
  const save = async (changed: You): Promise<boolean> => {
    try {
      setYou(await window.promptopolis.saveYou(changed));
      return true;
    } catch (error) {
      console.error("your character couldn't be saved", error);
      return false;
    }
  };
  return { you, isLoaded, save };
}
