import { attributionsMarkup } from "./attributions";
import {
  crossingIllustration,
  tileIllustration,
  wordIllustration,
  inspectIllustration,
} from "./help-illustrations";
const topics = [
  [
    "Enter a guess",
    wordIllustration("CRANE", true),
    "Tap a five-letter word using the keys below the cube. The nearest face is selected when you start. Enter submits it to all three glowing lanes. Use ⌫ to delete letters; ↔ / ↕ switches rows and columns.",
  ],
  [
    "Yellow clues and dots",
    tileIllustration("A", ["C", "P", "N"], {
      C: { horizontal: true },
      P: { vertical: true },
      N: { horizontal: true, vertical: true },
    }),
    "A yellow letter has an undiscovered correct position elsewhere in a word through that square, even if the same letter is already green here. A side dot means the horizontal word; a bottom dot means the vertical word. Both dots mean both words. Every guess checks all crossing words, regardless of its direction. A dot disappears once all other positions for that letter in its direction have been found. Up to four recent yellow letters appear on a block, including around a green letter.",
  ],
  [
    "Reading direction",
    `<span class="help-blue">▷</span>${wordIllustration("CRANE", true)}<span class="help-blue">◁</span>`,
    "Blue triangles mark each word’s start and reading direction. Glowing triangles mark the three lanes receiving your guess. Follow each triangle: in Twists puzzles, different words may read in opposite directions.",
  ],
  [
    "Green letters",
    wordIllustration("CRANE"),
    "Green letters are in the correct cube positions. Shared blocks help solve crossing words. A word is complete when all five positions are green, even if several guesses revealed them.",
  ],
  [
    "Rotate the cube",
    "☝ ↔ ↕ &nbsp; ✌ ⟳",
    "Drag with one finger to turn the cube. Twist two fingers to rotate it in the screen plane. Open ☰ and choose Reset view to look straight at the front.",
  ],
  [
    "Inspect clues",
    inspectIllustration(),
    "Tap a hazy purple dot behind a triangle to read that word’s past guesses. Tap a block face to enlarge it and see up to eight yellow letters. Your next interaction dismisses the enlarged block.",
  ],
  [
    "Misses and finishing",
    "Misses: 3 &nbsp; → &nbsp; ✨",
    "A submitted guess costs one miss unless it completes at least one new word. There is no guess limit. Complete every word to finish the puzzle. Submitted guesses are saved in this browser.",
  ],
  [
    "Choose a puzzle",
    "☰ → Puzzle ▾",
    "Open ☰ to choose a puzzle. Steady puzzles read left to right, top to bottom, and front to back. Twists puzzles vary each word’s direction. Each puzzle keeps its own saved progress. Reset puzzle clears progress for the current puzzle.",
  ],
];
export function helpMarkup() {
  return `<div class="help-header"><h1 id="help-title">How to play</h1><button class="dialog-close" aria-label="Close help">×</button></div><div class="help-scroll"><nav class="help-nav" aria-label="Help topics">${topics.map(([title], i) => `<button data-help-section="help-topic-${i}">${i + 1}. ${title}</button>`).join("")}<button data-help-section="attributions">9. Attributions</button></nav><div class="help-sections">${topics.map(([title, illustration, text], i) => `<section id="help-topic-${i}" tabindex="-1"><h2>${i + 1}. ${title}</h2><div class="help-illustration" aria-hidden="true">${illustration}</div><p>${text}</p>${i === 1 ? crossingIllustration() : ""}</section>`).join("")}${attributionsMarkup()}</div></div><footer class="help-pagination"><button id="help-previous" aria-label="Previous help section" disabled>←</button><span id="help-position" aria-live="polite">Contents</span><button id="help-next" aria-label="Next help section">→</button></footer>`;
}
