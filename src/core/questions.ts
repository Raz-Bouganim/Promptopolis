import type { ToolInput } from "./events.ts";

/** The tool an agent asks the user a question with. */
export const QUESTION_TOOL = "AskUserQuestion";

export interface Question {
  /** Also the key its answer is returned under. */
  readonly text: string;
  readonly header: string;
  readonly options: readonly QuestionOption[];
  readonly multiSelect: boolean;
}

export interface QuestionOption {
  readonly label: string;
  readonly description: string;
}

/** Answers by question text. */
export type Answers = Readonly<Record<string, string>>;

/** Reads the questions out of a call to `QUESTION_TOOL`, skipping malformed ones. */
export function questionsIn(input: ToolInput): Question[] {
  return records(input["questions"]).flatMap((q) => {
    const text = q["question"];
    if (typeof text !== "string") return [];
    return [
      {
        text,
        header: stringOr(q["header"], ""),
        multiSelect: q["multiSelect"] === true,
        options: records(q["options"]).flatMap((o) =>
          typeof o["label"] === "string"
            ? [{ label: o["label"], description: stringOr(o["description"], "") }]
            : [],
        ),
      },
    ];
  });
}

/**
 * One question's answer as the tool expects it.
 *
 * @param other - what the user typed instead of, or beside, the options
 * @returns `""` when nothing was picked or typed
 */
export function answerText(
  { multiSelect }: Question,
  picked: readonly string[],
  other: string,
): string {
  const typed = other.trim();
  if (multiSelect) return [...picked, ...(typed ? [typed] : [])].join(", ");
  return typed || (picked[0] ?? "");
}

function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((v): v is Record<string, unknown> => typeof v === "object" && v !== null)
    : [];
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}
