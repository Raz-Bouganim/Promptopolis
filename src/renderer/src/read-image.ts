import {
  IMAGE_TYPES,
  MAX_IMAGE_LENGTH,
  type ImageType,
  type MessageImage,
} from "../../shared/messages-ipc.ts";

/** Claude Code refuses larger ones when it can't shrink them itself. */
const MAX_SIDE = 2000;
/** More arguments than this overflow the stack. */
const BYTES_AT_ONCE = 0x8000;
/** Tried in order until the picture is small enough. */
const JPEG_QUALITIES = [0.9, 0.75, 0.5];

/**
 * An image the user attached, made small enough to send.
 *
 * @returns `null` when it isn't an image Claude can look at
 */
export async function readImage(file: File): Promise<MessageImage | null> {
  const mediaType = IMAGE_TYPES.find((type) => type === file.type);
  if (!mediaType) return null;
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) return null;
  const name = file.name || "image";
  try {
    const isSmall = Math.max(picture.width, picture.height) <= MAX_SIDE;
    const original = isSmall ? await base64(file) : null;
    if (original !== null && original.length <= MAX_IMAGE_LENGTH) {
      return { name, mediaType, data: original };
    }
    return await shrunk(picture, name);
  } finally {
    picture.close();
  }
}

async function shrunk(picture: ImageBitmap, name: string): Promise<MessageImage | null> {
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(picture.width * scale)),
    Math.max(1, Math.round(picture.height * scale)),
  );
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const png = await encoded(canvas, "image/png");
  if (png.length <= MAX_IMAGE_LENGTH) return { name, mediaType: "image/png", data: png };
  // JPEG has no transparency and would turn it black.
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  for (const quality of JPEG_QUALITIES) {
    const data = await encoded(canvas, "image/jpeg", quality);
    if (data.length <= MAX_IMAGE_LENGTH) return { name, mediaType: "image/jpeg", data };
  }
  return null;
}

async function encoded(
  canvas: OffscreenCanvas,
  type: ImageType,
  quality?: number,
): Promise<string> {
  return base64(await canvas.convertToBlob({ type, ...(quality !== undefined && { quality }) }));
}

/** Rejects when the file can't be read. */
async function base64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += BYTES_AT_ONCE) {
    text += String.fromCharCode(...bytes.subarray(i, i + BYTES_AT_ONCE));
  }
  return btoa(text);
}
