import { expect, it } from "vitest";
import * as THREE from "three";
import { forwardSlots } from "./guess-selection";
import { faceSlots, slotKey, type Slot } from "./guesses";
import { faces, puzzle } from "./puzzle";
import { faceOrientation } from "./rotation";

it("retains all three face lines for every face, direction and screen turn", () => {
  for (const face of faces)
    for (let turn = 0; turn < 4; turn++)
      for (const direction of ["horizontal", "vertical"] as const) {
        const rotation = new THREE.Quaternion()
          .setFromAxisAngle(new THREE.Vector3(0, 0, 1), (-turn * Math.PI) / 2)
          .multiply(faceOrientation(face).invert());
        expect(
          new Set(
            forwardSlots(puzzle.slots as Slot[], rotation, direction).map(
              slotKey,
            ),
          ),
        ).toEqual(new Set(faceSlots(face, direction, turn).map(slotKey)));
      }
});

it("selects the middle three parallel lines around a two-face edge", () => {
  const rotation = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    -Math.PI / 4,
  );
  const selected = forwardSlots(puzzle.slots as Slot[], rotation, "vertical");
  expect(
    selected.map((slot) => [slot.cells[2][0], slot.cells[2][2]]).sort(),
  ).toEqual([
    [2, 0],
    [4, 0],
    [4, 2],
  ]);
  for (const delta of [-0.001, 0.001]) {
    const adjacent = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      -Math.PI / 4 + delta,
    );
    expect(
      new Set(
        forwardSlots(puzzle.slots as Slot[], adjacent, "vertical").map(slotKey),
      ),
    ).toEqual(new Set(selected.map(slotKey)));
  }
});

it("chooses three distinct, deterministic lines at a literal corner", () => {
  const rotation = new THREE.Quaternion()
    .setFromRotationMatrix(
      new THREE.Matrix4().lookAt(
        new THREE.Vector3(1, 1, 1),
        new THREE.Vector3(),
        new THREE.Vector3(0, 1, 0),
      ),
    )
    .invert();
  for (const direction of ["horizontal", "vertical"] as const) {
    const selected = forwardSlots(puzzle.slots as Slot[], rotation, direction);
    expect(new Set(selected.map(slotKey)).size).toBe(3);
    expect(
      forwardSlots(puzzle.slots as Slot[], rotation.clone(), direction),
    ).toEqual(selected);
  }
});
