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
