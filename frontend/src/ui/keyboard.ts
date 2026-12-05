import type { Direction } from "../guesses";
import { isValidWord } from "../words";
export const keyboardMarkup = `<div class="keyboard" aria-label="On-screen keyboard"><div class="keyboard-toolbar"><button id="direction" aria-label="Guess direction: horizontal. Switch to vertical">↔</button><span id="misses" role="status">Misses: 0</span></div>${["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((row, i) => `<div class="key-row">${i === 2 ? '<button class="wide" id="submit" data-key="Enter" disabled aria-label="Submit guess">Enter</button>' : ""}${[...row].map((k) => `<button data-key="${k}">${k}</button>`).join("")}${i === 2 ? '<button class="wide" data-key="Backspace" aria-label="Delete letter">⌫</button>' : ""}</div>`).join("")}</div><span id="draft-status" class="sr-only" role="status"></span>`;
export function createKeyboard(
  root: HTMLElement,
  options: {
    onInput: (key: string) => void;
    onDirection: () => void;
    isDialogOpen: () => boolean;
    signal: AbortSignal;
  },
) {
  const submit = root.querySelector<HTMLButtonElement>("#submit")!;
  const directionButton = root.querySelector<HTMLButtonElement>("#direction")!;
  const status = root.querySelector<HTMLElement>("#draft-status")!;
  const keys = root.querySelectorAll<HTMLButtonElement>("[data-key]");
  keys.forEach((button) =>
    button.addEventListener(
      "click",
      () => options.onInput(button.dataset.key!),
      { signal: options.signal },
    ),
  );
  directionButton.addEventListener("click", options.onDirection, {
    signal: options.signal,
  });
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        options.isDialogOpen() ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target instanceof HTMLButtonElement &&
          (e.key === "Enter" || e.key === " "))
      )
        return;
      if (
        e.key === "Enter" ||
        e.key === "Backspace" ||
        e.key === "Escape" ||
        /^[a-z]$/i.test(e.key)
      ) {
        e.preventDefault();
        options.onInput(e.key);
      }
    },
    { signal: options.signal },
  );
  return {
    setStatus(message: string) {
      status.textContent = message;
    },
    setDraft(draft: string, direction: Direction) {
      submit.disabled = !isValidWord(draft);
      status.textContent = draft
        ? `Current word: ${draft}. Direction: ${direction}.${draft.length === 5 && !isValidWord(draft) ? " Not in the wordlist." : ""}`
        : "Word cleared.";
    },
    setDirection(direction: Direction, draft: string) {
      directionButton.textContent = direction === "horizontal" ? "↔" : "↕";
      directionButton.setAttribute(
        "aria-label",
        `Guess direction: ${direction}. Switch to ${direction === "horizontal" ? "vertical" : "horizontal"}`,
      );
      status.textContent = `Direction: ${direction}${draft ? `. Current word: ${draft}` : ""}.`;
    },
    setExcluded(excluded: Set<string>) {
      keys.forEach((button) =>
        button.classList.toggle("excluded", excluded.has(button.dataset.key!)),
      );
    },
    setMisses(misses: number) {
      root.querySelector("#misses")!.textContent = `Misses: ${misses}`;
    },
  };
}
