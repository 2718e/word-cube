// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { createCatalog } from "../catalog";
import { puzzle } from "../puzzle";
import { mountLayout } from "./layout";
import { createDialogs } from "./dialogs";

const controllers: AbortController[] = [];
afterEach(() => {
  controllers.forEach((controller) => controller.abort());
  controllers.length = 0;
  document.body.replaceChildren();
});
function setup(catalog = createCatalog()) {
  const root = document.createElement("div");
  document.body.append(root);
  mountLayout(root, puzzle);
  const lifecycle = new AbortController();
  controllers.push(lifecycle);
  const onTestWords = vi.fn(),
    onTestPuzzle = vi.fn();
  const dialogs = createDialogs(root, {
    catalog,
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
  expect(root.querySelector("#debug-dialog #animation-speed")).not.toBeNull();
  expect(root.querySelector("#settings #animation-speed")).toBeNull();
  expect(root.querySelector("select")).toBeNull();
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
  expect(sections.length).toBe(10);
  expect(sections[9].id).toBe("attributions");
  expect(sections[9].textContent).toContain("Robyn Speer");
  expect(sections[9].textContent).toContain("Copyright (c) 2020 Wordnik");
  click("#help");
  click('[data-help-section="help-topic-1"]');
  expect(document.activeElement?.id).toBe("help-topic-1");
  click("#help-next");
  expect(document.activeElement?.id).toBe("help-topic-2");
  click("#help-previous");
  expect(document.activeElement?.id).toBe("help-topic-1");
  click('[data-help-section="attributions"]');
  expect(root.querySelector<HTMLButtonElement>("#help-next")!.disabled).toBe(
    true,
  );
  expect(
    root.querySelector(".help-sections button[data-help-section]"),
  ).toBeNull();
  expect(root.querySelector(".help-scroll .dialog-close")).toBeNull();
  expect(root.querySelectorAll("#help-dialog .dialog-close")).toHaveLength(1);
  expect(root.querySelector("#help-topic-1")!.textContent).toContain("CRANE");
  expect(root.querySelector("#help-topic-1")!.textContent).toContain("PLANT");
  const blueGuesses = root.querySelectorAll(
    "#help-topic-1 .help-guess-faces figure",
  );
  expect(
    [...blueGuesses].map(
      (figure) => figure.querySelector("figcaption")!.textContent,
    ),
  ).toEqual(["TONAL →", "LANDS ↓"]);
  expect(
    root.querySelectorAll(".help-feedback-face .help-face > *"),
  ).toHaveLength(25);
  expect(root.querySelectorAll(".help-feedback-face svg")).toHaveLength(4);
  const inspection = root.querySelector("#help-topic-5 .help-inspect")!;
  expect(inspection.querySelectorAll("figure")).toHaveLength(2);
  expect(
    inspection.querySelector(".help-history-marker .help-purple-dot"),
  ).not.toBeNull();
  expect(
    inspection.querySelector(".help-history-square .help-blue")!.textContent,
  ).toBe("▷");
  expect(
    inspection.querySelector(".help-history-marker .help-tile"),
  ).not.toBeNull();
  expect(
    inspection.querySelectorAll(".help-expansion .help-tile"),
  ).toHaveLength(2);
  expect(root.querySelector("#help-dialog")!.textContent).not.toMatch(
    /mouse|keyboard|mixed puzzles|consistent puzzles/i,
  );
  expect(root.querySelector("#puzzle-list-title")!.textContent).toBe("Regular");
});

it("paginates and keeps session debug visibility across dialog remounts", () => {
  const catalog = createCatalog(
    Array.from({ length: 15 }, (_, i) => ({
      ...puzzle,
      id: String(i),
      releaseDate: `2026-12-${String(i + 1).padStart(2, "0")}`,
    })),
    () => "2026-12-01",
  );
  const first = setup(catalog);
  first.click("#debug-mode");
  const toggle = first.root.querySelector<HTMLInputElement>("#show-future")!;
  toggle.checked = true;
  toggle.dispatchEvent(new Event("change"));
  expect(first.root.querySelectorAll("#puzzle-list button")).toHaveLength(7);
  first.click("#catalog-older");
  expect(first.root.querySelector("#catalog-page")!.textContent).toContain(
    "2 / 3",
  );
  first.click('#puzzle-list button[data-puzzle-id="7"]');
  expect(catalog.selected).toBe("7");
  first.lifecycle.abort();
  const next = setup(catalog);
  expect(next.root.querySelector<HTMLButtonElement>("#debug")!.hidden).toBe(
    false,
  );
  expect(
    next.root.querySelector<HTMLInputElement>("#show-future")!.checked,
  ).toBe(true);
  next.click("#debug-mode");
  expect(catalog.future).toBe(false);
  expect(catalog.selected).toBe("0");
  expect(next.root.querySelectorAll("#puzzle-list button")).toHaveLength(1);
});

it("keeps shared modal headings and close controls outside scrolling content", () => {
  const { root, click, dialogs } = setup();
  for (const id of ["settings", "help-dialog"]) {
    const modal = root.querySelector(`#${id}`)!;
    expect(modal.classList.contains("content-modal")).toBe(true);
    expect(modal.querySelector(":scope > .modal-header h1")).not.toBeNull();
    expect(
      modal.querySelector(":scope > .modal-header .dialog-close"),
    ).not.toBeNull();
    expect(modal.querySelector(".modal-scroll .dialog-close")).toBeNull();
  }
  expect(
    root.querySelector("#settings .modal-scroll #puzzle-list"),
  ).not.toBeNull();
  click("#menu");
  expect(dialogs.isOpen()).toBe(true);
  click("#settings .modal-header .dialog-close");
  expect(dialogs.isOpen()).toBe(false);
});

it("shows the misses and shields example while preserving the explanatory text", () => {
  const { root } = setup();
  const section = root.querySelector("#help-topic-6")!;
  expect(section.querySelector("h2")!.textContent).toBe(
    "7. Misses and Shields",
  );
  expect(section.querySelector(".help-illustration")!.textContent).toContain(
    "Miss: 3",
  );
  expect(
    section.querySelector(".help-illustration .shields svg"),
  ).not.toBeNull();
  expect(
    section.querySelector(".help-illustration .shields")!.textContent,
  ).toContain(": 2");
  expect(section.querySelector("p")!.textContent).toBe(
    "A guess that completes no new words spends one shield, or adds one miss if you have no shields. Completing a themed word earns one shield, up to four theme shields per puzzle. Completing multiple words in one guess earns one extra shield per word after the first, stacking with theme rewards. Crossing letters count too. Complete the puzzle with the fewest misses.",
  );
});
