import {
  IMAGE_TYPES,
  MAX_IMAGE_LENGTH,
  MAX_IMAGES,
  type MessageExtras,
  type MessageImage,
} from "../shared/messages-ipc.ts";

/**
 * What a message from the window carries besides its text.
 *
 * @throws when it isn't what the window can make
 */
export function messageExtras({ images, model }: MessageExtras): MessageExtras {
  if (images !== undefined && !(Array.isArray(images) && images.every(isImage))) {
    throw new Error("unreadable image");
  }
  if (images !== undefined && images.length > MAX_IMAGES) throw new Error("too many images");
  if (model !== undefined && (typeof model !== "string" || model === "")) {
    throw new Error("unknown model");
  }
  return {
    ...(images !== undefined && images.length > 0 && { images }),
    ...(model !== undefined && { model }),
  };
}

function isImage(sent: unknown): sent is MessageImage {
  if (typeof sent !== "object" || sent === null) return false;
  const { name, mediaType, data } = sent as Partial<Record<keyof MessageImage, unknown>>;
  return (
    typeof name === "string" &&
    IMAGE_TYPES.some((type) => type === mediaType) &&
    typeof data === "string" &&
    data.length > 0 &&
    data.length <= MAX_IMAGE_LENGTH
  );
}
