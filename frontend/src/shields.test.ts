import { expect, it } from "vitest";
import { createPuzzleEvaluator, type Guess } from "./guesses";
import { crossingPuzzle } from "./fixtures/crossing-example";
import type { Puzzle } from "./puzzle";

const themed: Puzzle = {
  ...crossingPuzzle,
  theme: {
    title: "Birds",
    words: ["CRANE", "PLANT"],
    titleStyle: { pattern: "solid", colors: ["#123456"] },
    celebrationShape: "star",
  },
};
const [across, down] = crossingPuzzle.slots;
// Both words lack only their shared A. The final guess completes both.
const history: Guess[] = [
  { word: "CRXNE", slots: [across] },
  { word: "PLXNT", slots: [down] },
  { word: "CRANE", slots: [across] },
];
it("stacks theme rewards with crossing multiword rewards and spends them on future misses", () => {
  const evaluator = createPuzzleEvaluator(themed);
  expect(evaluator.gameplayState(history)).toEqual({
    misses: 2,
    shields: 3,
    theme: { completedWords: ["CRANE", "PLANT"], completed: 2, total: 2 },
  });
  const repeat = history[2];
  for (let count = 1; count <= 4; count++) {
    const state = evaluator.gameplayState([
      ...history,
      ...Array<Guess>(count).fill(repeat),
    ]);
    expect(state.shields).toBe(Math.max(0, 3 - count));
    expect(state.misses).toBe(2 + Math.max(0, count - 3));
    expect(state.theme.completed).toBe(2);
  }
  expect(evaluator.gameplayState([])).toEqual({
    misses: 0,
    shields: 0,
    theme: { completedWords: [], completed: 0, total: 2 },
  });
});
it("reconstructs unthemed bonuses from serialized history and respects chronology", () => {
  const evaluator = createPuzzleEvaluator(crossingPuzzle);
  expect(
    evaluator.gameplayState(JSON.parse(JSON.stringify(history))),
  ).toMatchObject({ misses: 2, shields: 1, theme: { total: 0 } });
  expect(
    evaluator.gameplayState([...history, history[2], history[2]]),
  ).toMatchObject({ misses: 3, shields: 0 });
});
it("uses ordered answers and explicit theme membership", () => {
  const reversed: Puzzle = {
    ...themed,
    slots: [{ ...across, cells: [...across.cells].reverse() }, down],
    theme: { ...themed.theme!, words: ["ENARC"] },
  };
  expect(createPuzzleEvaluator(reversed).gameplayState(history)).toMatchObject({
    shields: 2,
    theme: { completedWords: ["ENARC"], total: 1 },
  });
});

it("caps lifetime theme shields at four even after spending them", () => {
  const words = ["MERRY", "JOLLY", "SANTA", "GIFTS", "JESUS"];
  const slots = words.map((_, i) => ({
    id: String(i),
    cells: Array.from({ length: 5 }, (_, x) => [x, i, 0]),
  }));
  const custom = {
    ...themed,
    slots,
    cells: words.flatMap((word, i) =>
      [...word].map((letter, x) => ({ position: [x, i, 0], letter })),
    ),
    theme: { ...themed.theme!, words },
  } as Puzzle;
  const guesses = words.flatMap((word, i) => [
    { word, slots: [slots[i]] },
    { word: "XXXXX", slots: [slots[i]] },
  ]) as Guess[];
  const state = createPuzzleEvaluator(custom).gameplayState(guesses);
  expect(state).toMatchObject({
    shields: 0,
    misses: 1,
    theme: { completed: 5, total: 5 },
  });
});
