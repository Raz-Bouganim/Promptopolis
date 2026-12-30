// Where a message is written, with what it can carry. Verified live.

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useAttachments } from "../../hooks/use-attachments.ts";
import type { ChoicesReading } from "../../hooks/use-session-choices.ts";
import { useSuggestions, type FilePlace } from "../../hooks/use-suggestions.ts";
import type { MessageDraft } from "../../message-draft.ts";
import { ImagePicker } from "./ImagePicker.tsx";
import { ImageStrip } from "./ImageStrip.tsx";
import styles from "./MessageField.module.css";
import { SuggestionList } from "./SuggestionList.tsx";

interface MessageFieldProps {
  label: string;
  placeholder: string;
  rows: number;
  autoFocus?: boolean;
  draft: MessageDraft;
  /** Gets a change, because images arrive while you go on typing. */
  onChange: (change: (draft: MessageDraft) => MessageDraft) => void;
  files: FilePlace;
  choices: ChoicesReading;
  /** More controls below the text. */
  children?: ReactNode;
}

export function MessageField({
  label,
  placeholder,
  rows,
  autoFocus = false,
  draft,
  onChange,
  files,
  choices,
  children,
}: MessageFieldProps): JSX.Element {
  const { text, images } = draft;
  const listId = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState(text.length);
  /** Where the caret goes once a text from code is in the field. */
  const nextCaret = useRef<number | null>(null);
  const suggestions = useSuggestions(text, caret, files, choices);
  const attachments = useAttachments(images.length, (added) =>
    onChange((d) => ({ ...d, images: [...d.images, ...added] })),
  );

  useLayoutEffect(() => {
    if (nextCaret.current === null) return;
    textRef.current?.setSelectionRange(nextCaret.current, nextCaret.current);
    nextCaret.current = null;
  }, [text]);

  const { isReading } = attachments;
  // Keeps the form from sending the message without them.
  useEffect(() => {
    textRef.current?.setCustomValidity(isReading ? "Still adding the image." : "");
  }, [isReading]);

  const write = (next: { text: string; caret: number }): void => {
    onChange((d) => ({ ...d, text: next.text }));
    setCaret(next.caret);
    nextCaret.current = next.caret;
    textRef.current?.focus();
  };
  const pick = (completed: ReturnType<typeof suggestions.complete>): void => {
    if (completed) write(completed);
  };
  const startFile = (): void => {
    const before = text.slice(0, caret);
    const start = `${before}${before === "" || /\s$/.test(before) ? "" : " "}@`;
    write({ text: start + text.slice(caret), caret: start.length });
  };
  const startCommand = (): void => write({ text: `/${text}`, caret: 1 });

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.nativeEvent.isComposing) return;
    if (suggestions.isOpen && steer(e, suggestions, pick)) {
      e.preventDefault();
      return;
    }
    if (e.key !== "Enter" || e.shiftKey) return;
    e.preventDefault();
    e.currentTarget.form?.requestSubmit();
  };

  return (
    <div
      className={styles.field}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const dropped = Array.from(e.dataTransfer.files);
        if (dropped.length === 0) return;
        e.preventDefault();
        void attachments.add(dropped);
      }}
    >
      {suggestions.isOpen && (
        <SuggestionList
          id={listId}
          suggestions={suggestions}
          onPick={(item) => pick(suggestions.complete(item))}
        />
      )}
      <textarea
        ref={textRef}
        rows={rows}
        autoFocus={autoFocus}
        aria-label={label}
        aria-autocomplete="list"
        aria-controls={suggestions.isOpen ? listId : undefined}
        aria-activedescendant={
          suggestions.isOpen && suggestions.items.length > 0
            ? `${listId}-${suggestions.chosen}`
            : undefined
        }
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          const { value, selectionStart } = e.target;
          setCaret(selectionStart);
          attachments.forgetProblem();
          onChange((d) => ({ ...d, text: value }));
        }}
        onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          const pasted = Array.from(e.clipboardData.files);
          // Copied text can bring a picture of itself.
          if (pasted.length === 0 || e.clipboardData.types.includes("text/plain")) return;
          e.preventDefault();
          void attachments.add(pasted);
        }}
      />
      {images.length > 0 && (
        <ImageStrip
          images={images}
          onRemove={(image) =>
            onChange((d) => ({ ...d, images: d.images.filter((other) => other !== image) }))
          }
        />
      )}
      {attachments.problem && (
        <p role="alert" className={styles.problem}>
          {attachments.problem}
        </p>
      )}
      <div className={styles.tools}>
        <ImagePicker onPick={(files) => void attachments.add(files)} />
        <button type="button" title="Name a file in the project, or type @" onClick={startFile}>
          @ File
        </button>
        <button
          type="button"
          title="Use a command, or type / at the start"
          disabled={/^\s*\//.test(text)}
          onClick={startCommand}
        >
          / Command
        </button>
        {children}
      </div>
    </div>
  );
}

/** @returns whether the key was for the list */
function steer(
  { key, shiftKey }: KeyboardEvent,
  { items, move, complete, dismiss }: ReturnType<typeof useSuggestions>,
  pick: (completed: ReturnType<typeof complete>) => void,
): boolean {
  if (key === "Escape") {
    dismiss();
    return true;
  }
  if (items.length === 0) return false;
  if (key === "ArrowDown" || key === "ArrowUp") {
    move(key === "ArrowDown" ? 1 : -1);
    return true;
  }
  if ((key === "Enter" || key === "Tab") && !shiftKey) {
    pick(complete());
    return true;
  }
  return false;
}
