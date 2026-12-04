import * as THREE from "three";
import { faces } from "../puzzle";
import { faceOrientation, type guessFrame } from "../rotation";
import {
  type PuzzleEvaluator,
  slotKey,
  type Slot,
  type Guess,
  type Direction,
} from "../guesses";
import { normals } from "../view";
export function createMarkers(
  cube: THREE.Group,
  camera: THREE.Camera,
  mesh: THREE.InstancedMesh,
  reduceMotion: MediaQueryList,
  evaluator: PuzzleEvaluator,
) {
  const { faceSlots } = evaluator;
  const markers: {
    face: (typeof faces)[number];
    slot: Slot;
    triangle: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>;
    outline: THREE.LineLoop;
    glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    dot: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  }[] = [];
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 128;
  const glowContext = glowCanvas.getContext("2d")!;
  glowContext.shadowColor = "#26aeff";
  glowContext.shadowBlur = 18;
  glowContext.fillStyle = "#79d7ff";
  glowContext.beginPath();
  glowContext.moveTo(66, 64);
  glowContext.lineTo(48, 46);
  glowContext.lineTo(48, 82);
  glowContext.closePath();
  glowContext.fill();
  const glowTexture = new THREE.CanvasTexture(glowCanvas);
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
      const shape = new THREE.Shape();
      shape.moveTo(0.01, 0);
      shape.lineTo(-0.09, 0.1);
      shape.lineTo(-0.09, -0.1);
      shape.closePath();
      const triangle = new THREE.Mesh(
        new THREE.ShapeGeometry(shape),
        new THREE.MeshBasicMaterial({ color: 0x53c6ff }),
      );
      const group = new THREE.Group();
      group.quaternion.copy(orientation);
      triangle.position.copy(start).addScaledVector(along, -0.38);
      triangle.position.z = 2.48;
      triangle.rotation.z = Math.atan2(along.y, along.x);
      group.add(triangle);
      const outline = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0.01, 0, 0),
          new THREE.Vector3(-0.09, 0.1, 0),
          new THREE.Vector3(-0.09, -0.1, 0),
        ]),
        new THREE.LineBasicMaterial({ color: 0x53c6ff }),
      );
      outline.position.copy(triangle.position);
      outline.rotation.copy(triangle.rotation);
      group.add(outline);
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.7, 0.7),
        new THREE.MeshBasicMaterial({
          map: glowTexture,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      glow.position.copy(triangle.position);
      glow.position.z += 0.002;
      glow.rotation.copy(triangle.rotation);
      group.add(glow);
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
      markers.push({ face, slot, triangle, outline, glow, dot });
    }
  }
  const markerRay = new THREE.Raycaster();
  function update(
    current: ReturnType<typeof guessFrame>,
    direction: Direction,
    guesses: Guess[],
    markerDelta: number,
  ) {
    cube.updateMatrixWorld(true);
    const selected = new Set(
      faceSlots(current.face, direction, current.turn).map(slotKey),
    );
    const towardCamera = camera.position
      .clone()
      .applyQuaternion(cube.quaternion.clone().invert());
    const historySlots = new Set(
      guesses.flatMap((guess) => guess.slots.map(slotKey)),
    );
    for (const marker of markers) {
      const active =
        marker.face === current.face && selected.has(slotKey(marker.slot));
      marker.triangle.visible = active;
      marker.outline.visible = !active;
      marker.glow.material.opacity = active ? 0.9 : 0;
      marker.triangle.scale.setScalar(active ? 1.12 : 1);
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
