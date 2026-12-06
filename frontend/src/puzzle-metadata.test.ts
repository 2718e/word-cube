import { expect, it } from "vitest";
import { parsePuzzleMetadata } from "./puzzle-metadata";

const theme = {
  title: "Halloween",
  words: ["GHOST", "GHOUL", "TRICK", "TREAT"],
  titleStyle: { pattern: "solid", colors: ["#ff8000"] },
  celebrationShape: "skull",
};
const answers = new Set(theme.words);
it("accepts legacy metadata and holiday presentation", () => {
  expect(parsePuzzleMetadata({}, new Set()).collection).toBe("regular");
  expect(
    parsePuzzleMetadata({ theme, releaseDate: "2026-10-31" }, answers).theme,
  ).toEqual(theme);
});
it("rejects invalid dates, missing answers, duplicate words and invalid style", () => {
  for (const raw of [
    { releaseDate: "2026-02-30" },
    { collection: "other" },
    { name: "" },
    { theme: { ...theme, words: ["OTHER"] } },
    { theme: { ...theme, words: ["GHOST", "GHOST"] } },
    { theme: { ...theme, celebrationShape: "circle" } },
    {
      theme: { ...theme, titleStyle: { pattern: "solid", colors: ["orange"] } },
    },
  ])
    expect(() => parsePuzzleMetadata(raw, answers)).toThrow();
});
