import { useEffect, useRef } from "react";
import type { Bitmap } from "./world-map/art/pixels.ts";

interface PixelPictureProps {
  picture: Bitmap;
  /** In art pixels. A smaller frame than the picture cuts off its bottom. */
  width: number;
  height: number;
  className: string | undefined;
}

export function PixelPicture({
  picture,
  width,
  height,
  className,
}: PixelPictureProps): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    const image = new ImageData(new Uint8ClampedArray(picture.data), picture.width, picture.height);
    context.clearRect(0, 0, width, height);
    context.putImageData(
      image,
      (width - picture.width) >> 1,
      Math.max(0, height - picture.height) >> 1,
    );
  }, [picture, width, height]);
  return <canvas className={className} ref={ref} width={width} height={height} aria-hidden />;
}
