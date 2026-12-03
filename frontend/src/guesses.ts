import { puzzle } from "./puzzle";
import type { Face } from "./view";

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
  return [0, 2, 4].map((lane) => ({
    id: `${face}:${direction}:${turn}:${lane}`,
    cells: [0, 1, 2, 3, 4].map((index): Position => {
      let column = direction === "horizontal" ? index : lane;
      let faceRow = direction === "horizontal" ? lane : index;
      for (let i = 0; i < turn; i++) [column, faceRow] = [faceRow, 4 - column];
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
  }));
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
