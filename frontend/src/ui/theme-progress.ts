import type { PuzzleTheme } from "../puzzle-metadata";

export function createThemeProgress(root: HTMLElement, theme?: PuzzleTheme) {
  if (!theme)
    return {
      update: (progress: { completed: number; total: number }) => {
        void progress;
      },
    };
  const header = document.createElement("section");
  header.className = "theme-progress";
  const title = document.createElement("h1");
  title.textContent = theme.title;
  const fill = document.createElement("span");
  fill.className = "theme-title-fill";
  fill.textContent = theme.title;
  fill.setAttribute("aria-hidden", "true");
  fill.style.background =
    theme.titleStyle.pattern === "stripes"
      ? `repeating-linear-gradient(135deg, ${theme.titleStyle.colors[0]} 0 8px, ${theme.titleStyle.colors[1]} 8px 16px)`
      : theme.titleStyle.colors[0];
  title.append(fill);
  const count = document.createElement("div");
  count.setAttribute("role", "status");
  count.setAttribute("aria-live", "polite");
  header.append(title, count);
  root.querySelector("main")!.before(header);
  return {
    update({ completed, total }: { completed: number; total: number }) {
      fill.style.clipPath = `inset(0 ${100 - (total ? completed / total : 0) * 100}% 0 0)`;
      count.textContent = `${completed} / ${total} themed words found`;
    },
  };
}
