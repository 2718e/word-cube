import type { Puzzle } from "./puzzle";
import { cellKey, type Guess, type Slot, type Position } from "./guesses";

// Raw JSON becomes trusted application data only at this boundary.
export function decodeGuesses(raw: string | null, puzzle: Puzzle): Guess[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    const cells = new Set(puzzle.cells.map((cell) => cellKey(cell.position)));
    // These predicates describe the existing storage format, not stricter game rules.
    function isStoredPosition(position: unknown): position is Position {
      if (!Array.isArray(position) || position.length !== 3) return false;
      const inBounds = position.every(
        (n) => Number.isInteger(n) && n >= 0 && n <= 4,
      );
      return inBounds && cells.has(cellKey(position));
    }
    function isStoredSlot(value: unknown): value is Slot {
      if (!value || typeof value !== "object") return false;
      const slot = value as Record<string, unknown>;
      if (typeof slot.id !== "string" || !Array.isArray(slot.cells))
        return false;
      return slot.cells.length === 5 && slot.cells.every(isStoredPosition);
    }
    function isStoredGuess(value: unknown): value is Guess {
      if (!value || typeof value !== "object") return false;
      const guess = value as Record<string, unknown>;
      if (typeof guess.word !== "string" || !/^[A-Z]{5}$/.test(guess.word))
        return false;
      if (!Array.isArray(guess.slots) || guess.slots.length === 0) return false;
      return guess.slots.every(isStoredSlot);
    }
    return value.filter(isStoredGuess);
  } catch {
    return [];
  }
}

export type GuessStorageBackend = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
>;

export function createGuessStorage(
  puzzle: Puzzle,
  getStorage: () => GuessStorageBackend = () => localStorage,
) {
  // Keep the existing key and format so previously saved games remain readable.
  const key = `wordcube:guesses:v1:${puzzle.id}`;
  return {
    load(): Guess[] {
      try {
        return decodeGuesses(getStorage().getItem(key), puzzle);
      } catch {
        return [];
      }
    },
    save(guesses: Guess[]): boolean {
      try {
        getStorage().setItem(key, JSON.stringify(guesses));
        return true;
      } catch {
        return false;
      }
    },
    clear(): boolean {
      try {
        getStorage().removeItem(key);
        return true;
      } catch {
        return false;
      }
    },
  };
}
