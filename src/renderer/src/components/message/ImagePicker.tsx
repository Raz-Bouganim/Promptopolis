import { useRef } from "react";
import { IMAGE_TYPES } from "../../../../shared/messages-ipc.ts";

/** A button that opens the system's file picker. */
export function ImagePicker({ onPick }: { onPick: (files: File[]) => void }): JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        title="Attach images. You can also paste or drop them."
        onClick={() => inputRef.current?.click()}
      >
        Image
      </button>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple
        accept={IMAGE_TYPES.join(",")}
        onChange={(e) => {
          onPick(Array.from(e.target.files ?? []));
          // Or choosing the same file again would change nothing.
          e.target.value = "";
        }}
      />
    </>
  );
}
