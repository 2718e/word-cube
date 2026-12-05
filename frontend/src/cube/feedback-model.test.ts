import { expect, it } from "vitest";
import { createPuzzleEvaluator } from "../guesses";
import type { Puzzle } from "../puzzle";
import legacy from "../fixtures/legacy-puzzle.json";
const puzzle: Puzzle = { ...legacy[0], category: "consistent", seed: 0 };
const { faceSlots } = createPuzzleEvaluator(puzzle);
import { deriveFeedback as derive, feedbackChanged } from "./feedback-model";

const deriveFeedback = (guesses: Parameters<typeof derive>[0]) =>
  derive(guesses, createPuzzleEvaluator(puzzle));

it("keeps shared-cell feedback distinct from feedback visible on each face", () => {
  const model = deriveFeedback([
    { word: "AWNSD", slots: [faceSlots("Front")[0]] },
  ]);
  expect(model.yellow.get("0,0,0")).toEqual(["A"]);
  expect(model.faceYellow.get("Front")!.get("0,0,0")).toEqual(["A"]);
  expect(model.faceYellow.get("Top")!.get("0,0,0")).toEqual(["A"]);
  expect(model.faceYellow.get("Left")!.has("0,0,0")).toBe(false);
  expect(model.axes.get("0,0,0:A")).toEqual(new Set([0]));
});

it("rebuilds changed cells while retaining feedback for unchanged cells", () => {
  const previous = deriveFeedback([
    { word: "AWNSD", slots: [faceSlots("Front")[0]] },
  ]);
  const current = deriveFeedback([
    { word: "AWNSD", slots: [faceSlots("Front")[0]] },
    { word: "DAWNS", slots: [faceSlots("Front")[0]] },
  ]);
  expect(current.correct.get("0,0,0")).toBe("D");
  expect(feedbackChanged("0,0,0", current, previous)).toBe(true);
  expect(feedbackChanged("0,2,0", current, previous)).toBe(false);
  expect(
    feedbackChanged(
      "0,0,0",
      current,
      deriveFeedback([
        { word: "AWNSD", slots: [faceSlots("Front")[0]] },
        { word: "DAWNS", slots: [faceSlots("Front")[0]] },
      ]),
    ),
  ).toBe(false);
});
