import * as THREE from "three";
import { faces, type Puzzle } from "../puzzle";
import { dragRotation, twistDelta } from "../rotation";
import { cellKey, type Slot } from "../guesses";
import { normals, type Face } from "../view";
import type { createMarkers } from "./markers";
export function bindInteraction(options: {
  canvas: HTMLCanvasElement;
  cube: THREE.Group;
  camera: THREE.Camera;
  mesh: THREE.InstancedMesh;
  puzzle: Puzzle;
  markers: ReturnType<typeof createMarkers>["markers"];
  schedule: () => void;
  onHistory: (slot: Slot) => void;
  onCell: (key: string, face: Face) => HTMLElement;
}) {
  const {
    canvas,
    cube,
    camera,
    mesh,
    puzzle,
    markers,
    schedule,
    onHistory,
    onCell,
  } = options;
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const pointers = new Map<number, THREE.Vector2>();
  const tapOrigin = new THREE.Vector2();
  let tapPointer: number | undefined;
  let expanded: HTMLElement | undefined;
  let dismissedPointer: number | undefined;
  function dismissExpanded(event: Event) {
    if (expanded && event instanceof PointerEvent)
      dismissedPointer = event.pointerId;
    expanded?.remove();
    expanded = undefined;
  }
  document.addEventListener("pointerdown", dismissExpanded, {
    capture: true,
    signal,
  });
  document.addEventListener("keydown", dismissExpanded, {
    capture: true,
    signal,
  });
  document.addEventListener("wheel", dismissExpanded, {
    capture: true,
    passive: true,
    signal,
  });
  function tap(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      ),
      camera,
    );
    cube.updateMatrixWorld(true);
    const dots = markers.filter(
      (marker) => marker.dot.visible && marker.dot.material.opacity > 0.5,
    );
    const dotHit = ray.intersectObjects(dots.map((marker) => marker.dot))[0];
    if (dotHit) {
      const marker = dots.find((candidate) => candidate.dot === dotHit.object)!;
      onHistory(marker.slot);
      return;
    }
    const hit = ray.intersectObject(mesh)[0];
    if (!hit || hit.instanceId === undefined || !hit.face) return;
    const position = puzzle.cells[hit.instanceId].position;
    const key = cellKey(position);
    const face = faces.find(
      (candidate) =>
        new THREE.Vector3(...normals[candidate]).dot(hit.face!.normal) > 0.9,
    )!;
    expanded = onCell(key, face);
  }
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (pointers.size === 0) {
        tapPointer =
          dismissedPointer === event.pointerId ? undefined : event.pointerId;
        dismissedPointer = undefined;
        tapOrigin.set(event.clientX, event.clientY);
      } else tapPointer = undefined;
      canvas.setPointerCapture(event.pointerId);
      pointers.set(
        event.pointerId,
        new THREE.Vector2(event.clientX, event.clientY),
      );
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      if (
        tapOrigin.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) >
        8
      )
        tapPointer = undefined;
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const next = new THREE.Vector2(event.clientX, event.clientY);
      if (pointers.size === 1) {
        cube.quaternion.premultiply(
          dragRotation(next.x - previous.x, next.y - previous.y),
        );
      } else if (pointers.size === 2 && event.pointerType === "touch") {
        const other = [...pointers.entries()].find(
          ([id]) => id !== event.pointerId,
        )![1];
        const before = Math.atan2(previous.y - other.y, previous.x - other.x);
        const after = Math.atan2(next.y - other.y, next.x - other.x);
        cube.quaternion.premultiply(
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 0, 1),
            -twistDelta(before, after),
          ),
        );
      }
      cube.quaternion.normalize();
      pointers.set(event.pointerId, next);
      schedule();
    },
    { signal },
  );
  for (const name of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    canvas.addEventListener(
      name,
      (event) => {
        if (name === "pointerup" && tapPointer === event.pointerId) tap(event);
        tapPointer = undefined;
        pointers.delete(event.pointerId);
      },
      { signal },
    );
  return {
    dispose() {
      lifecycle.abort();
      expanded?.remove();
      pointers.clear();
    },
  };
}
