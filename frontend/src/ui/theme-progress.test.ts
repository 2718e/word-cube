// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { createThemeProgress } from "./theme-progress";

it("fills the title diagonally between empty and complete progress", () => {
  const root = document.createElement("div");
  root.innerHTML =
    '<header><span class="brand">wordcube</span></header><main></main>';
  const progress = createThemeProgress(root, {
    title: "Halloween",
    words: ["GHOUL"],
    celebrationShape: "skull",
    titleStyle: { pattern: "solid", colors: ["#ff8800"] },
  });
  const title = root.querySelector("header .theme-progress")!;
  const fill = title.querySelector<HTMLElement>(".theme-title-fill")!;
  expect(root.querySelector("main")!.children).toHaveLength(0);
  expect(title.textContent).not.toContain("found");
  progress.update({ completed: 0, total: 4 });
  expect(fill.style.clipPath).toBe("inset(0 100% 0 0)");
  progress.update({ completed: 1, total: 4 });
  expect(fill.style.clipPath).toBe("polygon(0 0, 22% 0, 28% 100%, 0 100%)");
  expect(title.getAttribute("aria-valuenow")).toBe("1");
  progress.update({ completed: 4, total: 4 });
  expect(fill.style.clipPath).toBe("inset(0)");
});
