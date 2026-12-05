import { helpMarkup } from "./help";
import type { slotHistory } from "../guesses";
import { puzzles, type Puzzle } from "../puzzle";
export function dialogMarkup(puzzle: Puzzle) {
  return `<dialog id="help-dialog" aria-labelledby="help-title">${helpMarkup()}</dialog><dialog id="settings" aria-labelledby="settings-title"><button class="dialog-close" aria-label="Close menu">×</button><h1 id="settings-title">Word cube</h1><p>${puzzle.name}</p><label for="puzzle-select">Puzzle</label><select id="puzzle-select">${[
    ["consistent", "Steady"],
    ["mixed", "Twists"],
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
    )}</select><p>Steady: left to right, top to bottom, front to back. Twists: each word can run either way along its axis. Follow the blue triangles.</p><label class="animation-setting" for="animation-speed">Animation duration <output id="animation-duration">0.6 s</output><input id="animation-speed" type="range" min="0.2" max="1.2" step="0.1" value="0.6"></label><button id="debug-mode" aria-pressed="false">Enable debug mode</button><button id="reset">Reset view</button><button id="reset-puzzle">Reset puzzle</button></dialog><dialog id="debug-dialog" aria-labelledby="debug-title"><button class="dialog-close" aria-label="Close debug menu">×</button><h1 id="debug-title">Debug</h1><button id="cheat" aria-pressed="false">Cheat: off</button><h2>Animation tests</h2><button id="test-words">Single words</button><button id="test-puzzle">Complete puzzle</button></dialog><dialog id="history" aria-labelledby="history-title"><button class="dialog-close" aria-label="Close history">×</button><h1 id="history-title">Guess history</h1><div id="history-rows"></div></dialog>`;
}
export function createDialogs(
  root: HTMLElement,
  actions: {
    onSelectPuzzle: (id: string) => void;
    onAnimationDuration: (seconds: number) => void;
    onResetView: () => void;
    onResetPuzzle: () => void;
    onTestWords: () => void;
    onTestPuzzle: () => void;
    signal: AbortSignal;
  },
) {
  const settings = root.querySelector<HTMLDialogElement>("#settings")!;
  const history = root.querySelector<HTMLDialogElement>("#history")!;
  const help = root.querySelector<HTMLDialogElement>("#help-dialog")!;
  const debug = root.querySelector<HTMLDialogElement>("#debug-dialog")!;
  const debugButton = root.querySelector<HTMLButtonElement>("#debug")!;
  let cheat = false;
  const listen = (selector: string, action: () => void) =>
    root
      .querySelector(selector)!
      .addEventListener("click", action, { signal: actions.signal });
  listen("#debug", () => debug.showModal());
  listen("#debug-mode", () => {
    debugButton.hidden = !debugButton.hidden;
    const enabled = !debugButton.hidden;
    const toggle = root.querySelector("#debug-mode")!;
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.textContent = enabled ? "Disable debug mode" : "Enable debug mode";
    if (!enabled) {
      cheat = false;
      updateCheat();
    }
  });
  function updateCheat() {
    const button = root.querySelector("#cheat")!;
    button.setAttribute("aria-pressed", String(cheat));
    button.textContent = `Cheat: ${cheat ? "on" : "off"}`;
  }
  listen("#cheat", () => {
    cheat = !cheat;
    updateCheat();
  });
  listen("#test-words", () => {
    debug.close();
    actions.onTestWords();
  });
  listen("#test-puzzle", () => {
    debug.close();
    actions.onTestPuzzle();
  });
  const helpScroll = help.querySelector<HTMLElement>(".help-scroll")!;
  const sections = [
    ...help.querySelectorAll<HTMLElement>(".help-sections > section"),
  ];
  const previousHelp = help.querySelector<HTMLButtonElement>("#help-previous")!;
  const nextHelp = help.querySelector<HTMLButtonElement>("#help-next")!;
  let helpIndex = -1;
  function updateHelpNavigation() {
    previousHelp.disabled = helpIndex <= 0;
    nextHelp.disabled = helpIndex === sections.length - 1;
    help.querySelector("#help-position")!.textContent =
      helpIndex < 0
        ? "Contents"
        : `${helpIndex + 1} / ${sections.length} · ${sections[helpIndex].querySelector("h2")!.textContent!.replace(/^\d+\. /, "")}`;
  }
  function goToHelpSection(index: number) {
    helpIndex = Math.max(0, Math.min(sections.length - 1, index));
    const section = sections[helpIndex];
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: "start" });
    updateHelpNavigation();
  }
  listen("#help-previous", () => goToHelpSection(helpIndex - 1));
  listen("#help-next", () => goToHelpSection(helpIndex + 1));
  helpScroll.addEventListener(
    "scroll",
    () => {
      const top = helpScroll.getBoundingClientRect().top + 48;
      helpIndex = sections.reduce(
        (current, section, index) =>
          section.getBoundingClientRect().top <= top ? index : current,
        -1,
      );
      updateHelpNavigation();
    },
    { signal: actions.signal },
  );
  root
    .querySelectorAll<HTMLButtonElement>("[data-help-section]")
    .forEach((button) =>
      button.addEventListener(
        "click",
        () => {
          goToHelpSection(
            sections.findIndex(
              (section) => section.id === button.dataset.helpSection,
            ),
          );
        },
        { signal: actions.signal },
      ),
    );
  actions.signal.addEventListener(
    "abort",
    () => root.querySelectorAll("dialog").forEach((dialog) => dialog.close()),
    { once: true },
  );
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
  return {
    isOpen: () => settings.open || history.open || help.open || debug.open,
    showHistory(rows: ReturnType<typeof slotHistory>, answer: string) {
      root.querySelector("#history-rows")!.previousElementSibling!.textContent =
        cheat ? `The word is: ${answer}` : "Guess history";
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
