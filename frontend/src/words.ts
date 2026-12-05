import curated from "../../curated_wordlist.md?raw";
import words from "../../data/words-wordnik.txt?raw";

// Use the complete Wordnik list, before the puzzle-generation familiarity filter.
const validWords = new Set(
  (words + "\n" + curated).trim().toUpperCase().split(/\s+/),
);
export function isValidWord(word: string): boolean {
  return /^[A-Z]{5}$/.test(word) && validWords.has(word);
}
