import "./style.css";
import { puzzles } from "./puzzle";
import { createCatalog } from "./catalog";
import { startApp } from "./app";

const root = document.querySelector<HTMLDivElement>("#app")!;
const selectionKey = "word-cube:selected-puzzle";
let selected: string | null = null;
try {
  selected = localStorage.getItem(selectionKey);
} catch {
  /* Storage is optional. */
}
const catalog = createCatalog();
if (selected) catalog.select(selected);
let app: ReturnType<typeof startApp> | undefined;
let mounted: string | undefined;
function mountSelection() {
  const id = catalog.selected;
  if (id === mounted && app) return;
  app?.dispose();
  app = undefined;
  mounted = id;
  if (!id) {
    root.innerHTML = `<p>No puzzles released yet. Please check back on the release date.</p><button id="empty-debug">Enable debug mode</button><label hidden id="empty-future-label"><input type="checkbox" id="empty-future">Show future puzzles</label>`;
    const lifecycle = new AbortController();
    const button = root.querySelector<HTMLButtonElement>("#empty-debug")!;
    const label = root.querySelector<HTMLElement>("#empty-future-label")!;
    function renderDebug() {
      button.textContent = catalog.debug
        ? "Disable debug mode"
        : "Enable debug mode";
      button.setAttribute("aria-pressed", String(catalog.debug));
      label.hidden = !catalog.debug;
    }
    renderDebug();
    button.addEventListener(
      "click",
      () => {
        catalog.setDebug(!catalog.debug);
        renderDebug();
      },
      { signal: lifecycle.signal },
    );
    root.querySelector<HTMLInputElement>("#empty-future")!.addEventListener(
      "change",
      (event) => {
        catalog.setFuture((event.target as HTMLInputElement).checked);
        mountSelection();
      },
      { signal: lifecycle.signal },
    );
    app = {
      dispose() {
        lifecycle.abort();
        root.replaceChildren();
      },
    };
    return;
  }
  const puzzle = puzzles.find((entry) => entry.id === id)!;
  try {
    localStorage.setItem(selectionKey, id);
  } catch {
    /* Storage is optional. */
  }
  app = startApp(root, puzzle, selectPuzzle, catalog, mountSelection);
}
function selectPuzzle(id: string) {
  if (catalog.select(id)) mountSelection();
}
mountSelection();
if (import.meta.hot) import.meta.hot.dispose(() => app?.dispose());
