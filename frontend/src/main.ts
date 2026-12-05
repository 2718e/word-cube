import "./style.css";
import { puzzles } from "./puzzle";
import { startApp } from "./app";

const root = document.querySelector<HTMLDivElement>("#app")!;
const selectionKey = "word-cube:selected-puzzle";
let selected: string | null = null;
try {
  selected = localStorage.getItem(selectionKey);
} catch {
  /* Storage is optional. */
}
let app: ReturnType<typeof startApp>;
function selectPuzzle(id: string) {
  const puzzle = puzzles.find((entry) => entry.id === id) ?? puzzles[0];
  app?.dispose();
  try {
    localStorage.setItem(selectionKey, puzzle.id);
  } catch {
    /* Storage is optional. */
  }
  app = startApp(root, puzzle, selectPuzzle);
}
selectPuzzle(selected ?? puzzles[0].id);
if (import.meta.hot) import.meta.hot.dispose(() => app.dispose());
