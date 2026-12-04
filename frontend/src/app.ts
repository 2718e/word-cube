import { editGuess, type Puzzle } from "./puzzle";
import {
  createGuessRules,
  slotKey,
  type Guess,
  type Direction,
  type Slot,
} from "./guesses";
import { isValidWord } from "./words";
import { createCube, type Cube } from "./cube/cube";
import { mountLayout } from "./ui/layout";
import { createKeyboard } from "./ui/keyboard";
import { createDialogs } from "./ui/dialogs";
import { showExpandedTile } from "./ui/expanded-tile";
export function startApp(root: HTMLElement, puzzle: Puzzle) {
  const rules = createGuessRules(puzzle);
  const {
    parseGuesses,
    storageKey,
    completedSlots,
    excludedLetters,
    missCount,
    correctCells,
    yellowFaceCells,
    yellowAxes,
    slotHistory,
  } = rules;
  const lifecycle = new AbortController();
  const host = mountLayout(root, puzzle);
  let guesses: Guess[] = [];
  try {
    guesses = parseGuesses(localStorage.getItem(storageKey));
  } catch {
    /* Storage may be unavailable. */
  }
  let draft = "";
  let direction: Direction = "horizontal";
  let cube: Cube | undefined;
  let keyboardState = "";
  const dialogs = createDialogs(root, {
    signal: lifecycle.signal,
    onAnimationDuration: (seconds) => cube?.setAnimationDuration(seconds),
    onResetView: () => cube?.resetView(),
    onResetPuzzle() {
      if (!cube) return;
      cube.reset();
      guesses = [];
      try {
        localStorage.removeItem(storageKey);
      } catch {
        /* Storage may be unavailable. */
      }
      input("Escape");
      cube.setGuesses(guesses);
      keyboard.setMisses(missCount(guesses));
    },
  });
  const keyboard = createKeyboard(root, {
    signal: lifecycle.signal,
    onInput: input,
    onDirection() {
      if (!cube) return;
      direction = direction === "horizontal" ? "vertical" : "horizontal";
      keyboard.setDirection(direction, draft);
      cube.setDraft(draft, direction, false);
    },
    onMixedFeedback: (enabled) => cube?.setMixedFeedback(enabled),
    isDialogOpen: dialogs.isOpen,
  });
  function input(key: string) {
    if (key === "Enter") {
      if (isValidWord(draft)) submitGuess();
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
    if (!cube || !isValidWord(draft)) return;
    const previous = [...guesses];
    const before = new Set(completedSlots(guesses).map(slotKey));
    guesses.push({ word: draft, slots: cube.selectedSlots() });
    let saved = true;
    try {
      localStorage.setItem(storageKey, JSON.stringify(guesses));
    } catch {
      saved = false;
    }
    cube.applyGuess(
      guesses,
      previous,
      completedSlots(guesses).filter((slot) => !before.has(slotKey(slot))),
    );
    keyboard.setMisses(missCount(guesses));
    input("Escape");
    keyboard.setStatus(
      saved
        ? "Guess applied to three slots and saved."
        : "Guess applied. Browser storage is unavailable; progress will not survive refresh.",
    );
  }
  function updateSelection(slots: Slot[]) {
    const state = `${guesses.length}:${slots.map(slotKey).join("|")}`;
    if (state === keyboardState) return;
    keyboardState = state;
    keyboard.setExcluded(excludedLetters(guesses, slots));
  }
  try {
    cube = createCube(host, puzzle, rules, {
      onSelection: updateSelection,
      onHistory: (slot) => dialogs.showHistory(slotHistory(guesses, slot)),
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
    keyboard.setMisses(missCount(guesses));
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
