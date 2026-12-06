import { expect, it } from "vitest";
import { createCatalog, localDate, puzzleLabel } from "./catalog";
import { puzzle, type Puzzle } from "./puzzle";
const entries: Puzzle[] = Array.from({ length: 16 }, (_, i) => ({
  ...puzzle,
  id: String(i),
  releaseDate: `2026-12-${String(i + 1).padStart(2, "0")}`,
}));
it("uses the local calendar even when UTC is a different date", () => {
  const date = new Date(2026, 11, 6, 0, 1);
  expect(localDate(date)).toBe("2026-12-06");
  expect(localDate(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05");
});
it("filters inclusively, sorts newest first, clamps pages and rejects hidden IDs", () => {
  const catalog = createCatalog(entries, () => "2026-12-08");
  expect(catalog.visible().map((p) => p.id)).toEqual([
    "7",
    "6",
    "5",
    "4",
    "3",
    "2",
    "1",
    "0",
  ]);
  expect(catalog.items()).toHaveLength(7);
  catalog.turnPage(1);
  expect(catalog.items().map((p) => p.id)).toEqual(["0"]);
  catalog.turnPage(99);
  expect(catalog.page).toBe(1);
  expect(catalog.select("15")).toBe(false);
  expect(catalog.selected).toBe("7");
});
it("keeps future selection in the session and falls back when toggled off or debug disabled", () => {
  const catalog = createCatalog(entries, () => "2026-12-01");
  catalog.setFuture(true);
  expect(catalog.future).toBe(false);
  catalog.setDebug(true);
  catalog.setFuture(true);
  expect(catalog.pages).toBe(3);
  expect(catalog.select("15")).toBe(true);
  expect(catalog.selected).toBe("15");
  catalog.setFuture(false);
  expect(catalog.selected).toBe("0");
  catalog.setFuture(true);
  catalog.select("14");
  catalog.setDebug(false);
  expect(catalog.future).toBe(false);
  expect(catalog.selected).toBe("0");
  expect(catalog.page).toBe(0);
  expect(createCatalog(entries).debug).toBe(false);
});
it("handles no released puzzles and uses theme title fallback", () => {
  const catalog = createCatalog(entries, () => "2026-11-30");
  expect(catalog.selected).toBeUndefined();
  expect(catalog.items()).toEqual([]);
  expect(catalog.page).toBe(0);
  expect(catalog.select("0")).toBe(false);
  expect(
    puzzleLabel({
      ...puzzle,
      name: undefined,
      theme: { title: "Holiday" } as Puzzle["theme"],
    }),
  ).toContain("Holiday");
});

it("publishes the holiday metadata and paginates the actual catalog", async () => {
  const { puzzles } = await import("./puzzle");
  const catalog = createCatalog(puzzles, () => "2026-12-06");
  expect(puzzles).toHaveLength(8);
  expect(catalog.visible()).toHaveLength(7);
  expect(catalog.visible().some((p) => p.id === "halloween-2026")).toBe(true);
  expect(catalog.visible().some((p) => p.id === "christmas-2026")).toBe(false);
  for (const [id, title, date, words, pattern, colors, shape] of [
    [
      "christmas-2026",
      "Christmas",
      "2026-12-25",
      ["MERRY", "JOLLY", "SANTA", "GIFTS", "JESUS"],
      "stripes",
      ["#ff0000", "#008000"],
      "star",
    ],
    [
      "halloween-2026",
      "Halloween",
      "2026-10-31",
      ["GHOST", "GHOUL", "TRICK", "TREAT"],
      "solid",
      ["#ff8000"],
      "skull",
    ],
  ] as const) {
    const entry = puzzles.find((p) => p.id === id)!;
    expect(entry.name).toBeUndefined();
    expect(entry.collection).toBe("regular");
    expect(entry.releaseDate).toBe(date);
    expect(entry.theme).toEqual({
      title,
      words,
      titleStyle: { pattern, colors },
      celebrationShape: shape,
    });
    expect(puzzleLabel(entry)).toContain(title);
  }
  catalog.setDebug(true);
  catalog.setFuture(true);
  expect(catalog.pages).toBe(2);
  expect(catalog.items()[0].id).toBe("christmas-2026");
  catalog.turnPage(1);
  expect(catalog.items().map((p) => p.id)).toEqual(["halloween-2026"]);
});

it("labels puzzles with only their date and theme or name", () => {
  expect(
    puzzleLabel({ ...puzzle, releaseDate: "2026-12-06", name: "Stable 1" }),
  ).toBe("2026-12-06 · Stable 1");
  expect(
    puzzleLabel({
      ...puzzle,
      releaseDate: "2026-10-31",
      name: "Other",
      theme: { title: "Halloween" } as Puzzle["theme"],
    }),
  ).toBe("2026-10-31 · Halloween");
});
