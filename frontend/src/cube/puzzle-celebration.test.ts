import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { createPuzzleCelebration } from "./puzzle-celebration";

it("spins twice over five seconds, fades background sparks, and releases resources", () => {
  const clock = vi.spyOn(performance, "now").mockReturnValue(0);
  const scene = new THREE.Scene();
  const cube = new THREE.Group();
  cube.rotation.set(0.4, -0.6, 0.1);
  scene.add(cube);
  const initial = cube.quaternion.clone();
  const effect = createPuzzleCelebration(cube);
  const particles = (scene.children[1] as THREE.Group)
    .children[0] as THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  const geometryDisposed = vi.spyOn(particles.geometry, "dispose");
  const materialDisposed = vi.spyOn(particles.material, "dispose");
  expect(effect.update(1000)).toBe(true);
  expect(cube.quaternion.angleTo(initial)).toBeGreaterThan(0.1);
  expect(effect.update(5000)).toBe(true);
  expect(cube.quaternion.angleTo(initial)).toBeCloseTo(0);
  expect(effect.update(7000)).toBe(false);
  effect.dispose();
  expect(scene.children).toEqual([cube]);
  expect(cube.quaternion.equals(initial)).toBe(true);
  expect(geometryDisposed).toHaveBeenCalledOnce();
  expect(materialDisposed).toHaveBeenCalledOnce();
  clock.mockRestore();
});
