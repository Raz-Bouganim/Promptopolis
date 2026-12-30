import { BranchView } from "./branch/BranchView.tsx";
import { ChangesView } from "./changes/ChangesView.tsx";
import { ConversationView } from "./conversation/ConversationView.tsx";
import { JournalView } from "./journal/JournalView.tsx";
import { RunView } from "./run/RunView.tsx";
import type { WorkView } from "./work-view.ts";

/** In the order of their number keys. */
export const WORK_VIEWS: readonly WorkView[] = [
  { id: "conversation", label: "Conversation", View: ConversationView },
  { id: "changes", label: "Changes", View: ChangesView },
  { id: "branch", label: "Branch", View: BranchView },
  { id: "run", label: "Run", View: RunView },
  { id: "journal", label: "Journal", View: JournalView },
];
