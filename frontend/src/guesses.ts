import { puzzle } from "./puzzle";
import { normals, type Face } from "./view";

export type Position = [number, number, number];
export type Slot = { id: string; cells: Position[] };
export type Guess = { word: string; slots: Slot[] };
export const storageKey = `wordcube:guesses:v1:${puzzle.id}`;
export const cellKey = (position: readonly number[]) => position.join(",");

// Ordered cell lists keep attempts independent of future multi-face/vertical layouts.
export type Direction = "horizontal" | "vertical";
export function faceSlots(
  face: Face,
  direction: Direction = "horizontal",
  turn = 0,
): Slot[] {
  return [0, 2, 4]
    .map((lane) => ({
      id: `${face}:${direction}:${turn}:${lane}`,
      cells: [0, 1, 2, 3, 4].map((index): Position => {
        let column = direction === "horizontal" ? index : lane;
        let faceRow = direction === "horizontal" ? lane : index;
        for (let i = 0; i < turn; i++)
          [column, faceRow] = [faceRow, 4 - column];
        const row = faceRow;
        switch (face) {
          case "Front":
            return [column, row, 0];
          case "Right":
            return [4, row, column];
          case "Back":
            return [4 - column, row, 4];
          case "Left":
            return [0, row, 4 - column];
          case "Top":
            return [column, 0, 4 - row];
          case "Bottom":
            return [column, 4, row];
        }
      }),
    }))
    .map((slot) => {
      const defined = puzzle.slots.find(
        (candidate) => slotKey(candidate as Slot) === slotKey(slot),
      );
      return defined
        ? {
            id: defined.id,
            cells: defined.cells.map((p) => [...p] as Position),
          }
        : slot;
    });
}

export function correctCells(guesses: Guess[]): Map<string, string> {
  const solution = new Map(
    puzzle.cells.map((cell) => [cellKey(cell.position), cell.letter]),
  );
  const correct = new Map<string, string>();
  for (const guess of guesses)
    for (const slot of guess.slots)
      slot.cells.forEach((position, index) => {
        const key = cellKey(position);
        if (solution.get(key) === guess.word[index])
          correct.set(key, guess.word[index]);
      });
  return correct;
}

export function parseGuesses(raw: string | null): Guess[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    const cells = new Set(puzzle.cells.map((cell) => cellKey(cell.position)));
    return value.filter(
      (guess): guess is Guess =>
        guess &&
        typeof guess.word === "string" &&
        /^[A-Z]{5}$/.test(guess.word) &&
        Array.isArray(guess.slots) &&
        guess.slots.length > 0 &&
        guess.slots.every(
          (slot: Slot) =>
            slot &&
            typeof slot.id === "string" &&
            Array.isArray(slot.cells) &&
            slot.cells.length === 5 &&
            slot.cells.every(
              (position) =>
                Array.isArray(position) &&
                position.length === 3 &&
                position.every(
                  (n) => Number.isInteger(n) && n >= 0 && n <= 4,
                ) &&
                cells.has(cellKey(position)),
            ),
        ),
    );
  } catch {
    return [];
  }
}

const solution = new Map(
  puzzle.cells.map((cell) => [cellKey(cell.position), cell.letter]),
);
export type Feedback = "correct" | "present" | "absent";
export function feedback(word: string, slot: Slot): Feedback[] {
  const answer = slot.cells.map((position) => solution.get(cellKey(position))!);
  const remaining = [...answer];
  const result: Feedback[] = answer.map((letter, i) => {
    if (letter !== word[i]) return "absent";
    remaining[i] = "";
    return "correct";
  });
  result.forEach((status, i) => {
    if (status === "correct") return;
    const index = remaining.indexOf(word[i]);
    if (index >= 0) {
      result[i] = "present";
      remaining[index] = "";
    }
  });
  return result;
}
export function yellowCells(
  guesses: Guess[],
  limit = 4,
): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const guess of guesses)
    for (const slot of guess.slots) {
      feedback(guess.word, slot).forEach((status, i) => {
        if (status !== "present") return;
        const key = cellKey(slot.cells[i]);
        const letters = (result.get(key) ?? []).filter(
          (letter) => letter !== guess.word[i],
        );
        result.set(key, [...letters, guess.word[i]].slice(-limit));
      });
    }
  return result;
}
// Only guesses whose word lies in this face's plane can contribute yellow letters.
// Filter before applying the four-letter limit, so other faces cannot evict them.
export function yellowFaceCells(
  guesses: Guess[],
  face: Face,
  limit = 4,
): Map<string, string[]> {
  return yellowCells(
    guesses.map((guess) => ({
      ...guess,
      slots: guess.slots.filter((slot) => {
        const axis = slot.cells[0].findIndex(
          (value, i) => value !== slot.cells[4][i],
        );
        return axis >= 0 && normals[face][axis] === 0;
      }),
    })),
    limit,
  );
}

// Keep physical axes so direction dots remain meaningful on shared cube faces.
export function yellowAxes(guesses: Guess[]): Map<string, Set<number>> {
  const result = new Map<string, Set<number>>();
  for (const guess of guesses)
    for (const slot of guess.slots) {
      const axis = slot.cells[0].findIndex(
        (value, i) => value !== slot.cells[4][i],
      );
      feedback(guess.word, slot).forEach((status, i) => {
        if (status !== "present") return;
        const key = `${cellKey(slot.cells[i])}:${guess.word[i]}`;
        const axes = result.get(key) ?? new Set<number>();
        axes.add(axis);
        result.set(key, axes);
      });
    }
  return result;
}
export const slotKey = (slot: Slot) => slot.cells.map(cellKey).sort().join(";");
const allSlots = puzzle.slots as Slot[];
export function completedSlots(guesses: Guess[]): Slot[] {
  const correct = correctCells(guesses);
  return allSlots.filter((slot) =>
    slot.cells.every((position) => correct.has(cellKey(position))),
  );
}
export function missCount(guesses: Guess[]): number {
  let misses = 0;
  let completed = 0;
  guesses.forEach((_, index) => {
    const next = completedSlots(guesses.slice(0, index + 1)).length;
    if (next === completed) misses++;
    completed = next;
  });
  return misses;
}
export function slotHistory(
  guesses: Guess[],
  slot: Slot,
): { word: string; feedback: Feedback[] }[] {
  return guesses.flatMap((guess) => {
    const match = guess.slots.find(
      (candidate) => slotKey(candidate) === slotKey(slot),
    );
    if (!match) return [];
    const word =
      cellKey(match.cells[0]) === cellKey(slot.cells[0])
        ? guess.word
        : [...guess.word].reverse().join("");
    return [{ word, feedback: feedback(word, slot) }];
  });
}

// A letter is excluded only when every current word has an observed all-grey
// occurrence, and no occurrence in that word was green or yellow.
export function excludedLetters(guesses: Guess[], slots: Slot[]): Set<string> {
  const excluded = slots.map((slot) => {
    const absent = new Set<string>();
    const present = new Set<string>();
    for (const entry of slotHistory(guesses, slot)) {
      [...entry.word].forEach((letter, i) => {
        if (entry.feedback[i] === "absent") absent.add(letter);
        else present.add(letter);
      });
    }
    return new Set([...absent].filter((letter) => !present.has(letter)));
  });
  return new Set(
    [...(excluded[0] ?? [])].filter((letter) =>
      excluded.every((set) => set.has(letter)),
    ),
  );
}
