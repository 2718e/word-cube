import { expect, it } from "vitest";
import { faces, type Puzzle } from "./puzzle";
import legacy from "./fixtures/legacy-puzzle.json";
const puzzle: Puzzle = { ...legacy[0], category: "consistent", seed: 0 };
import { createPuzzleEvaluator, slotKey, cellKey } from "./guesses";
import { crossingGuesses, crossingPuzzle } from "./fixtures/crossing-example";
const {
  feedback,
  yellowCells,
  yellowFaceCells,
  yellowAxes,
  excludedLetters,
  missCount,
  completedSlots,
  slotHistory,
  correctCells,
  faceSlots,
} = createPuzzleEvaluator(puzzle);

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
  expect(faceSlots("Back")[0].cells[0]).toEqual([0, 0, 4]);
  expect(faceSlots("Top")[0].cells[0]).toEqual([0, 0, 4]);
  expect(faceSlots("Bottom")[0].cells[0]).toEqual([0, 4, 0]);
});

it("retains only exact matches across shared cells", () => {
  const guesses = [{ word: "DAWNS", slots: faceSlots("Front") }];
  const restored = guesses;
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

it("uses duplicate-aware yellow feedback and keeps the latest four distinct letters", () => {
  const slot = faceSlots("Front")[0];
  expect(feedback("SSSSS", slot)).toEqual([
    "absent",
    "absent",
    "absent",
    "absent",
    "correct",
  ]);
  const answer = slot.cells
    .map(
      (p) =>
        puzzle.cells.find((c) => cellKey(c.position) === cellKey(p))!.letter,
    )
    .join("");
  expect(feedback(answer, slot)).toEqual(Array(5).fill("correct"));
  const attempts = [...answer]
    .slice(1)
    .map((letter) => ({ word: letter + "XXXXX".slice(1), slots: [slot] }));
  expect(yellowCells(attempts).get(cellKey(slot.cells[0]))).toEqual([
    ...new Set([...answer].slice(1)),
  ]);
});

it("charges misses only when no new word completes and reconstructs reversed history", () => {
  const slot = faceSlots("Front")[0];
  const attempts = [
    { word: "XXXXX", slots: [slot] },
    { word: "DAWNS", slots: [slot] },
  ];
  expect(missCount(attempts)).toBe(1);
  expect(missCount([...attempts, attempts[1]])).toBe(2);
  expect(completedSlots(attempts).map(slotKey)).toContain(slotKey(slot));
  const reverse = { ...slot, cells: [...slot.cells].reverse() };
  expect(slotHistory(attempts, reverse).map((row) => row.word)).toEqual([
    "XXXXX",
    "SNWAD",
  ]);
});

it("reports all crossing word axes regardless of which direction was guessed", () => {
  const horizontal = faceSlots("Front")[0];
  const vertical = faceSlots("Front", "vertical")[0];
  // The corner joins DAWNS (x), DECAF (y), and DUCAT (z).
  for (const [slot, letter, expected] of [
    [horizontal, "N", [0]],
    [horizontal, "E", [1]],
    [horizontal, "C", [1, 2]],
    [vertical, "N", [0]],
    [vertical, "A", [0, 1, 2]],
  ] as const) {
    const result = yellowAxes([{ word: letter + "XXXX", slots: [slot] }]);
    expect(result.get(`0,0,0:${letter}`)).toEqual(new Set(expected));
  }
});

it("checks crossing words even when the submitted word's feedback is grey", () => {
  const evaluator = createPuzzleEvaluator(crossingPuzzle);
  const across = crossingPuzzle.slots[0],
    down = crossingPuzzle.slots[1];
  for (const [slot, letter, expectedAxis] of [
    [across, "P", 1],
    [down, "C", 0],
  ] as const) {
    const word = `XX${letter}XX`;
    expect(evaluator.feedback(word, slot)[2]).toBe("absent");
    const guesses = [{ word, slots: [slot] }];
    expect(evaluator.yellowCells(guesses).get("2,2,0")).toEqual([letter]);
    expect(evaluator.yellowAxes(guesses).get(`2,2,0:${letter}`)).toEqual(
      new Set([expectedAxis]),
    );
  }
  const onlyAcross = [crossingGuesses[0]];
  expect(evaluator.yellowAxes(onlyAcross).get("2,2,0:N")).toEqual(
    new Set([0, 1]),
  );
  expect(evaluator.yellowFaceCells(onlyAcross, "Front").get("2,2,0")).toEqual([
    "N",
  ]);
  const reversed = { ...across, cells: [...across.cells].reverse() };
  expect(
    evaluator.yellowAxes([{ word: "LANOT", slots: [reversed] }]).get("2,2,0:N"),
  ).toEqual(new Set([0, 1]));
});

it("only reveals letters in words through the guessed cell and keeps exact matches green", () => {
  const evaluator = createPuzzleEvaluator(crossingPuzzle),
    slot = crossingPuzzle.slots[0];
  const guesses = [{ word: "PXAXX", slots: [slot] }];
  // P is in PLANT, but that vertical word does not cross the first square.
  expect(evaluator.yellowCells(guesses).has("0,2,0")).toBe(false);
  expect(evaluator.correctCells(guesses).get("2,2,0")).toBe("A");
  expect(evaluator.yellowCells(guesses).has("2,2,0")).toBe(false);
});

it("derives the full TONAL/LANDS help result from the gameplay rules", () => {
  const evaluator = createPuzzleEvaluator(crossingPuzzle);
  expect([...evaluator.yellowFaceCells(crossingGuesses, "Front")]).toEqual([
    ["2,2,0", ["N"]],
    ["3,2,0", ["A"]],
    ["2,0,0", ["L"]],
    ["2,1,0", ["A"]],
  ]);
  expect(evaluator.correctCells(crossingGuesses).size).toBe(0);
  const axes = evaluator.yellowAxes(crossingGuesses);
  expect(axes.get("3,2,0:A")).toEqual(new Set([0]));
  expect(axes.get("2,0,0:L")).toEqual(new Set([1]));
  expect(axes.get("2,2,0:N")).toEqual(new Set([0, 1]));
});

it("excludes keyboard letters only after all current slots rule them out", () => {
  const slots = faceSlots("Front");
  expect(
    excludedLetters([{ word: "XXXXX", slots: [slots[0]] }], slots).has("X"),
  ).toBe(false);
  const guesses = [{ word: "XXXXX", slots }];
  expect(excludedLetters(guesses, slots).has("X")).toBe(true);
  expect(
    excludedLetters(guesses, faceSlots("Front", "vertical")).has("X"),
  ).toBe(false);
  expect(excludedLetters(guesses, faceSlots("Back")).has("X")).toBe(false);
  expect(
    excludedLetters([{ word: "SSSSS", slots: [slots[0]] }], [slots[0]]).has(
      "S",
    ),
  ).toBe(false);
  expect(
    excludedLetters(
      guesses,
      slots.map((slot) => ({ ...slot, cells: [...slot.cells].reverse() })),
    ).has("X"),
  ).toBe(true);
});

it("shows crossing clues on relevant face planes and hides perpendicular-only clues", () => {
  const slot = faceSlots("Front")[0];
  const guesses = [{ word: "NXXXX", slots: [slot] }];
  expect(yellowCells(guesses).get("0,0,0")).toEqual(["N"]);
  expect(yellowFaceCells(guesses, "Front").get("0,0,0")).toEqual(["N"]);
  expect(yellowFaceCells(guesses, "Top").get("0,0,0")).toEqual(["N"]);
  expect(yellowFaceCells(guesses, "Left").has("0,0,0")).toBe(false);
  const crossing = [{ word: "CXXXX", slots: [slot] }];
  expect(yellowFaceCells(crossing, "Left").get("0,0,0")).toEqual(["C"]);
});

it("honours independently reversed puzzle lanes on shared faces", () => {
  const defined = puzzle.slots.find(
    (slot) => slot.id === faceSlots("Front")[1].id,
  )!;
  const original = defined.cells;
  try {
    defined.cells = [...original].reverse();
    expect(faceSlots("Front")[1].cells).toEqual([...original].reverse());
    expect(faceSlots("Front")[0].cells[0]).toEqual([0, 0, 0]);
    const guess = { word: "BMILC", slots: [faceSlots("Front")[1]] };
    expect([...correctCells([guess]).keys()].sort()).toEqual(
      original.map(cellKey).sort(),
    );
    expect(
      slotHistory([guess], {
        id: "old",
        cells: original as [number, number, number][],
      })[0].word,
    ).toBe("CLIMB");
  } finally {
    defined.cells = original;
  }
});

it("retains eight recent misplaced letters for expansion while tiles keep four", () => {
  const slots = [
    faceSlots("Front")[0],
    faceSlots("Front", "vertical")[0],
    faceSlots("Top", "vertical")[0],
  ];
  const letters = new Map(
    puzzle.cells.map((cell) => [cellKey(cell.position), cell.letter]),
  );
  const attempts = slots.flatMap((slot) =>
    slot.cells.slice(1).map((position) => ({
      word: letters.get(cellKey(position))! + "XXXX",
      slots: [slot],
    })),
  );
  const all = yellowCells(attempts, 8).get("0,0,0")!;
  expect(all).toHaveLength(8);
  expect(yellowCells(attempts).get("0,0,0")).toEqual(all.slice(-4));
  expect(
    yellowFaceCells(attempts, "Front", 8).get("0,0,0")!.length,
  ).toBeGreaterThan(4);
});

it("keeps puzzle-specific evaluation independent between sessions", async () => {
  const { createPuzzleEvaluator } = await import("./guesses");
  const alternate = structuredClone(puzzle);
  alternate.id = `${puzzle.id}-alternate`;
  alternate.cells.forEach((cell) => {
    cell.letter = "Z";
  });
  alternate.slots[0].cells.reverse();
  const original = createPuzzleEvaluator(puzzle);
  const other = createPuzzleEvaluator(alternate);
  const originalSlot = original.faceSlots("Front")[0];
  expect(other.feedback("ZZZZZ", originalSlot)).toEqual(
    Array(5).fill("correct"),
  );
  expect(original.feedback("ZZZZZ", originalSlot)).toContain("absent");
  expect(other.faceSlots("Front")[0].cells).toEqual(
    [...originalSlot.cells].reverse(),
  );
});

it("keeps duplicate clues beside green letters until every other occurrence is found", () => {
  const slot = crossingPuzzle.slots[0];
  const evaluator = createPuzzleEvaluator({
    ...crossingPuzzle,
    slots: [slot],
    cells: slot.cells.map((position, i) => ({ position, letter: "CRAIC"[i] })),
  });
  const guesses = [{ word: "CARET", slots: [slot] }];
  expect(evaluator.correctCells(guesses).get("0,2,0")).toBe("C");
  expect([...evaluator.yellowCells(guesses)]).toEqual([
    ["0,2,0", ["C"]],
    ["1,2,0", ["A"]],
    ["2,2,0", ["R"]],
  ]);
  guesses.push({ word: "CROCK", slots: [slot] });
  expect(evaluator.yellowCells(guesses).has("2,2,0")).toBe(false);
  expect(evaluator.yellowCells(guesses).get("3,2,0")).toEqual(["C"]);
  guesses.push({ word: "CODEC", slots: [slot] });
  expect([...evaluator.yellowCells(guesses)]).toEqual([["1,2,0", ["A"]]]);
  expect(evaluator.yellowAxes(guesses).has("0,2,0:C")).toBe(false);
});

it("removes solved directional dots while keeping unresolved crossing clues", () => {
  const evaluator = createPuzzleEvaluator(crossingPuzzle);
  const [across, down] = crossingPuzzle.slots;
  const guesses = [{ word: "XXNXX", slots: [across] }];
  expect(evaluator.yellowAxes(guesses).get("2,2,0:N")).toEqual(new Set([0, 1]));
  guesses.push({ word: "XXXNX", slots: [across] });
  expect(evaluator.yellowAxes(guesses).get("2,2,0:N")).toEqual(new Set([1]));
  guesses.push({ word: "XXXNX", slots: [down] });
  expect(evaluator.yellowCells(guesses).has("2,2,0")).toBe(false);
  expect(evaluator.yellowAxes(guesses).has("2,2,0:N")).toBe(false);
});
