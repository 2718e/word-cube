import type { PuzzleTheme } from "../puzzle-metadata";

export function createThemeProgress(root: HTMLElement, theme?: PuzzleTheme) {
  if (!theme)
    return {
      update: (progress: { completed: number; total: number }) => {
        void progress;
      },
    };
  const header = root.querySelector<HTMLElement>(".brand")!;
  header.replaceChildren();
  header.classList.add("theme-progress");
  const title = document.createElement("span");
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
  header.setAttribute("role", "progressbar");
  header.setAttribute("aria-label", `${theme.title} themed words`);
  header.setAttribute("aria-valuemin", "0");
  header.append(title);
  return {
    update({ completed, total }: { completed: number; total: number }) {
      const percent = total ? (completed / total) * 100 : 0;
      fill.style.clipPath =
        percent === 0
          ? "inset(0 100% 0 0)"
          : percent === 100
            ? "inset(0)"
            : `polygon(0 0, ${percent - 3}% 0, ${percent + 3}% 100%, 0 100%)`;
      header.setAttribute("aria-valuemax", String(total));
      header.setAttribute("aria-valuenow", String(completed));
    },
  };
}
