import * as THREE from "three";
import type { Direction, Slot } from "./guesses";

// Rank parallel word lines by their centres' camera-space depth. At an edge,
// the shared line and its two neighbours naturally precede the outer lines.
export function forwardSlots(
  slots: readonly Slot[],
  rotation: THREE.Quaternion,
  direction: Direction,
): Slot[] {
  const axes = [0, 1, 2].map((axis) => {
    const vector = new THREE.Vector3();
    vector.setComponent(axis, 1).applyQuaternion(rotation);
    return Math.abs(direction === "horizontal" ? vector.x : vector.y);
  });
  const axis = axes.indexOf(Math.max(...axes));
  return slots
    .filter((slot) => slot.cells[0][axis] !== slot.cells[4][axis])
    .map((slot, index) => {
      const centre = slot.cells[2];
      const depth = new THREE.Vector3(
        centre[0] - 2,
        2 - centre[1],
        2 - centre[2],
      ).applyQuaternion(rotation).z;
      return { slot, depth, index };
    })
    .sort((a, b) =>
      Math.abs(b.depth - a.depth) < 1e-9
        ? a.index - b.index
        : b.depth - a.depth,
    )
    .slice(0, 3)
    .map(({ slot }) => slot);
}
