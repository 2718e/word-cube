import { faces } from "./puzzle";
export type Face = (typeof faces)[number];
export const normals: Record<Face, [number, number, number]> = {
  Front: [0, 0, 1],
  Right: [1, 0, 0],
  Back: [0, 0, -1],
  Left: [-1, 0, 0],
  Top: [0, 1, 0],
  Bottom: [0, -1, 0],
};
export function nearestFace(position: readonly number[]): Face {
  return faces.reduce((best, face) => {
    const dot = (f: Face) =>
      normals[f].reduce((sum, n, i) => sum + n * position[i], 0);
    return dot(face) > dot(best) ? face : best;
  }, "Front");
}

// Shared positions in the 256px feedback texture, also used by enlarged tiles.
export function feedbackPosition(
  count: number,
  index: number,
  corners = false,
): [number, number] {
  if (corners)
    return [40 + (index % 2) * 170, 40 + Math.floor(index / 2) * 170];
  if (count === 1) return [128, 128];
  if (count === 2) return [64 + index * 120, 128];
  if (count === 3)
    return index === 0 ? [128, 62] : [64 + (index - 1) * 120, 184];
  if (count === 4)
    return [64 + (index % 2) * 120, 68 + Math.floor(index / 2) * 120];
  const point =
    count === 8
      ? [
          [-1, -1],
          [0, -1],
          [1, -1],
          [1, 0],
          [1, 1],
          [0, 1],
          [-1, 1],
          [-1, 0],
        ][index]
      : [
          Math.cos(-Math.PI / 2 + (index * Math.PI * 2) / count),
          Math.sin(-Math.PI / 2 + (index * Math.PI * 2) / count),
        ];
  return [128 + point[0] * 90, 128 + point[1] * 90];
}
