import * as THREE from "three";
import { feedbackPosition, type Face } from "../view";
import { faceOrientation } from "../rotation";
export function showExpandedTile(
  parent: HTMLElement,
  face: Face,
  green: string | undefined,
  yellow: string[],
  axes: Map<string, Set<number>>,
) {
  const expanded = document.createElement("div");
  expanded.className = "expanded-tile";
  expanded.setAttribute("role", "status");
  expanded.setAttribute(
    "aria-label",
    `${face} block. Correct letter: ${green ?? "none"}. Misplaced letters: ${yellow.join(", ") || "none"}. Interact to dismiss.`,
  );
  if (green) {
    const center = document.createElement("b");
    center.textContent = green;
    expanded.append(center);
  }
  yellow.forEach((letter, i) => {
    const glyph = document.createElement("span");
    glyph.textContent = letter;
    const [x, y] = feedbackPosition(
      yellow.length,
      i,
      !!green && yellow.length <= 4,
    );
    glyph.style.left = `${(x / 256) * 100}%`;
    glyph.style.top = `${(y / 256) * 100}%`;
    glyph.style.fontSize =
      green && yellow.length <= 4
        ? "32px"
        : yellow.length === 1
          ? "72px"
          : yellow.length <= 4
            ? "44px"
            : "32px";
    for (const axis of axes.get(letter) ?? []) {
      const vector = new THREE.Vector3(
        axis === 0 ? 1 : 0,
        axis === 1 ? -1 : 0,
        axis === 2 ? -1 : 0,
      ).applyQuaternion(faceOrientation(face).invert());
      if (Math.abs(vector.x) <= 0.5 && Math.abs(vector.y) <= 0.5) continue;
      const dot = document.createElement("i");
      dot.className =
        Math.abs(vector.x) > 0.5
          ? "letter-direction horizontal"
          : "letter-direction vertical";
      glyph.append(dot);
    }
    expanded!.append(glyph);
  });
  if (!green && !yellow.length) expanded.textContent = "No revealed letters";
  parent.append(expanded);
  return expanded;
}
