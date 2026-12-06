import { keyboardMarkup } from "./keyboard";
import { dialogMarkup } from "./dialogs";
import type { Puzzle } from "../puzzle";
export function mountLayout(root: HTMLElement, puzzle: Puzzle) {
  void puzzle;
  root.innerHTML = `
<header><button id="menu" aria-label="Open menu" aria-haspopup="dialog">☰</button><span class="brand">word<span>cube</span></span><button id="debug" aria-haspopup="dialog" hidden>Debug</button><button id="help" aria-label="Help" aria-haspopup="dialog"><span class="help-icon">?</span></button></header>
<main><section class="stage" aria-label="Puzzle cube"><div id="cube" aria-label="Drag to rotate the hollow cube"></div></section>
${keyboardMarkup}</main>${dialogMarkup()}`;
  return root.querySelector<HTMLDivElement>("#cube")!;
}
