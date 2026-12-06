import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";
import { createMarkers } from "./markers";
import { createPuzzleEvaluator, slotKey } from "../guesses";
import { puzzle } from "../puzzle";

afterEach(() => vi.unstubAllGlobals());

it("switches internally illuminated triangles immediately with constant outlines", () => {
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => ({
        createRadialGradient: () => ({ addColorStop: vi.fn() }),
        fillRect: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        closePath: vi.fn(),
        fill: vi.fn(),
      }),
    }),
  });
  const evaluator = createPuzzleEvaluator(puzzle);
  const markers = createMarkers(
    new THREE.Group(),
    new THREE.PerspectiveCamera(),
    new THREE.InstancedMesh(
      new THREE.BoxGeometry(),
      new THREE.MeshBasicMaterial(),
      0,
    ),
    { matches: false } as MediaQueryList,
    evaluator,
  );
  const slots = evaluator.faceSlots("Front");
  markers.update(slots, [], 0);
  for (const marker of markers.markers) {
    const active = slots.some((slot) => slotKey(slot) === slotKey(marker.slot));
    expect(marker.triangle.visible).toBe(active);
    expect(marker.outline.visible).toBe(true);
    expect(
      (marker.outline.material as THREE.LineBasicMaterial).color.getHex(),
    ).toBe(0x53c6ff);
    expect(marker.triangle.material.vertexColors).toBe(true);
    const colors = marker.triangle.geometry.getAttribute("color");
    // The centre is brighter than the rim, rather than a uniform flat fill.
    expect(colors.getX(0)).toBeGreaterThan(colors.getX(colors.count - 1));
    expect(marker.triangle.parent!.children).toHaveLength(3); // Fill, outline, history dot.
    // Every marker starts exactly on its block edge and extends inward.
    for (const object of [marker.triangle, marker.outline]) {
      object.geometry.computeBoundingBox();
      expect(object.geometry.boundingBox!.min.x).toBeCloseTo(0);
      expect(object.geometry.boundingBox!.max.x).toBeLessThanOrEqual(0.321);
    }
    const centre = new THREE.Vector3(...marker.slot.cells[0]);
    centre.set(centre.x - 2, 2 - centre.y, 2 - centre.z);
    const local = centre.applyQuaternion(
      marker.triangle.parent!.quaternion.clone().invert(),
    );
    const inward = new THREE.Vector3(1, 0, 0).applyQuaternion(
      marker.triangle.quaternion,
    );
    expect(marker.triangle.position.clone().sub(local).dot(inward)).toBeCloseTo(
      -0.465,
    );
  }
  markers.update([], [], 0);
  expect(markers.markers.every((marker) => !marker.triangle.visible)).toBe(
    true,
  );
  expect(markers.isAnimating()).toBe(false);
});
