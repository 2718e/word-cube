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
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.z = 16;
  const effect = createPuzzleCelebration(cube, camera);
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

it.each([0.5, 2])(
  "places visible fireworks inside the camera view at aspect %s",
  (aspect) => {
    const clock = vi.spyOn(performance, "now").mockReturnValue(0);
    const random = vi.spyOn(Math, "random").mockReturnValue(0.75);
    const scene = new THREE.Scene(),
      cube = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 100);
    camera.position.set(0, 0, 16);
    scene.add(cube);
    const effect = createPuzzleCelebration(cube, camera);
    effect.update(1000);
    scene.updateMatrixWorld(true);
    const particles = (scene.children[1] as THREE.Group)
      .children[0] as THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
    expect(particles.frustumCulled).toBe(false);
    const positions = particles.geometry.getAttribute("position"),
      colors = particles.geometry.getAttribute("color");
    let visible = 0;
    for (let i = 0; i < positions.count; i++) {
      if (colors.getX(i) + colors.getY(i) + colors.getZ(i) === 0) continue;
      const projected = new THREE.Vector3()
        .fromBufferAttribute(positions, i)
        .applyMatrix4(particles.matrixWorld)
        .project(camera);
      if (
        Math.abs(projected.x) <= 1 &&
        Math.abs(projected.y) <= 1 &&
        Math.abs(projected.z) <= 1
      )
        visible++;
    }
    expect(visible).toBeGreaterThan(30);
    effect.dispose();
    clock.mockRestore();
    random.mockRestore();
  },
);
