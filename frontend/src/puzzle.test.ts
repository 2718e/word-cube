import { describe, expect, it } from "vitest";
import { editGuess, puzzle } from "./puzzle";
describe("build-time puzzle", () => {
  it("contains the 74 unique cells of the hollow punched shell", () => {
    expect(puzzle.cells).toHaveLength(74);
    expect(new Set(puzzle.cells.map((c) => c.position.join(","))).size).toBe(
      74,
    );
    for (const { position: p, letter } of puzzle.cells) {
      expect(p.some((v) => v === 0 || v === 4)).toBe(true);
      expect(p.filter((v) => v % 2).length).toBeLessThan(2);
      expect(letter).toMatch(/^[A-Z]$/);
    }
  });
  it("supports bounded draft input and deletion without submitting", () => {
    expect(editGuess("CUB", "e")).toBe("CUBE");
    expect(editGuess("CUBES", "a")).toBe("CUBES");
    expect(editGuess("CUBE", "Backspace")).toBe("CUB");
    expect(editGuess("CUBE", "Enter")).toBe("CUBE");
  });
});

it("maps every catalog lane to its defined reading direction and accepts its answer", async () => {
  const { puzzles } = await import("./puzzle");
  const { createPuzzleEvaluator, cellKey } = await import("./guesses");
  const { isValidWord } = await import("./words");
  for (const entry of puzzles) {
    const evaluator = createPuzzleEvaluator(entry);
    const letters = new Map(
      entry.cells.map((c) => [cellKey(c.position), c.letter]),
    );
    for (const face of [
      "Front",
      "Back",
      "Left",
      "Right",
      "Top",
      "Bottom",
    ] as const) {
      for (const direction of ["horizontal", "vertical"] as const) {
        for (const slot of evaluator.faceSlots(face, direction)) {
          expect(slot.cells).toEqual(
            entry.slots.find((s) => s.id === slot.id)!.cells,
          );
          const answer = slot.cells
            .map((p) => letters.get(cellKey(p)))
            .join("");
          expect(isValidWord(answer)).toBe(true);
          expect(evaluator.feedback(answer, slot)).toEqual(
            Array(5).fill("correct"),
          );
        }
      }
    }
  }
});
