// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { puzzle } from "../puzzle";
import { mountLayout } from "./layout";
import { createDialogs } from "./dialogs";

const controllers: AbortController[] = [];
afterEach(() => {
  controllers.forEach((controller) => controller.abort());
  controllers.length = 0;
  document.body.replaceChildren();
});
function setup() {
  const root = document.createElement("div");
  document.body.append(root);
  mountLayout(root, puzzle);
  const lifecycle = new AbortController();
  controllers.push(lifecycle);
  const onTestWords = vi.fn(),
    onTestPuzzle = vi.fn();
  const dialogs = createDialogs(root, {
    signal: lifecycle.signal,
    onSelectPuzzle: vi.fn(),
    onAnimationDuration: vi.fn(),
    onResetView: vi.fn(),
    onResetPuzzle: vi.fn(),
    onTestWords,
    onTestPuzzle,
  });
  const click = (selector: string) =>
    root.querySelector<HTMLButtonElement>(selector)!.click();
  return { root, lifecycle, dialogs, click, onTestWords, onTestPuzzle };
}
it("enables the debug entry, controls cheats, closes before animation tests, and cleans up", () => {
  const { root, lifecycle, dialogs, click, onTestWords, onTestPuzzle } =
    setup();
  expect(root.querySelector<HTMLButtonElement>("#debug")!.hidden).toBe(true);
  expect(root.querySelector("#clear")).toBeNull();
  expect(root.querySelector("#mixed-feedback")).toBeNull();
  click("#debug-mode");
  expect(root.querySelector<HTMLButtonElement>("#debug")!.hidden).toBe(false);
  click("#debug");
  expect(dialogs.isOpen()).toBe(true);
  click("#cheat");
  click("#test-words");
  expect(dialogs.isOpen()).toBe(false);
  expect(onTestWords).toHaveBeenCalledOnce();
  dialogs.showHistory([], "CRANE");
  expect(root.querySelector("#history h1")!.textContent).toBe(
    "The word is: CRANE",
  );
  click("#history .dialog-close");
  click("#debug");
  click("#test-puzzle");
  expect(onTestPuzzle).toHaveBeenCalledOnce();
  expect(dialogs.isOpen()).toBe(false);
  click("#debug-mode");
  dialogs.showHistory([], "CRANE");
  expect(root.querySelector("#history h1")!.textContent).toBe("Guess history");
  lifecycle.abort();
  expect(dialogs.isOpen()).toBe(false);
  click("#help");
  expect(dialogs.isOpen()).toBe(false);
});
it("places reusable attribution last and navigates help with keyboard focus", () => {
  const { root, click } = setup();
  const sections = root.querySelectorAll(".help-sections > section");
  expect(sections.length).toBe(9);
  expect(sections[8].id).toBe("attributions");
  expect(sections[8].textContent).toContain("Robyn Speer");
  expect(sections[8].textContent).toContain("Copyright (c) 2020 Wordnik");
  click("#help");
  click('[data-help-section="help-topic-1"]');
  expect(document.activeElement?.id).toBe("help-topic-1");
});
