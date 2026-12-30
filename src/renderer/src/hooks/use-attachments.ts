import { useState } from "react";
import { MAX_IMAGES, type MessageImage } from "../../../shared/messages-ipc.ts";
import { readImage } from "../read-image.ts";

export interface Attachments {
  /** Why the last ones weren't all taken, or `null`. */
  readonly problem: string | null;
  /** Some aren't in the message yet. */
  readonly isReading: boolean;
  forgetProblem: () => void;
  add: (files: readonly File[]) => Promise<void>;
}

/** @param onAdd - gets a change, because more can be attached while these are read */
export function useAttachments(
  count: number,
  onAdd: (added: readonly MessageImage[]) => void,
): Attachments {
  const [problem, setProblem] = useState<string | null>(null);
  const [reading, setReading] = useState(0);
  return {
    problem,
    isReading: reading > 0,
    forgetProblem: () => setProblem(null),
    async add(files) {
      const taken = files.slice(0, Math.max(0, MAX_IMAGES - count));
      setReading((n) => n + 1);
      const read = await Promise.all(taken.map((file) => readImage(file).catch(() => null)));
      const images = read.filter((image) => image !== null);
      setReading((n) => n - 1);
      if (images.length > 0) onAdd(images);
      const isUnreadable = images.length < taken.length;
      setProblem(
        isUnreadable
          ? "Only PNG, JPEG, GIF and WebP images can be attached. For a file in the project, type @."
          : taken.length < files.length
            ? `A message takes up to ${MAX_IMAGES} images.`
            : null,
      );
    },
  };
}
