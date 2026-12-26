import { useEffect, useState } from "react";

/** An element's height in CSS pixels, 0 while there is none. */
export function useHeight(): [ref: (element: HTMLElement | null) => void, height: number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!element) return;
    const watcher = new ResizeObserver(() => setHeight(element.offsetHeight));
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [element]);
  return [setElement, element ? height : 0];
}
