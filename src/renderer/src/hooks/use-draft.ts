import { useState } from "react";

export interface Draft {
  readonly text: string;
  set: (text: string) => void;
  /** Back to what it starts with. */
  clear: () => void;
}

/**
 * What the user is writing, kept while its view is closed.
 *
 * @param key - unique in the app
 * @param initial - shown until the user changes it
 */
export function useDraft(key: string, initial = ""): Draft {
  const [written, setWritten] = useState(() => sessionStorage.getItem(key));
  return {
    text: written ?? initial,
    set: (text) => {
      sessionStorage.setItem(key, text);
      setWritten(text);
    },
    clear: () => {
      sessionStorage.removeItem(key);
      setWritten(null);
    },
  };
}
