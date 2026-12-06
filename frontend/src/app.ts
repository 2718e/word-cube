import { editGuess, type Puzzle } from "./puzzle";
import {
  createPuzzleEvaluator,
  slotKey,
  type Guess,
  type Direction,
  type Slot,
} from "./guesses";
import { createGuessStorage } from "./guess-storage";
import { createCube, type Cube } from "./cube/cube";
import { mountLayout } from "./ui/layout";
import { createKeyboard } from "./ui/keyboard";
import { createDialogs } from "./ui/dialogs";
import { showExpandedTile } from "./ui/expanded-tile";
import { createThemeProgress } from "./ui/theme-progress";
import type { Catalog } from "./catalog";
export function startApp(
  root: HTMLElement,
  puzzle: Puzzle,
  onSelectPuzzle?: (id: string) => void,
  catalog?: Catalog,
  onCatalogChange?: () => void,
) {
  const evaluator = createPuzzleEvaluator(puzzle);
  const {
    completedSlots,
    excludedLetters,
    gameplayState,
    isValidGuess,
    correctCells,
    yellowFaceCells,
    yellowAxes,
    slotHistory,
  } = evaluator;
  const lifecycle = new AbortController();
  const host = mountLayout(root, puzzle);
  const themeProgress = createThemeProgress(root, puzzle.theme);
  const storage = createGuessStorage(puzzle);
  let guesses: Guess[] = storage.load();
  themeProgress.update(gameplayState(guesses).theme);
  let draft = "";
  let direction: Direction = "horizontal";
  let cube: Cube | undefined;
  let keyboardState = "";
  const dialogs = createDialogs(root, {
    catalog,
    onCatalogChange,
    signal: lifecycle.signal,
    onSelectPuzzle: (id) => onSelectPuzzle?.(id),
    onAnimationDuration: (seconds) => cube?.setAnimationDuration(seconds),
    onResetView: () => cube?.resetView(),
    onTestWords: () => cube?.celebrateWords(),
    onTestPuzzle: () => cube?.celebratePuzzle(),
    onResetPuzzle() {
      if (!cube) return;
      cube.reset();
      guesses = [];
      storage.clear();
      input("Escape");
      cube.setGuesses(guesses);
      updateGameplay();
    },
  });
  const keyboard = createKeyboard(root, {
    signal: lifecycle.signal,
    isValidGuess,
    onInput: input,
    onDirection() {
      if (!cube) return;
      direction = direction === "horizontal" ? "vertical" : "horizontal";
      keyboard.setDirection(direction, draft);
      cube.setDraft(draft, direction, false);
    },
    isDialogOpen: dialogs.isOpen,
  });
  function updateGameplay() {
    const state = gameplayState(guesses);
    keyboard.setGameplay(state);
    themeProgress.update(state.theme);
  }
  function input(key: string) {
    if (key === "Enter") {
      if (isValidGuess(draft)) submitGuess();
      return;
    }
    const next = key === "Escape" ? "" : editGuess(draft, key);
    if (next === draft) return;
    const starting = !draft && !!next;
    draft = next;
    keyboard.setDraft(draft, direction);
    cube?.setDraft(draft, direction, starting);
  }
  function submitGuess() {
    if (!cube || !isValidGuess(draft)) return;
    const previous = [...guesses];
    const before = new Set(completedSlots(guesses).map(slotKey));
    guesses.push({ word: draft, slots: cube.selectedSlots() });
    const saved = storage.save(guesses);
    cube.applyGuess(
      guesses,
      previous,
      completedSlots(guesses).filter((slot) => !before.has(slotKey(slot))),
    );
    const complete =
      completedSlots(guesses).length === puzzle.slots.length &&
      before.size < puzzle.slots.length;
    if (complete) cube.celebratePuzzle();
    updateGameplay();
    input("Escape");
    keyboard.setStatus(
      saved
        ? complete
          ? "Puzzle complete! Every word is solved. Progress saved."
          : "Guess applied to three slots and saved."
        : `${complete ? "Puzzle complete! Every word is solved. " : "Guess applied. "}Browser storage is unavailable; progress will not survive refresh.`,
    );
  }
  function updateSelection(slots: Slot[]) {
    const state = `${guesses.length}:${slots.map(slotKey).join("|")}`;
    if (state === keyboardState) return;
    keyboardState = state;
    keyboard.setExcluded(excludedLetters(guesses, slots));
  }
  try {
    cube = createCube(host, puzzle, evaluator, {
      onSelection: updateSelection,
      onHistory: (slot) =>
        dialogs.showHistory(
          slotHistory(guesses, slot),
          slot.cells
            .map(
              (position) =>
                puzzle.cells.find(
                  (cell) => cell.position.join(",") === position.join(","),
                )!.letter,
            )
            .join(""),
        ),
      onCell(key, face) {
        const yellow = yellowFaceCells(guesses, face, 8).get(key) ?? [];
        const axes = yellowAxes(guesses);
        return showExpandedTile(
          host.parentElement!,
          face,
          correctCells(guesses).get(key),
          yellow,
          new Map(
            yellow.map((letter) => [
              letter,
              axes.get(`${key}:${letter}`) ?? new Set<number>(),
            ]),
          ),
        );
      },
    });
    cube.setGuesses(guesses);
    updateGameplay();
  } catch {
    host.innerHTML =
      '<p class="fallback">3D rendering requires WebGL. Please try a compatible browser.</p>';
  }
  return {
    dispose() {
      lifecycle.abort();
      cube?.dispose();
      root.replaceChildren();
    },
  };
}
