import type { slotHistory } from "../guesses";
import { puzzles, type Puzzle } from "../puzzle";
export function dialogMarkup(puzzle: Puzzle) {
  return `<dialog id="help-dialog"><button class="dialog-close" aria-label="Close help">×</button><h1>How to play</h1><p>Drag to rotate the cube. Twist with two fingers to rotate it in the screen plane. Blue triangles mark the start and reading direction of each word, as defined by the puzzle.</p><p>Type to anchor a guess to the nearest face. The glowing triangles show which three rows or columns receive your guess. Switch rows and columns with the direction button. Words can read in either direction on each lane.</p><p>Green letters are correct. Yellow letters belong elsewhere in that word. Each guess costs one miss unless it completes a new word. Hazy purple dots appear behind triangles for words with past guesses. Tap a dot to see its guess history. Tap a block face to enlarge its feedback and see up to eight yellow letters. Any subsequent interaction dismisses it.</p><p>Submitted guesses are saved in this browser.</p></dialog><dialog id="settings"><button class="dialog-close" aria-label="Close menu">×</button><h1>Word cube</h1><p>${puzzle.name}</p><label for="puzzle-select">Puzzle</label><select id="puzzle-select">${[
    ["consistent", "Consistent directions"],
    ["mixed", "Mixed directions"],
  ]
    .map(
      ([category, label]) =>
        `<optgroup label="${label}">${puzzles
          .filter((entry) => entry.category === category)
          .map(
            (entry) =>
              `<option value="${entry.id}" ${entry.id === puzzle.id ? "selected" : ""}>${entry.name}</option>`,
          )
          .join("")}</optgroup>`,
    )
    .join(
      "",
    )}</select><p>Consistent: left to right, top to bottom, front to back. Mixed: each word can run either way along its axis. Follow the blue triangles.</p><label class="animation-setting" for="animation-speed">Animation duration <output id="animation-duration">0.6 s</output><input id="animation-speed" type="range" min="0.2" max="1.2" step="0.1" value="0.6"></label><button id="reset">Reset view</button><button id="reset-puzzle">Reset puzzle</button><p id="offline-status">Offline support available after installation.</p></dialog><dialog id="history"><button class="dialog-close" aria-label="Close history">×</button><h1>Guess history</h1><div id="history-rows"></div></dialog>`;
}
export function createDialogs(
  root: HTMLElement,
  actions: {
    onSelectPuzzle: (id: string) => void;
    onAnimationDuration: (seconds: number) => void;
    onResetView: () => void;
    onResetPuzzle: () => void;
    signal: AbortSignal;
  },
) {
  const settings = root.querySelector<HTMLDialogElement>("#settings")!;
  const history = root.querySelector<HTMLDialogElement>("#history")!;
  const help = root.querySelector<HTMLDialogElement>("#help-dialog")!;
  root
    .querySelector("#menu")!
    .addEventListener("click", () => settings.showModal(), {
      signal: actions.signal,
    });
  root
    .querySelector("#help")!
    .addEventListener("click", () => help.showModal(), {
      signal: actions.signal,
    });
  root
    .querySelectorAll<HTMLButtonElement>(".dialog-close")
    .forEach((button) =>
      button.addEventListener(
        "click",
        () => button.closest("dialog")!.close(),
        { signal: actions.signal },
      ),
    );
  root.querySelector<HTMLSelectElement>("#puzzle-select")!.addEventListener(
    "change",
    (event) => {
      const id = (event.target as HTMLSelectElement).value;
      settings.close();
      actions.onSelectPuzzle(id);
    },
    { signal: actions.signal },
  );
  const slider = root.querySelector<HTMLInputElement>("#animation-speed")!;
  slider.addEventListener(
    "input",
    () => {
      const seconds = Number(slider.value);
      root.querySelector("#animation-duration")!.textContent =
        `${seconds.toFixed(1)} s`;
      actions.onAnimationDuration(seconds);
    },
    { signal: actions.signal },
  );
  root.querySelector("#reset")!.addEventListener(
    "click",
    () => {
      actions.onResetView();
      settings.close();
    },
    { signal: actions.signal },
  );
  root.querySelector("#reset-puzzle")!.addEventListener(
    "click",
    () => {
      actions.onResetPuzzle();
      settings.close();
    },
    { signal: actions.signal },
  );
  if ("serviceWorker" in navigator)
    void navigator.serviceWorker.ready.then(() => {
      if (actions.signal.aborted) return;
      root.querySelector("#offline-status")!.textContent = "Available offline";
    });
  return {
    isOpen: () => settings.open || history.open || help.open,
    showHistory(rows: ReturnType<typeof slotHistory>) {
      root.querySelector("#history-rows")!.innerHTML = rows.length
        ? rows
            .map(
              (entry) =>
                `<div class="history-row">${[...entry.word].map((letter, i) => `<span class="history-cell ${entry.feedback[i]}">${letter}</span>`).join("")}</div>`,
            )
            .join("")
        : "<p>No guesses yet.</p>";
      history.showModal();
    },
  };
}
