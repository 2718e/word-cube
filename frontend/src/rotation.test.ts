import { expect, it } from "vitest";
import * as THREE from "three";
import { faces, puzzle } from "./puzzle";
import { cellKey, faceSlots, slotKey } from "./guesses";
import { decodeGuesses } from "./guess-storage";
import {
  dragRotation,
  faceOrientation,
  guessFrame,
  twistDelta,
} from "./rotation";

it("captures the facing surface and reading orientation after screen twists", () => {
  for (const face of faces)
    for (let turn = 0; turn < 4; turn++) {
      const rotation = new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 0, 1), (-turn * Math.PI) / 2)
        .multiply(faceOrientation(face).invert());
      expect(guessFrame(rotation)).toEqual({ face, turn });
    }
});

it("maps drawn horizontal and vertical letters to saved cells on every face and quarter turn", () => {
  const cells = new Set(puzzle.cells.map((cell) => cellKey(cell.position)));
  for (const face of faces)
    for (let turn = 0; turn < 4; turn++)
      for (const direction of ["horizontal", "vertical"] as const) {
        const basis = faceOrientation(face).multiply(
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 0, 1),
            (turn * Math.PI) / 2,
          ),
        );
        const slots = faceSlots(face, direction, turn);
        expect(
          new Set(slots.flatMap((slot) => slot.cells.map(cellKey))).size,
        ).toBe(15);
        slots.forEach((slot, lane) => {
          expect(slot.cells).toEqual(
            puzzle.slots.find(
              (candidate) =>
                slotKey(candidate as typeof slot) === slotKey(slot),
            )!.cells,
          );
          const first = new THREE.Vector3(
            slot.cells[0][0] - 2,
            2 - slot.cells[0][1],
            2 - slot.cells[0][2],
          ).applyQuaternion(basis.clone().invert());
          const backwards =
            direction === "horizontal" ? first.x > 0 : first.y < 0;
          slot.cells.forEach((position, letterIndex) => {
            const index = backwards ? 4 - letterIndex : letterIndex;
            expect(cells.has(cellKey(position))).toBe(true);
            const drawn = new THREE.Vector3(
              direction === "horizontal" ? index - 2 : lane * 2 - 2,
              direction === "horizontal" ? 2 - lane * 2 : 2 - index,
              2,
            ).applyQuaternion(basis);
            const saved = new THREE.Vector3(
              position[0] - 2,
              2 - position[1],
              2 - position[2],
            );
            expect(drawn.distanceTo(saved)).toBeLessThan(0.00001);
          });
        });
        const guess = { word: "ABCDE", slots };
        expect(decodeGuesses(JSON.stringify([guess]), puzzle)).toEqual([guess]);
      }
});

it("rotates the object in screen axes and handles twists across the angle boundary", () => {
  expect(
    new THREE.Vector3(0, 0, 1).applyQuaternion(dragRotation(20, 0)).x,
  ).toBeGreaterThan(0);
  expect(
    new THREE.Vector3(0, 0, 1).applyQuaternion(dragRotation(0, 20)).y,
  ).toBeLessThan(0);
  expect(dragRotation(0, 0).angleTo(new THREE.Quaternion())).toBe(0);
  expect(twistDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
  expect(twistDelta(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2);
});
