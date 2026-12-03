import * as THREE from "three";
import { nearestFace, normals, type Face } from "./view";

// Face coordinates: right, up, and outward normal in cube space.
export function faceOrientation(face: Face): THREE.Quaternion {
  const normal = new THREE.Vector3(...normals[face]);
  const up = new THREE.Vector3(0, 1, 0);
  if (face === "Top") up.set(0, 0, -1);
  if (face === "Bottom") up.set(0, 0, 1);
  const right = up.clone().cross(normal);
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(right, up, normal),
  );
}

export function guessFrame(rotation: THREE.Quaternion) {
  const towardCamera = new THREE.Vector3(0, 0, 1).applyQuaternion(
    rotation.clone().invert(),
  );
  const face = nearestFace(towardCamera.toArray());
  const relative = rotation.clone().multiply(faceOrientation(face));
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(relative);
  const turn =
    ((Math.round(Math.atan2(up.x, up.y) / (Math.PI / 2)) % 4) + 4) % 4;
  return { face, turn };
}

export function dragRotation(dx: number, dy: number): THREE.Quaternion {
  const axis = new THREE.Vector3(dy, dx, 0);
  const distance = axis.length();
  return distance
    ? new THREE.Quaternion().setFromAxisAngle(
        axis.normalize(),
        distance * 0.008,
      )
    : new THREE.Quaternion();
}

export function twistDelta(before: number, after: number): number {
  return Math.atan2(Math.sin(after - before), Math.cos(after - before));
}
