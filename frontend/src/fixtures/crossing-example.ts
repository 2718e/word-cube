import type { Puzzle } from "../puzzle";
import type { Guess, Position, Slot } from "../guesses";

// A small puzzle shared by the help illustrations and gameplay regression tests.
const across: Slot = {
  id: "across",
  cells: Array.from({ length: 5 }, (_, i): Position => [i, 2, 0]),
};
const down: Slot = {
  id: "down",
  cells: Array.from({ length: 5 }, (_, i): Position => [2, i, 0]),
};
const cells = new Map<string, { position: Position; letter: string }>();
for (const [slot, word] of [
  [across, "CRANE"],
  [down, "PLANT"],
] as const)
  slot.cells.forEach((position, i) =>
    cells.set(position.join(","), { position, letter: word[i] }),
  );
export const crossingPuzzle = {
  id: "help-crossing",
  name: "Crossing words example",
  category: "consistent",
  type: "crossing-example",
  seed: 0,
  cells: [...cells.values()],
  slots: [across, down],
} satisfies Puzzle;
export const crossingGuesses: Guess[] = [
  { word: "TONAL", slots: [across] },
  { word: "LANDS", slots: [down] },
];
