import { expect, it } from "vitest";
import { nearestFace, normals } from "./view";
import { faces } from "./puzzle";
it("selects the face pointing most directly toward the camera on every axis", () => {
  for (const face of faces) expect(nearestFace(normals[face])).toBe(face);
  expect(nearestFace([9, 7, 11])).toBe("Front");
  expect(nearestFace([-12, 3, 2])).toBe("Left");
  expect(nearestFace([1, -14, -4])).toBe("Bottom");
  expect(nearestFace([0, 0, 0])).toBe("Front");
});
