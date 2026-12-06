import * as THREE from "three";
import { faces } from "../puzzle";
import { faceOrientation } from "../rotation";
import {
  type PuzzleEvaluator,
  slotKey,
  type Slot,
  type Guess,
} from "../guesses";
import { normals } from "../view";
import { createTriangleAppearance } from "./triangle-appearance";
export function createMarkers(
  cube: THREE.Group,
  camera: THREE.Camera,
  mesh: THREE.InstancedMesh,
  reduceMotion: MediaQueryList,
  evaluator: PuzzleEvaluator,
) {
  const { faceSlots } = evaluator;
  const markers: (ReturnType<ReturnType<typeof createTriangleAppearance>> & {
    face: (typeof faces)[number];
    slot: Slot;
    dot: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  })[] = [];
  const createTriangle = createTriangleAppearance();
  const hazeCanvas = document.createElement("canvas");
  hazeCanvas.width = hazeCanvas.height = 128;
  const hazeContext = hazeCanvas.getContext("2d")!;
  const haze = hazeContext.createRadialGradient(64, 64, 0, 64, 64, 64);
  haze.addColorStop(0, "rgba(190, 140, 255, 0.85)");
  haze.addColorStop(0.35, "rgba(174, 110, 255, 0.5)");
  haze.addColorStop(1, "rgba(174, 110, 255, 0)");
  hazeContext.fillStyle = haze;
  hazeContext.fillRect(0, 0, 128, 128);
  const hazeTexture = new THREE.CanvasTexture(hazeCanvas);
  for (const face of faces) {
    const orientation = faceOrientation(face);
    const inverse = orientation.clone().invert();
    for (const slot of [...faceSlots(face), ...faceSlots(face, "vertical")]) {
      const local = (p: number[]) =>
        new THREE.Vector3(p[0] - 2, 2 - p[1], 2 - p[2]).applyQuaternion(
          inverse,
        );
      const start = local(slot.cells[0]);
      const along = local(slot.cells[1]).sub(start).normalize();
      const appearance = createTriangle(start, along);
      const group = new THREE.Group();
      group.quaternion.copy(orientation);
      group.add(appearance.triangle, appearance.outline);
      const dot = new THREE.Mesh(
        new THREE.PlaneGeometry(0.38, 0.38),
        new THREE.MeshBasicMaterial({
          map: hazeTexture,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      dot.position.copy(start).addScaledVector(along, -0.72);
      dot.position.z = 2.48;
      group.add(dot);
      cube.add(group);
      markers.push({ face, slot, ...appearance, dot });
    }
  }
  const markerRay = new THREE.Raycaster();
  function update(slots: Slot[], guesses: Guess[], markerDelta: number) {
    cube.updateMatrixWorld(true);
    const selected = new Set(slots.map(slotKey));
    const towardCamera = camera.position
      .clone()
      .applyQuaternion(cube.quaternion.clone().invert());
    const historySlots = new Set(
      guesses.flatMap((guess) => guess.slots.map(slotKey)),
    );
    for (const marker of markers) {
      const active = selected.has(slotKey(marker.slot));
      marker.setActive(active);
      const normal = new THREE.Vector3(...normals[marker.face]);
      const world = marker.dot.getWorldPosition(new THREE.Vector3());
      markerRay.set(
        camera.position,
        world.clone().sub(camera.position).normalize(),
      );
      const visible =
        historySlots.has(slotKey(marker.slot)) &&
        normal.dot(towardCamera) > 2.48 &&
        markerRay.intersectObject(mesh).length === 0;
      const target = visible ? 0.75 : 0;
      marker.dot.material.opacity = reduceMotion.matches
        ? target
        : THREE.MathUtils.damp(
            marker.dot.material.opacity,
            target,
            16,
            markerDelta,
          );
      marker.dot.visible = visible && marker.dot.material.opacity > 0.01;
    }
  }
  return {
    markers,
    update,
    isAnimating: () =>
      markers.some(
        (marker) =>
          marker.dot.material.opacity > 0.01 &&
          marker.dot.material.opacity < 0.74,
      ),
  };
}
