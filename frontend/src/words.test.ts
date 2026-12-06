import { expect, it } from "vitest";
import { isValidWord } from "./words";
import { faceSlots, cellKey, createPuzzleEvaluator } from "./guesses";
import { faces, puzzle } from "./puzzle";

it("accepts words from the full dictionary, including filtered-out obscure words", () => {
  expect(isValidWord("DAWNS")).toBe(true);
  expect(isValidWord("AAHED")).toBe(true);
  expect(isValidWord("XXXXX")).toBe(false);
  expect(isValidWord("DAWN")).toBe(false);
  expect(isValidWord("")).toBe(false);
});

it("includes every solution word in its valid reading direction", () => {
  const solution = new Map(
    puzzle.cells.map((cell) => [cellKey(cell.position), cell.letter]),
  );
  for (const face of faces)
    for (const direction of ["horizontal", "vertical"] as const) {
      for (const slot of faceSlots(face, direction)) {
        const word = slot.cells
          .map((position) => solution.get(cellKey(position)))
          .join("");
        // A face may show a word backwards until the cube is turned around.
        expect(
          createPuzzleEvaluator(puzzle).isValidGuess(word) ||
            createPuzzleEvaluator(puzzle).isValidGuess(
              [...word].reverse().join(""),
            ),
          word,
        ).toBe(true);
      }
    }
});
