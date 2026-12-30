import { useLayoutEffect, useRef } from "react";
import type { Suggestion, Suggestions } from "../../hooks/use-suggestions.ts";
import styles from "./SuggestionList.module.css";

interface SuggestionListProps {
  id: string;
  suggestions: Suggestions;
  onPick: (item: Suggestion) => void;
}

/** The box around the message scrolls, and would cut the list off. React 18 has no type for it. */
const ABOVE_ALL = { popover: "manual" };

/** Files or commands to choose from. The keyboard stays in the message. */
export function SuggestionList({ id, suggestions, onPick }: SuggestionListProps): JSX.Element {
  const { items, note, chosen } = suggestions;
  const listRef = useRef<HTMLDivElement>(null);
  const chosenRef = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    listRef.current?.showPopover();
  }, []);
  useLayoutEffect(() => {
    // Newer Chromium returns a promise here, which React would take for a cleanup.
    chosenRef.current?.scrollIntoView({ block: "nearest" });
  });
  return (
    <div className={styles.list} ref={listRef} {...ABOVE_ALL}>
      <ul id={id} role="listbox" aria-label="Suggestions">
        {items.map((item, i) => (
          <li
            key={item.completion}
            id={`${id}-${i}`}
            ref={i === chosen ? chosenRef : null}
            role="option"
            aria-selected={i === chosen}
            title={item.hint}
            // Pressing it would take the focus from the message.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(item)}
          >
            <b>{item.label}</b> <span>{item.detail}</span>
          </li>
        ))}
      </ul>
      {note && <p>{note}</p>}
    </div>
  );
}
