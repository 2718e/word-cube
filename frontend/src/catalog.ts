import { puzzles, type Puzzle } from "./puzzle";

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function createCatalog(
  entries: Puzzle[] = puzzles,
  today = () => localDate(),
) {
  let debug = false;
  let future = false;
  let selected: string | undefined;
  let page = 0;
  const visible = () =>
    entries
      .filter(
        (p) =>
          p.collection === "regular" &&
          (future || !p.releaseDate || p.releaseDate <= today()),
      )
      .sort((a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""));
  function reconcile() {
    const list = visible();
    if (!list.some((p) => p.id === selected)) selected = list[0]?.id;
    page = Math.max(0, Math.min(page, Math.ceil(list.length / 7) - 1));
  }
  return {
    get debug() {
      return debug;
    },
    get future() {
      return future;
    },
    get selected() {
      reconcile();
      return selected;
    },
    get page() {
      reconcile();
      return page;
    },
    get pages() {
      return Math.ceil(visible().length / 7);
    },
    visible,
    items() {
      reconcile();
      return visible().slice(page * 7, page * 7 + 7);
    },
    turnPage(delta: number) {
      page += delta;
      reconcile();
    },
    select(id: string) {
      if (!visible().some((p) => p.id === id)) return false;
      selected = id;
      page = Math.floor(visible().findIndex((p) => p.id === id) / 7);
      return true;
    },
    setDebug(enabled: boolean) {
      debug = enabled;
      if (!debug) future = false;
      reconcile();
    },
    setFuture(enabled: boolean) {
      future = debug && enabled;
      reconcile();
    },
  };
}
export type Catalog = ReturnType<typeof createCatalog>;
export function puzzleLabel(puzzle: Puzzle) {
  return [
    puzzle.releaseDate,
    puzzle.name ?? puzzle.theme?.title,
    puzzle.category === "mixed" ? "Twists" : "Stable",
  ]
    .filter(Boolean)
    .join(" · ");
}
