import { useState } from "react";
import type { WorkViewId } from "../components/work/work-view.ts";

export interface WorkScreenModel {
  /** What it shows, or `null` while it is closed. */
  readonly view: WorkViewId | null;
  readonly isMapHidden: boolean;
  show: (view: WorkViewId) => void;
  close: () => void;
  toggleMap: () => void;
}

/** The screen beside the map. It follows whichever agent is selected. */
export function useWorkScreen(): WorkScreenModel {
  const [view, setView] = useState<WorkViewId | null>(null);
  const [isMapHidden, setIsMapHidden] = useState(false);
  return {
    view,
    isMapHidden,
    show: setView,
    close: () => setView(null),
    toggleMap: () => setIsMapHidden((isHidden) => !isHidden),
  };
}
