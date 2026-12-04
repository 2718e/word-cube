import { expect, it } from "vitest";
import { faces, puzzle } from "./puzzle";
import {
  feedback,
  yellowCells,
  yellowFaceCells,
  yellowAxes,
  excludedLetters,
  missCount,
  completedSlots,
  slotKey,
  slotHistory,
  cellKey,
  correctCells,
  faceSlots,
  parseGuesses,
} from "./guesses";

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

it("retains the physical direction of misplaced guesses on shared blocks", () => {
  const horizontal = faceSlots("Front")[0];
  const vertical = faceSlots("Front", "vertical")[0];
  const wordFor = (slot: typeof horizontal) => {
    const answer = slot.cells
      .map(
        (position) =>
          puzzle.cells.find(
            (cell) => cellKey(cell.position) === cellKey(position),
          )!.letter,
      )
      .join("");
    return answer.slice(1) + answer[0];
  };
  for (const [slot, axis] of [
    [horizontal, 0],
    [vertical, 1],
  ] as const) {
    const word = wordFor(slot);
    const result = yellowAxes([{ word, slots: [slot] }]);
    feedback(word, slot).forEach((status, i) => {
      if (status === "present")
        expect(result.get(`${cellKey(slot.cells[i])}:${word[i]}`)).toEqual(
          new Set([axis]),
        );
    });
  }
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

it("hides yellow letters on faces perpendicular to their source word", () => {
  const slot = faceSlots("Front")[0];
  const guesses = [{ word: "AWNSD", slots: [slot] }];
  expect(yellowCells(guesses).get("0,0,0")).toEqual(["A"]);
  expect(yellowFaceCells(guesses, "Front").get("0,0,0")).toEqual(["A"]);
  expect(yellowFaceCells(guesses, "Top").get("0,0,0")).toEqual(["A"]);
  expect(yellowFaceCells(guesses, "Left").has("0,0,0")).toBe(false);
  expect(yellowFaceCells(guesses, "Right").size).toBe(0);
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

it("preserves the existing permissive storage policy while rejecting malformed shapes", () => {
  // IDs and ordered coordinates remain authoritative; this refactor does not
  // require a known slot ID, unique cells, or dictionary membership.
  const good = {
    word: "ZZZZZ",
    slots: [
      { id: "custom", cells: Array.from({ length: 5 }, () => [0, 0, 0]) },
    ],
  };
  const invalid = [
    { ...good, word: "dawns" },
    { ...good, slots: [] },
    { ...good, slots: [null] },
    { ...good, slots: [{ id: 1, cells: good.slots[0].cells }] },
    ...[[0, 0], [0.5, 0, 0], ["0", 0, 0], [5, 0, 0], [1, 1, 1], null].map(
      (position) => ({
        ...good,
        slots: [{ id: "bad", cells: Array(5).fill(position) }],
      }),
    ),
  ];
  expect(parseGuesses(JSON.stringify([...invalid, good]))).toEqual([good]);
});

it("keeps puzzle-specific rules and storage independent between sessions", async () => {
  const { createGuessRules } = await import("./guesses");
  const alternate = structuredClone(puzzle);
  alternate.id = `${puzzle.id}-alternate`;
  alternate.cells.forEach((cell) => {
    cell.letter = "Z";
  });
  alternate.slots[0].cells.reverse();
  const original = createGuessRules(puzzle);
  const other = createGuessRules(alternate);
  const originalSlot = original.faceSlots("Front")[0];
  expect(other.storageKey).not.toBe(original.storageKey);
  expect(other.feedback("ZZZZZ", originalSlot)).toEqual(
    Array(5).fill("correct"),
  );
  expect(original.feedback("ZZZZZ", originalSlot)).toContain("absent");
  expect(other.faceSlots("Front")[0].cells).toEqual(
    [...originalSlot.cells].reverse(),
  );
});
