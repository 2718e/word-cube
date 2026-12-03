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
