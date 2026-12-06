import { clueDots, letterLayout, letterStyles } from "../letter-art";
import { createPuzzleEvaluator, cellKey, type Guess } from "../guesses";
import { crossingGuesses, crossingPuzzle } from "../fixtures/crossing-example";

type Dots = { horizontal?: boolean; vertical?: boolean };
let illustrationId = 0;
export function tileIllustration(
  green: string | undefined,
  yellow: string[] = [],
  directions: Record<string, Dots> = {},
  blue?: string,
) {
  const id = `help-glow-${illustrationId++}`;
  const glyphs = blue
    ? [{ letter: blue, x: 128, y: 128, size: 192, green: false }]
    : letterLayout(green, yellow);
  const border = letterStyles[blue ? "blue" : green ? "green" : "yellow"].glow;
  return `<svg class="help-tile" viewBox="0 0 288 288" aria-hidden="true"><defs><filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect x="16" y="16" width="256" height="256" fill="#000" stroke="${border}" stroke-width="3" filter="url(#${id})"/><g transform="translate(16 16)">${glyphs
    .map((glyph) => {
      const style =
        letterStyles[blue ? "blue" : glyph.green ? "green" : "yellow"];
      const dots = directions[glyph.letter] ?? {};
      return `<g fill="${style.ink}" filter="url(#${id})"><text x="${glyph.x}" y="${glyph.y}" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" font-size="${glyph.size}" font-weight="${glyph.green || glyph.size > 100 ? "bold" : "normal"}">${glyph.letter}</text>${
        !glyph.green && !blue
          ? [
              [glyph.size * clueDots.horizontal, 0, dots.horizontal],
              [0, glyph.size * clueDots.vertical, dots.vertical],
            ]
              .map(([dx, dy, enabled]) =>
                enabled
                  ? `<circle cx="${glyph.x + Number(dx)}" cy="${glyph.y + Number(dy)}" r="${Math.max(3, glyph.size * clueDots.radius)}" fill="${style.glow}"/>`
                  : "",
              )
              .join("")
          : ""
      }</g>`;
    })
    .join("")}</g></svg>`;
}
export function wordIllustration(word: string, blue = false) {
  return `<div class="help-word">${[...word].map((letter) => tileIllustration(blue ? undefined : letter, [], {}, blue ? letter : undefined)).join("")}</div>`;
}
export function inspectIllustration() {
  const tile = () =>
    tileIllustration("A", ["C", "N"], {
      C: { horizontal: true },
      N: { horizontal: true, vertical: true },
    });
  return `<div class="help-inspect"><figure><div class="help-history-marker"><span class="help-purple-dot"></span><div class="help-history-square">${tile()}<span class="help-blue">▷</span></div></div><figcaption>Tap the purple dot for guess history</figcaption></figure><figure><div class="help-expansion"><div class="help-small-tile">${tile()}</div><span class="help-expand-symbol">⤢</span><div class="help-large-tile">${tile()}</div></div><figcaption>Tap a square to enlarge its clues</figcaption></figure></div>`;
}
const example = createPuzzleEvaluator(crossingPuzzle);
const exampleGreen = example.correctCells(crossingGuesses);
const exampleYellow = example.yellowFaceCells(crossingGuesses, "Front");
const exampleAxes = example.yellowAxes(crossingGuesses);
function exampleTile(key: string) {
  const yellow = exampleYellow.get(key) ?? [];
  const directions = Object.fromEntries(
    yellow.map((letter) => {
      const axes = exampleAxes.get(`${key}:${letter}`);
      return [letter, { horizontal: axes?.has(0), vertical: axes?.has(1) }];
    }),
  );
  return tileIllustration(exampleGreen.get(key), yellow, directions);
}
function crossingFace(mode: "solution" | "feedback" | Guess) {
  const letters = new Map<string, string>();
  if (mode === "solution")
    crossingPuzzle.cells.forEach((cell) =>
      letters.set(cellKey(cell.position), cell.letter),
    );
  else if (typeof mode !== "string")
    for (const slot of mode.slots)
      slot.cells.forEach((position, i) =>
        letters.set(cellKey(position), mode.word[i]),
      );
  return `<div class="help-face">${Array.from({ length: 25 }, (_, i) => {
    const key = `${i % 5},${Math.floor(i / 5)},0`;
    const letter = letters.get(key);
    if (
      mode === "feedback" &&
      (exampleGreen.has(key) || exampleYellow.has(key))
    )
      return exampleTile(key);
    if (letter)
      return typeof mode === "string"
        ? tileIllustration(letter)
        : tileIllustration(undefined, [], {}, letter);
    return '<span class="help-empty-tile"></span>';
  }).join("")}</div>`;
}
export function crossingIllustration() {
  return `<div class="help-crossing"><figure>${crossingFace("solution")}<figcaption>The words: CRANE → and PLANT ↓</figcaption></figure></div><p>Guess TONAL across, then LANDS down. Focus on the two crossing words shown here:</p><div class="help-guess-faces">${crossingGuesses.map((guess, i) => `<figure>${crossingFace(guess)}<figcaption>${guess.word} ${i === 0 ? "→" : "↓"}</figcaption></figure>`).join("")}</div><p>After those two guesses, the clues on this face are:</p><div class="help-crossing help-feedback-face"><figure>${crossingFace("feedback")}<figcaption>Yellow clues after TONAL → and LANDS ↓</figcaption></figure></div><p>Each dot describes a word through that square, regardless of the direction you guessed:</p><ul class="help-clue-examples"><li>${exampleTile("3,2,0")}<span><b>A</b>, from TONAL, belongs elsewhere in the horizontal word CRANE, so it gets a side dot.</span></li><li>${exampleTile("2,0,0")}<span><b>L</b>, from LANDS, belongs elsewhere in the vertical word PLANT, so it gets a bottom dot.</span></li><li>${exampleTile("2,2,0")}<span><b>N</b> at the crossing belongs elsewhere in both CRANE and PLANT, so it gets both dots — even after only the horizontal guess TONAL.</span></li></ul>`;
}

export function missesIllustration() {
  return `<span class="help-misses">Miss: 3 <span class="shields"><svg aria-hidden="true" width="24" height="27" viewBox="0 0 16 18"><path fill="currentColor" d="M8 0 16 3v5c0 5-8 10-8 10S0 13 0 8V3Z"/></svg>: 2</span></span>`;
}
