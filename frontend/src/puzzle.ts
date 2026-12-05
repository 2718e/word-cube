import puzzles from "./puzzles.json";
export { puzzles };
export type Puzzle = (typeof puzzles)[number];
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
