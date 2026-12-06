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
    "A yellow letter indicates an undiscovered correct position elsewhere in a word through that square.",
    "The dots show which word has the undiscovered position; A side dot means the horizontal word. a bottom dot means the vertical word. Both dots mean both words.",
    "Only the 4 most recent yellow letters display on any given block face (you can tap to expand and see up to 8)",
  ],
  [
    "Reading direction",
    `${wordIllustration("SPLEH", true)}<span class="help-blue">◁</span>`,
    "Blue triangles mark each word’s start and reading direction. Glowing triangles mark the lanes receiving your guess.",
  ],
  [
    "Green letters",
    wordIllustration("CRANE"),
    "Green letters are in the correct cube positions. Shared blocks help solve crossing words. A word is complete when all five positions are green.",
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
    "",
    "A guess that completes no new words spends one shield, or adds one miss if you have no shields. Completing a themed word earns one shield. Completing multiple words in one guess earns one extra shield per word after the first, stacking with theme rewards. Crossing letters count too. Complete the puzzle with the fewest misses.",
  ],
  [
    "Choose a puzzle",
    "☰ → Puzzle ▾",
    "Open ☰ to choose from Regular: released puzzles, newest date first, seven per page. Use Older and Newer to browse dates and names or theme titles. 'Stable' puzzles read left to right, top to bottom, and front to back. 'Twists' puzzles vary each word’s direction.",
  ],
];
export function helpMarkup() {
  return `<div class="help-header"><h1 id="help-title">How to play</h1><button class="dialog-close" aria-label="Close help">×</button></div><div class="help-scroll"><nav class="help-nav" aria-label="Help topics">${topics.map(([title], i) => `<button data-help-section="help-topic-${i}">${i + 1}. ${title}</button>`).join("")}<button data-help-section="attributions">9. Attributions</button></nav><div class="help-sections">${topics.map(([title, illustration, ...paragraphs], i) => `<section id="help-topic-${i}" tabindex="-1"><h2>${i + 1}. ${title}</h2><div class="help-illustration" aria-hidden="true">${illustration}</div>${paragraphs.map((text) => `<p>${text}</p>`).join("")}${i === 1 ? crossingIllustration() : ""}</section>`).join("")}${attributionsMarkup()}</div></div><footer class="help-pagination"><button id="help-previous" aria-label="Previous help section" disabled>←</button><span id="help-position" aria-live="polite">Contents</span><button id="help-next" aria-label="Next help section">→</button></footer>`;
}
