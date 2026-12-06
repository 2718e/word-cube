import { puzzle as defaultPuzzle, type Puzzle } from "./puzzle";
import { isValidWord } from "./words";
import { normals, type Face } from "./view";

export type Position = [number, number, number];
export type Slot = { id: string; cells: Position[] };
export type Guess = { word: string; slots: Slot[] };
export type Direction = "horizontal" | "vertical";
export type Feedback = "correct" | "present" | "absent";

export function createPuzzleEvaluator(puzzle: Puzzle) {
  const cellKey = (position: readonly number[]) => position.join(",");

  // Ordered cell lists keep attempts independent of future multi-face/vertical layouts.
  function faceSlots(
    face: Face,
    direction: Direction = "horizontal",
    turn = 0,
  ): Slot[] {
    return [0, 2, 4]
      .map((lane) => ({
        id: `${face}:${direction}:${turn}:${lane}`,
        cells: [0, 1, 2, 3, 4].map((index): Position => {
          let column = direction === "horizontal" ? index : lane;
          let faceRow = direction === "horizontal" ? lane : index;
          for (let i = 0; i < turn; i++)
            [column, faceRow] = [faceRow, 4 - column];
          const row = faceRow;
          switch (face) {
            case "Front":
              return [column, row, 0];
            case "Right":
              return [4, row, column];
            case "Back":
              return [4 - column, row, 4];
            case "Left":
              return [0, row, 4 - column];
            case "Top":
              return [column, 0, 4 - row];
            case "Bottom":
              return [column, 4, row];
          }
        }),
      }))
      .map((slot) => {
        const defined = puzzle.slots.find(
          (candidate) => slotKey(candidate as Slot) === slotKey(slot),
        );
        return defined
          ? {
              id: defined.id,
              cells: defined.cells.map((p) => [...p] as Position),
            }
          : slot;
      });
  }

  function correctCells(guesses: Guess[]): Map<string, string> {
    const solution = new Map(
      puzzle.cells.map((cell) => [cellKey(cell.position), cell.letter]),
    );
    const correct = new Map<string, string>();
    for (const guess of guesses)
      for (const slot of guess.slots)
        slot.cells.forEach((position, index) => {
          const key = cellKey(position);
          if (solution.get(key) === guess.word[index])
            correct.set(key, guess.word[index]);
        });
    return correct;
  }

  const solution = new Map(
    puzzle.cells.map((cell) => [cellKey(cell.position), cell.letter]),
  );
  function feedback(word: string, slot: Slot): Feedback[] {
    const answer = slot.cells.map((position) =>
      solution.get(cellKey(position))!,
    );
    const remaining = [...answer];
    const result: Feedback[] = answer.map((letter, i) => {
      if (letter !== word[i]) return "absent";
      remaining[i] = "";
      return "correct";
    });
    result.forEach((status, i) => {
      if (status === "correct") return;
      const index = remaining.indexOf(word[i]);
      if (index >= 0) {
        result[i] = "present";
        remaining[index] = "";
      }
    });
    return result;
  }
  // A clue describes membership in every word crossing this cell, independent
  // of the direction in which the letter was submitted. Precompute the axes
  // for each misplaced letter; history feedback still grades the submitted word.
  const crossingTargets = new Map<
    string,
    Map<string, Map<number, Set<string>>>
  >();
  for (const slot of puzzle.slots) {
    const axis = slot.cells[0].findIndex(
      (value, i) => value !== slot.cells[4][i],
    );
    if (axis < 0) continue;
    for (const position of slot.cells) {
      const key = cellKey(position);
      const byLetter = crossingTargets.get(key) ?? new Map();
      for (const target of slot.cells) {
        const targetKey = cellKey(target);
        if (targetKey === key) continue;
        const letter = solution.get(targetKey)!;
        const byAxis = byLetter.get(letter) ?? new Map<number, Set<string>>();
        const targets = byAxis.get(axis) ?? new Set<string>();
        targets.add(targetKey);
        byAxis.set(axis, targets);
        byLetter.set(letter, byAxis);
      }
      crossingTargets.set(key, byLetter);
    }
  }
  function forEachClue(
    guesses: Guess[],
    visit: (key: string, letter: string, axes: Set<number>) => void,
  ) {
    const correct = correctCells(guesses);
    for (const guess of guesses)
      for (const slot of guess.slots)
        slot.cells.forEach((position, i) => {
          const key = cellKey(position),
            letter = guess.word[i];
          const axes = new Set<number>();
          for (const [axis, targets] of crossingTargets.get(key)?.get(letter) ??
            [])
            if ([...targets].some((target) => !correct.has(target)))
              axes.add(axis);
          if (axes.size) visit(key, letter, axes);
        });
  }
  function collectYellow(guesses: Guess[], limit: number, face?: Face) {
    const result = new Map<string, string[]>();
    forEachClue(guesses, (key, letter, axes) => {
      // Filter before limiting history, so clues on another plane cannot evict
      // visible letters. The source guess need not lie in this face's plane.
      if (face && ![...axes].some((axis) => normals[face][axis] === 0)) return;
      const letters = (result.get(key) ?? []).filter(
        (existing) => existing !== letter,
      );
      result.set(key, [...letters, letter].slice(-limit));
    });
    return result;
  }
  function yellowCells(guesses: Guess[], limit = 4): Map<string, string[]> {
    return collectYellow(guesses, limit);
  }
  function yellowFaceCells(
    guesses: Guess[],
    face: Face,
    limit = 4,
  ): Map<string, string[]> {
    return collectYellow(guesses, limit, face);
  }

  // Physical axes let the same clue have the right dots on every exposed face.
  function yellowAxes(guesses: Guess[]): Map<string, Set<number>> {
    const result = new Map<string, Set<number>>();
    forEachClue(guesses, (key, letter, axes) =>
      result.set(`${key}:${letter}`, new Set(axes)),
    );
    return result;
  }
  const slotKey = (slot: Slot) => slot.cells.map(cellKey).sort().join(";");
  const allSlots = puzzle.slots as Slot[];
  function completedSlots(guesses: Guess[]): Slot[] {
    const correct = correctCells(guesses);
    return allSlots.filter((slot) =>
      slot.cells.every((position) => correct.has(cellKey(position))),
    );
  }
  const themedWords = new Set(puzzle.theme?.words ?? []);
  const answers = allSlots.map((slot) =>
    slot.cells.map((position) => solution.get(cellKey(position))!).join(""),
  );
  function isValidGuess(word: string): boolean {
    return isValidWord(word) || themedWords.has(word);
  }
  function gameplayState(guesses: Guess[]) {
    let misses = 0;
    let shields = 0;
    const correct = new Set<string>();
    const completed = new Set<number>();
    const completedThemeWords = new Set<string>();
    for (const guess of guesses) {
      for (const slot of guess.slots)
        slot.cells.forEach((position, index) => {
          const key = cellKey(position);
          if (solution.get(key) === guess.word[index]) correct.add(key);
        });
      let newlyCompleted = 0;
      let themeBonus = 0;
      allSlots.forEach((slot, index) => {
        if (
          completed.has(index) ||
          !slot.cells.every((p) => correct.has(cellKey(p)))
        )
          return;
        completed.add(index);
        newlyCompleted++;
        const answer = answers[index];
        if (themedWords.has(answer) && !completedThemeWords.has(answer)) {
          completedThemeWords.add(answer);
          if (completedThemeWords.size <= 4) themeBonus++;
        }
      });
      if (newlyCompleted) shields += themeBonus + newlyCompleted - 1;
      else if (shields) shields--;
      else misses++;
    }
    return {
      misses,
      shields,
      theme: {
        completedWords: [...themedWords].filter((word) =>
          completedThemeWords.has(word),
        ),
        completed: completedThemeWords.size,
        total: themedWords.size,
      },
    };
  }
  function missCount(guesses: Guess[]): number {
    return gameplayState(guesses).misses;
  }
  function slotHistory(
    guesses: Guess[],
    slot: Slot,
  ): { word: string; feedback: Feedback[] }[] {
    return guesses.flatMap((guess) => {
      const match = guess.slots.find(
        (candidate) => slotKey(candidate) === slotKey(slot),
      );
      if (!match) return [];
      const word =
        cellKey(match.cells[0]) === cellKey(slot.cells[0])
          ? guess.word
          : [...guess.word].reverse().join("");
      return [{ word, feedback: feedback(word, slot) }];
    });
  }

  // A letter is excluded only when every current word has an observed all-grey
  // occurrence, and no occurrence in that word was green or yellow.
  function excludedLetters(guesses: Guess[], slots: Slot[]): Set<string> {
    const excluded = slots.map((slot) => {
      const absent = new Set<string>();
      const present = new Set<string>();
      for (const entry of slotHistory(guesses, slot)) {
        [...entry.word].forEach((letter, i) => {
          if (entry.feedback[i] === "absent") absent.add(letter);
          else present.add(letter);
        });
      }
      return new Set([...absent].filter((letter) => !present.has(letter)));
    });
    return new Set(
      [...(excluded[0] ?? [])].filter((letter) =>
        excluded.every((set) => set.has(letter)),
      ),
    );
  }
  return {
    cellKey,
    faceSlots,
    correctCells,
    feedback,
    yellowCells,
    yellowFaceCells,
    yellowAxes,
    slotKey,
    completedSlots,
    missCount,
    gameplayState,
    isValidGuess,
    slotHistory,
    excludedLetters,
  };
}

export type PuzzleEvaluator = ReturnType<typeof createPuzzleEvaluator>;
// Preserve the existing default-puzzle API for standalone helpers and tests.
export const {
  cellKey,
  faceSlots,
  correctCells,
  feedback,
  yellowCells,
  yellowFaceCells,
  yellowAxes,
  slotKey,
  completedSlots,
  missCount,
  slotHistory,
  excludedLetters,
} = createPuzzleEvaluator(defaultPuzzle);
