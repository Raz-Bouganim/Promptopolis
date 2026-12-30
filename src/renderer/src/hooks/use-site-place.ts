import { useEffect, type RefObject } from "react";

/** Not in TypeScript's own types yet. */
interface VisibilityObserverInit extends IntersectionObserverInit {
  trackVisibility: true;
  /** Milliseconds, at least 100. */
  delay: number;
}

/** All of it, but for a rounded pixel. */
const MOSTLY = 0.99;

/**
 * Keeps the page in the preview over an element. The page is drawn over everything in the window,
 * so it hides while anything else, such as a side panel, covers the element.
 */
export function useSitePlace(ref: RefObject<HTMLElement>): void {
  useEffect(() => {
    const element = ref.current;
    if (!element || !window.promptopolis) return;
    let isClear = false;
    const place = (): void => {
      const { x, y, width, height } = element.getBoundingClientRect();
      window.promptopolis.run.placeSite(isClear ? { x, y, width, height } : null);
    };
    const options: VisibilityObserverInit = {
      trackVisibility: true,
      delay: 100,
      threshold: [0, MOSTLY, 1],
    };
    const cover = new IntersectionObserver((entries) => {
      const last = entries.at(-1) as
        (IntersectionObserverEntry & { isVisible: boolean }) | undefined;
      // Scrolled partly out of its box, it would lie over what is around that.
      isClear = last !== undefined && last.isVisible && last.intersectionRatio > MOSTLY;
      place();
    }, options);
    const size = new ResizeObserver(place);
    cover.observe(element);
    size.observe(element);
    document.addEventListener("scroll", place, true);
    return () => {
      cover.disconnect();
      size.disconnect();
      document.removeEventListener("scroll", place, true);
      window.promptopolis.run.placeSite(null);
    };
  }, [ref]);
}
