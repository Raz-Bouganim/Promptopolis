import { describe, expect, it } from "vitest";
import { answerText, questionsIn, type Question } from "../questions.ts";

const one: Question = { text: "Which?", header: "", options: [], multiSelect: false };
const many: Question = { ...one, multiSelect: true };

describe("questionsIn", () => {
  it("reads a question and drops malformed parts", () => {
    const input = {
      questions: [
        { question: "Which?", header: "Pick", options: [{ label: "A", description: "a" }, {}] },
        { header: "no text" },
        null,
      ],
    };
    expect(questionsIn(input)).toEqual([
      {
        text: "Which?",
        header: "Pick",
        multiSelect: false,
        options: [{ label: "A", description: "a" }],
      },
    ]);
    expect(questionsIn({})).toEqual([]);
  });
});

describe("answerText", () => {
  it("lets typed text replace a single choice", () => {
    expect(answerText(one, ["A"], "")).toBe("A");
    expect(answerText(one, ["A"], " mine ")).toBe("mine");
  });

  it("joins every choice and the typed one", () => {
    expect(answerText(many, ["A", "B"], "mine")).toBe("A, B, mine");
  });

  it("is empty until something is picked or typed", () => {
    expect(answerText(one, [], "  ")).toBe("");
    expect(answerText(many, [], "")).toBe("");
  });
});
