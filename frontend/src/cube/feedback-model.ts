import { faces } from "../puzzle";
import type { Guess, PuzzleEvaluator } from "../guesses";
export function deriveFeedback(guesses: Guess[], evaluator: PuzzleEvaluator) {
  const { correctCells, yellowCells, yellowAxes, yellowFaceCells } = evaluator;
  return {
    correct: correctCells(guesses),
    yellow: yellowCells(guesses),
    axes: yellowAxes(guesses),
    faceYellow: new Map(
      faces.map((face) => [face, yellowFaceCells(guesses, face)]),
    ),
  };
}
export type FeedbackModel = ReturnType<typeof deriveFeedback>;
export function feedbackChanged(
  key: string,
  current: FeedbackModel,
  previous: FeedbackModel,
) {
  return (
    previous.correct.get(key) !== current.correct.get(key) ||
    JSON.stringify(previous.yellow.get(key)) !==
      JSON.stringify(current.yellow.get(key)) ||
    faces.some(
      (face) =>
        JSON.stringify(current.faceYellow.get(face)!.get(key)) !==
        JSON.stringify(previous.faceYellow.get(face)!.get(key)),
    ) ||
    [...(current.yellow.get(key) ?? [])].some(
      (letter) =>
        JSON.stringify(
          [...(current.axes.get(`${key}:${letter}`) ?? [])].sort(),
        ) !==
        JSON.stringify(
          [...(previous.axes.get(`${key}:${letter}`) ?? [])].sort(),
        ),
    )
  );
}
