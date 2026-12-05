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
