import type { Direction } from "../guesses";
import { isValidWord } from "../words";
export const keyboardMarkup = `<div class="keyboard" aria-label="On-screen keyboard"><div class="keyboard-toolbar"><button id="direction" aria-label="Guess direction: horizontal. Switch to vertical">↔</button><span id="misses" role="status">Miss: <span id="miss-count">0</span> <span class="shields"><svg aria-hidden="true" width="16" height="18" viewBox="0 0 16 18"><path fill="currentColor" d="M8 0 16 3v5c0 5-8 10-8 10S0 13 0 8V3Z"/></svg>: <span id="shield-count">0</span></span></span></div>${["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((row, i) => `<div class="key-row">${i === 2 ? '<button class="wide" id="submit" data-key="Enter" disabled aria-label="Submit guess">Enter</button>' : ""}${[...row].map((k) => `<button data-key="${k}">${k}</button>`).join("")}${i === 2 ? '<button class="wide" data-key="Backspace" aria-label="Delete letter">⌫</button>' : ""}</div>`).join("")}</div><span id="draft-status" class="sr-only" role="status"></span>`;
export function createKeyboard(
  root: HTMLElement,
  options: {
    isValidGuess?: (word: string) => boolean;
    onInput: (key: string) => void;
    onDirection: () => void;
    isDialogOpen: () => boolean;
    signal: AbortSignal;
  },
) {
  const validGuess = options.isValidGuess ?? isValidWord;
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
      submit.disabled = !validGuess(draft);
      status.textContent = draft
        ? `Current word: ${draft}. Direction: ${direction}.${draft.length === 5 && !validGuess(draft) ? " Not in the wordlist." : ""}`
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
    setGameplay({ misses, shields }: { misses: number; shields: number }) {
      root.querySelector("#miss-count")!.textContent = String(misses);
      root.querySelector("#shield-count")!.textContent = String(shields);
      root
        .querySelector("#misses")!
        .setAttribute("aria-label", `Misses: ${misses}. Shields: ${shields}.`);
    },
  };
}
