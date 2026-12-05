import { attributionsMarkup } from "./attributions";
const topics = [
  [
    "Enter a guess",
    "⌨ → ▷ C R A N E",
    "Type a five-letter word using your keyboard or the keys below the cube. The nearest face is selected when you start typing. Enter submits it to all three glowing lanes. Use ⌫ to delete letters; ↔ / ↕ switches rows and columns.",
  ],
  [
    "Yellow clues and dots",
    "<span class='help-yellow'>A • &nbsp; E<br> &nbsp; •</span>",
    "A yellow letter belongs elsewhere in that word. A dot beside it means a horizontal word; a dot below means a vertical word. Both dots mean both directions. Up to four recent yellow letters appear on a block, including around a green letter.",
  ],
  [
    "Reading direction",
    "<span class='help-blue'>▷ C R A N E ◁</span>",
    "Blue triangles mark each word’s start and reading direction. Glowing triangles mark the three lanes receiving your guess. Follow each triangle: in mixed puzzles, different words may read in opposite directions.",
  ],
  [
    "Green letters",
    "<span class='help-green'>C R A N E</span>",
    "Green letters are in the correct cube positions. Shared blocks help solve crossing words. A word is complete when all five positions are green, even if several guesses revealed them.",
  ],
  [
    "Rotate the cube",
    "☝ ↔ ↕ &nbsp; ✌ ⟳",
    "Drag with one finger or your mouse to turn the cube. Twist two fingers to rotate it in the screen plane. Open ☰ and choose Reset view to look straight at the front.",
  ],
  [
    "Inspect clues",
    "<span class='help-purple'>●</span> → Guess history &nbsp; ▣ → A",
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
    "Open ☰ to choose a puzzle. Consistent puzzles read left to right, top to bottom, and front to back. Mixed puzzles vary each word’s direction. Each puzzle keeps its own saved progress. Reset puzzle clears progress for the current puzzle.",
  ],
];
export function helpMarkup() {
  return `<h1 id="help-title">How to play</h1><nav class='help-nav' aria-label="Help topics">${topics.map(([title], i) => `<button data-help-section="help-topic-${i}">${i + 1}. ${title}</button>`).join("")}<button data-help-section="attributions">9. Attributions</button></nav><div class='help-sections'>${topics.map(([title, illustration, text], i) => `<section id="help-topic-${i}" tabindex="-1"><h2>${i + 1}. ${title}</h2><div class='help-illustration' aria-hidden="true">${illustration}</div><p>${text}</p><button data-help-section="${i === topics.length - 1 ? "attributions" : `help-topic-${i + 1}`}">Next: ${i === topics.length - 1 ? "Attributions" : topics[i + 1][0]} ↓</button></section>`).join("")}${attributionsMarkup()}</div>`;
}
