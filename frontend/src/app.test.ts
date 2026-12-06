// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import type { Slot } from "./guesses";
import { puzzle } from "./puzzle";
import { startApp } from "./app";

const state = vi.hoisted(() => ({
  selected: [] as Slot[],
  celebrate: vi.fn(),
}));
vi.mock("./cube/cube", () => ({
  createCube: () => ({
    reset: vi.fn(),
    setGuesses: vi.fn(),
    setDraft: vi.fn(),
    applyGuess: vi.fn(),
    dispose: vi.fn(),
    selectedSlots: () => state.selected,
    celebratePuzzle: state.celebrate,
  }),
}));
afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  vi.clearAllMocks();
});
it("celebrates the transition to complete only, and does not replay on reload", () => {
  const root = document.createElement("div");
  document.body.append(root);
  let app = startApp(root, puzzle);
  for (const slot of puzzle.slots) {
    state.selected = [slot as Slot];
    const word = slot.cells
      .map(
        (position) =>
          puzzle.cells.find(
            (cell) => cell.position.join(",") === position.join(","),
          )!.letter,
      )
      .join("");
    for (const letter of word)
      window.dispatchEvent(new KeyboardEvent("keydown", { key: letter }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
  }
  expect(state.celebrate).toHaveBeenCalledOnce();
  app.dispose();
  app = startApp(root, puzzle);
  expect(state.celebrate).toHaveBeenCalledOnce();
  app.dispose();
});

it("submits out-of-dictionary themed answers and restores, resets and isolates shields", () => {
  const custom = structuredClone(puzzle);
  custom.id = "shield-test";
  custom.cells.forEach((cell) => {
    cell.letter = "Z";
  });
  custom.theme = {
    title: "Z",
    words: ["ZZZZZ"],
    titleStyle: { pattern: "solid", colors: ["#123456"] },
    celebrationShape: "star",
  };
  const root = document.createElement("div");
  document.body.append(root);
  state.selected = [custom.slots[0] as Slot];
  let app = startApp(root, custom);
  for (const key of "ZZZZZ")
    window.dispatchEvent(new KeyboardEvent("keydown", { key }));
  expect(root.querySelector<HTMLButtonElement>("#submit")!.disabled).toBe(
    false,
  );
  root.querySelector<HTMLButtonElement>("#submit")!.click();
  expect(
    root.querySelector("header .theme-progress")!.getAttribute("aria-valuenow"),
  ).toBe("1");
  expect(root.querySelector("#shield-count")!.textContent).toBe("1");
  app.dispose();
  app = startApp(root, custom);
  expect(
    root.querySelector("header .theme-progress")!.getAttribute("aria-valuenow"),
  ).toBe("1");
  expect(root.querySelector("#shield-count")!.textContent).toBe("1");
  root.querySelector<HTMLButtonElement>("#reset-puzzle")!.click();
  expect(
    root.querySelector("header .theme-progress")!.getAttribute("aria-valuenow"),
  ).toBe("0");
  expect(root.querySelector("#shield-count")!.textContent).toBe("0");
  app.dispose();
  app = startApp(root, custom);
  expect(
    root.querySelector("header .theme-progress")!.getAttribute("aria-valuenow"),
  ).toBe("0");
  expect(root.querySelector("#shield-count")!.textContent).toBe("0");
  app.dispose();
  app = startApp(root, { ...puzzle, theme: undefined });
  expect(root.querySelector(".theme-progress")).toBeNull();
  expect(root.querySelector("#miss-count")!.textContent).toBe("0");
  expect(root.querySelector("#shield-count")!.textContent).toBe("0");
  app.dispose();
});
