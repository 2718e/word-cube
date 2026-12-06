import { modalContent } from "./modal";
import { attributionsMarkup } from "./attributions";
import {
  crossingIllustration,
  tileIllustration,
  wordIllustration,
  inspectIllustration,
  missesIllustration,
} from "./help-illustrations";
const topics = [
  [
    "Enter a guess",
    wordIllustration("CRANE", true),
    "Tap a five-letter word using the keys below the cube. The three nearest rows or columns are selected when you start, including across two faces. Enter submits it to all three glowing lanes. Use ⌫ to delete letters; ↔ / ↕ switches rows and columns.",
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
    "Misses and Shields",
    missesIllustration(),
    "A guess that completes no new words spends one shield, or adds one miss if you have no shields. Completing a themed word earns one shield, up to four theme shields per puzzle. Completing multiple words in one guess earns one extra shield per word after the first, stacking with theme rewards. Crossing letters count too. Complete the puzzle with the fewest misses.",
  ],
  [
    "Choose a puzzle",
    "☰ → Puzzle ▾",
    "Open ☰ to choose from Regular: released puzzles, newest date first, seven per page. Use Older and Newer to browse dates and names or theme titles. 'Stable' puzzles read left to right, top to bottom, and front to back. 'Twists' puzzles vary each word’s direction.",
  ],
  [
    "Themed puzzles",
    "Halloween",
    "Sometimes a puzzle will have a theme, such as Halloween",
    "Themed puzzles will include words related to the theme, for instance GHOUL in Halloween. This may include words that aren't in the normal wordlist. For instance a christmas themed puzzle may have SANTA or JESUS",
  ],
];
export function helpMarkup() {
  return modalContent({
    titleId: "help-title",
    title: "How to play",
    closeLabel: "Close help",
    scrollClass: "help-scroll",
    content: `<nav class="help-nav" aria-label="Help topics">${topics.map(([title], i) => `<button data-help-section="help-topic-${i}">${i + 1}. ${title}</button>`).join("")}<button data-help-section="attributions">${topics.length + 1}. Attributions</button></nav><div class="help-sections">${topics.map(([title, illustration, ...paragraphs], i) => `<section id="help-topic-${i}" tabindex="-1"><h2>${i + 1}. ${title}</h2><div class="help-illustration" aria-hidden="true">${illustration}</div>${paragraphs.map((text) => `<p>${text}</p>`).join("")}${i === 1 ? crossingIllustration() : ""}</section>`).join("")}${attributionsMarkup()}</div>`,
    footer: `<footer class="help-pagination"><button id="help-previous" aria-label="Previous help section" disabled>←</button><span id="help-position" aria-live="polite">Contents</span><button id="help-next" aria-label="Next help section">→</button></footer>`,
  });
}
