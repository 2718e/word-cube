import { expect, it } from "vitest";
import { faces, puzzle } from "./puzzle";
import { cellKey, correctCells, faceSlots, parseGuesses } from "./guesses";

it("maps all six faces to three complete ordered rows", () => {
  const solution = new Map(
    puzzle.cells.map((c) => [cellKey(c.position), c.letter]),
  );
  for (const face of faces) {
    const slots = faceSlots(face);
    expect(slots).toHaveLength(3);
    expect(new Set(slots.flatMap((s) => s.cells.map(cellKey))).size).toBe(15);
    for (const slot of slots) {
      expect(slot.cells).toHaveLength(5);
      expect(slot.cells.every((p) => solution.has(cellKey(p)))).toBe(true);
    }
  }
  expect(faceSlots("Front")[0].cells).toEqual([
    [0, 0, 0],
    [1, 0, 0],
    [2, 0, 0],
    [3, 0, 0],
    [4, 0, 0],
  ]);
  expect(faceSlots("Back")[0].cells[0]).toEqual([4, 0, 4]);
  expect(faceSlots("Top")[0].cells[0]).toEqual([0, 0, 4]);
  expect(faceSlots("Bottom")[0].cells[0]).toEqual([0, 4, 0]);
});

it("round trips attempts and retains only exact matches across shared cells", () => {
  const guesses = [{ word: "DAWNS", slots: faceSlots("Front") }];
  const restored = parseGuesses(JSON.stringify(guesses));
  expect(restored).toEqual(guesses);
  const correct = correctCells(restored);
  expect(correct.get("0,0,0")).toBe("D");
  expect(correct.get("4,0,0")).toBe("S");
  expect(correct.has("0,2,0")).toBe(false);
  expect(
    correctCells([...restored, { word: "XXXXX", slots: faceSlots("Top") }]).get(
      "0,0,0",
    ),
  ).toBe("D");
});

it("discards damaged storage without losing valid attempts", () => {
  expect(parseGuesses("broken")).toEqual([]);
  expect(parseGuesses(null)).toEqual([]);
  expect(parseGuesses('{"slots":[]}')).toEqual([]);
  const good = { word: "DAWNS", slots: faceSlots("Front") };
  expect(
    parseGuesses(
      JSON.stringify([
        null,
        {},
        good,
        { ...good, slots: [{ id: "bad", cells: [[9, 9, 9]] }] },
      ]),
    ),
  ).toEqual([good]);
});
