import { expect, it } from "vitest";
import { MAX_IMAGE_LENGTH, MAX_IMAGES, type MessageExtras } from "../../shared/messages-ipc.ts";
import { messageExtras } from "../message-extras.ts";

const image = { name: "a.png", mediaType: "image/png", data: "aGk=" } as const;

it("takes images and a model, and leaves everything else behind", () => {
  const sent = { images: [image], model: "opus", cwd: "/elsewhere" };
  expect(messageExtras(sent)).toEqual({ images: [image], model: "opus" });
  expect(messageExtras({ images: [] })).toEqual({});
});

it.each([
  ["another type", { images: [{ ...image, mediaType: "image/svg+xml" }] }],
  ["an image too large", { images: [{ ...image, data: "a".repeat(MAX_IMAGE_LENGTH + 1) }] }],
  ["too many images", { images: Array.from({ length: MAX_IMAGES + 1 }, () => image) }],
  ["something else", { images: "a.png" }],
  ["an empty model", { model: "" }],
])("refuses %s", (_, sent) => {
  expect(() => messageExtras(sent as unknown as MessageExtras)).toThrow();
});
