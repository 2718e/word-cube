import rawPuzzles from "./puzzles.json";
import { parsePuzzleMetadata, type PuzzleMetadata } from "./puzzle-metadata";
export type Puzzle = Omit<(typeof rawPuzzles)[number], keyof PuzzleMetadata> &
  PuzzleMetadata;
export const puzzles: Puzzle[] = rawPuzzles.map((raw) => {
  const letters = new Map(
    raw.cells.map((cell) => [cell.position.join(","), cell.letter]),
  );
  const answers = new Set(
    raw.slots.map((slot) =>
      slot.cells.map((cell) => letters.get(cell.join(","))).join(""),
    ),
  );
  const metadata = parsePuzzleMetadata(raw, answers);
  const geometry: Omit<Puzzle, keyof PuzzleMetadata> = raw;
  return {
    ...geometry,
    ...metadata,
    collection: metadata.collection ?? "regular",
  };
});
export const puzzle = puzzles[0];
export const faces = [
  "Front",
  "Right",
  "Back",
  "Left",
  "Top",
  "Bottom",
] as const;
export function editGuess(current: string, key: string): string {
  if (key === "Backspace") return current.slice(0, -1);
  return /^[a-z]$/i.test(key) && current.length < 5
    ? current + key.toUpperCase()
    : current;
}
