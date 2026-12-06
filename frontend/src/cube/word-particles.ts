import * as THREE from "three";
import type { Puzzle } from "../puzzle";
import type { Slot } from "../guesses";

export type ParticleShape = "spark" | "star" | "skull" | "cat" | "paw";
export function completionShape(puzzle: Puzzle, slot: Slot): ParticleShape {
  const answer = slot.cells
    .map(
      (position) =>
        puzzle.cells.find(
          (cell) => cell.position.join(",") === position.join(","),
        )!.letter,
    )
    .join("");
  return puzzle.theme?.words.includes(answer)
    ? (puzzle.theme.celebrationShape ?? "star")
    : "spark";
}

// A small alpha sprite avoids square points without owning a DOM canvas.
export function particleTexture(shape: ParticleShape) {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 2 - 1,
        // DataTexture rows run bottom to top; silhouettes use screen-down v.
        v = 1 - ((y + 0.5) / size) * 2;
      const r = Math.hypot(u, v);
      let alpha: number;
      if (shape === "spark")
        alpha =
          Math.max(0, 1 - r) ** 2 +
          (Math.abs(u) < 0.045 || Math.abs(v) < 0.045
            ? Math.max(0, 1 - r) * 0.65
            : 0);
      else if (shape === "star") {
        const angle = Math.atan2(v, u) + Math.PI / 2;
        const boundary = 0.55 + 0.28 * Math.cos(5 * angle);
        alpha = r < boundary ? 1 : 0;
      } else if (shape === "paw") {
        const pad = (u / 0.42) ** 2 + ((v - 0.3) / 0.4) ** 2 < 1;
        const toes = [
          [-0.57, -0.12],
          [-0.23, -0.5],
          [0.23, -0.5],
          [0.57, -0.12],
        ];
        alpha =
          pad ||
          toes.some(
            ([a, b]) => ((u - a) / 0.2) ** 2 + ((v - b) / 0.25) ** 2 < 1,
          )
            ? 1
            : 0;
      } else if (shape === "cat") {
        const face = (u / 0.68) ** 2 + ((v - 0.12) / 0.6) ** 2;
        const ears =
          Math.abs(u) > 0.28 &&
          Math.abs(u) < 0.66 &&
          v < -0.18 &&
          v > -0.85 + 1.7 * Math.abs(Math.abs(u) - 0.5);
        const innerEars =
          Math.abs(u) > 0.36 &&
          Math.abs(u) < 0.58 &&
          v < -0.28 &&
          v > -0.66 + 1.7 * Math.abs(Math.abs(u) - 0.5);
        const eyes =
          Math.abs(u + 0.22) < 0.055 &&
          (Math.abs(v + 0.08) < 0.055 || Math.abs(v - 0.12) < 0.055);
        const mouth = [0.02, 0.24].some(
          (b) =>
            Math.abs(Math.hypot((u - 0.02) / 0.18, (v - b) / 0.13) - 1) <
              0.28 && u > 0.02,
        );
        alpha =
          (face < 1 && face > 0.72) || (ears && !innerEars) || eyes || mouth
            ? 1
            : 0;
      } else {
        const head = (u / 0.7) ** 2 + ((v + 0.2) / 0.65) ** 2 < 1;
        const jaw = Math.abs(u) < 0.43 && v > 0.1 && v < 0.8;
        const eyes =
          ((Math.abs(u) - 0.27) / 0.17) ** 2 + ((v + 0.18) / 0.2) ** 2 < 1;
        const nose = Math.abs(u) < 0.09 && v > 0.05 && v < 0.3;
        const teeth = v > 0.53 && Math.abs(u % 0.2) < 0.055;
        alpha = (head || jaw) && !eyes && !nose && !teeth ? 1 : 0;
      }
      const i = (y * size + x) * 4;
      data.set([255, 255, 255, Math.round(Math.min(1, alpha) * 255)], i);
    }
  const texture = new THREE.DataTexture(data, size, size);
  texture.needsUpdate = true;
  return texture;
}
