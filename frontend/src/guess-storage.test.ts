import { expect, it, vi } from "vitest";
import { puzzle } from "./puzzle";
import { faceSlots } from "./guesses";
import {
  createGuessStorage,
  decodeGuesses,
  type GuessStorageBackend,
} from "./guess-storage";
const parseGuesses = (raw: string | null) => decodeGuesses(raw, puzzle);

it("discards damaged storage without losing valid attempts", () => {
  expect(parseGuesses("broken")).toEqual([]);
  expect(parseGuesses(null)).toEqual([]);
  expect(parseGuesses('{"slots":[]}')).toEqual([]);
  const good = { word: "DAWNS", slots: faceSlots("Front") };
  expect(
    parseGuesses(
      JSON.stringify([
        null,
        {},
        good,
        { ...good, slots: [{ id: "bad", cells: [[9, 9, 9]] }] },
      ]),
    ),
  ).toEqual([good]);
});

it("preserves the existing permissive storage policy while rejecting malformed shapes", () => {
  // IDs and ordered coordinates remain authoritative; this refactor does not
  // require a known slot ID, unique cells, or dictionary membership.
  const good = {
    word: "ZZZZZ",
    slots: [
      { id: "custom", cells: Array.from({ length: 5 }, () => [0, 0, 0]) },
    ],
  };
  const invalid = [
    { ...good, word: "dawns" },
    { ...good, slots: [] },
    { ...good, slots: [null] },
    { ...good, slots: [{ id: 1, cells: good.slots[0].cells }] },
    ...[[0, 0], [0.5, 0, 0], ["0", 0, 0], [5, 0, 0], [1, 1, 1], null].map(
      (position) => ({
        ...good,
        slots: [{ id: "bad", cells: Array(5).fill(position) }],
      }),
    ),
  ];
  expect(parseGuesses(JSON.stringify([...invalid, good]))).toEqual([good]);
});

function memoryStorage() {
  const data = new Map<string, string>();
  const backend: GuessStorageBackend = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
  return { data, backend };
}

it("round trips typed guesses under the existing key and clears only the current puzzle", () => {
  const { data, backend } = memoryStorage();
  const storage = createGuessStorage(puzzle, () => backend);
  const other = createGuessStorage(
    { ...puzzle, id: `${puzzle.id}-other` },
    () => backend,
  );
  const guesses = [{ word: "DAWNS", slots: faceSlots("Front") }];
  expect(storage.load()).toEqual([]);
  expect(storage.save(guesses)).toBe(true);
  expect(data.get(`wordcube:guesses:v1:${puzzle.id}`)).toBe(
    JSON.stringify(guesses),
  );
  expect(storage.load()).toEqual(guesses);
  expect(other.load()).toEqual([]);
  other.save(guesses);
  expect(storage.clear()).toBe(true);
  expect(storage.load()).toEqual([]);
  expect(other.load()).toEqual(guesses);
});

it("uses the selected puzzle's cells when decoding saved coordinates", () => {
  const guesses = [{ word: "DAWNS", slots: faceSlots("Front") }];
  const { backend } = memoryStorage();
  const storage = createGuessStorage({ ...puzzle, cells: [] }, () => backend);
  storage.save(guesses);
  expect(storage.load()).toEqual([]);
});

it("handles storage access being denied, including the localStorage getter itself", () => {
  const denied = () => {
    throw new Error("Storage denied");
  };
  const guesses = [{ word: "DAWNS", slots: faceSlots("Front") }];
  for (const getStorage of [
    denied,
    () => ({ getItem: denied, setItem: denied, removeItem: denied }),
  ]) {
    const storage = createGuessStorage(puzzle, getStorage);
    expect(storage.load()).toEqual([]);
    expect(storage.save(guesses)).toBe(false);
    expect(storage.clear()).toBe(false);
  }
});

it("validates legacy data read by load without rewriting it", () => {
  const { data, backend } = memoryStorage();
  const good = { word: "DAWNS", slots: faceSlots("Front") };
  backend.setItem(
    `wordcube:guesses:v1:${puzzle.id}`,
    JSON.stringify([null, good]),
  );
  const write = vi.spyOn(backend, "setItem");
  expect(createGuessStorage(puzzle, () => backend).load()).toEqual([good]);
  expect(write).not.toHaveBeenCalled();
  expect(data.size).toBe(1);
});
