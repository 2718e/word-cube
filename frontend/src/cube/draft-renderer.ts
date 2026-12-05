import * as THREE from "three";
import { faceOrientation, type guessFrame } from "../rotation";
import { type PuzzleEvaluator, type Direction } from "../guesses";
import { normals } from "../view";
import { letterStyles } from "../letter-art";
import { isValidWord } from "../words";
import type { createAnimation } from "./animation";
export function createDraftRenderer(
  cube: THREE.Group,
  evaluator: PuzzleEvaluator,
  schedule: () => void,
  transition: ReturnType<typeof createAnimation>["transition"],
) {
  const { faceSlots } = evaluator;
  const letters = new THREE.Group();
  cube.add(letters);
  const blue = new THREE.LineBasicMaterial({
    color: 0x22aaff,
    transparent: true,
  });
  const tileGeometry = new THREE.BoxGeometry(0.86, 0.86, 0.12);
  const tileEdges = new THREE.EdgesGeometry(tileGeometry);
  const tileMaterial = new THREE.MeshBasicMaterial({ color: 0x001326 });
  function disposeLetters() {
    for (const child of [...letters.children]) {
      letters.remove(child);
      if (child instanceof THREE.Mesh && child.geometry !== tileGeometry) {
        child.geometry.dispose();
        (child.material as THREE.MeshBasicMaterial).map?.dispose();
        (child.material as THREE.MeshBasicMaterial).dispose();
      }
    }
  }
  function display(
    word: string,
    activeFrame: ReturnType<typeof guessFrame>,
    direction: Direction,
  ) {
    disposeLetters();
    const invalid = word.length === 5 && !isValidWord(word);
    blue.color.set(invalid ? 0xd94b4b : 0x22aaff);
    const { face, turn } = activeFrame;
    letters.quaternion
      .copy(faceOrientation(face))
      .multiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 0, 1),
          (turn * Math.PI) / 2,
        ),
      );
    letters.position.copy(
      new THREE.Vector3(...normals[face]).multiplyScalar(2.53),
    );
    for (const slot of faceSlots(face, direction, turn)) {
      [...word].forEach((letter, i) => {
        const block = new THREE.Mesh(tileGeometry, tileMaterial);
        const position = slot.cells[i];
        block.position
          .set(position[0] - 2, 2 - position[1], 2 - position[2])
          .sub(letters.position)
          .applyQuaternion(letters.quaternion.clone().invert());
        block.position.z = 0;
        letters.add(block);
        const outline = new THREE.LineSegments(tileEdges, blue);
        outline.position.copy(block.position);
        letters.add(outline);
        const canvas = document.createElement("canvas");
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = invalid ? "#e26868" : letterStyles.blue.ink;
        ctx.shadowColor = invalid ? "#c42828" : letterStyles.blue.glow;
        ctx.shadowBlur = letterStyles.blue.blur;
        ctx.font = "bold 88px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(letter, 64, 68);
        const texture = new THREE.CanvasTexture(canvas);
        const glyph = new THREE.Mesh(
          new THREE.PlaneGeometry(0.78, 0.78),
          new THREE.MeshBasicMaterial({ map: texture, transparent: true }),
        );
        glyph.position.copy(block.position);
        glyph.position.z = 0.069;
        // Input lanes rotate to the screen, but letters must match solved glyphs.
        glyph.quaternion
          .copy(letters.quaternion)
          .invert()
          .multiply(faceOrientation(face));
        letters.add(glyph);
      });
    }
    schedule();
  }
  function fadeDraft() {
    if (!letters.children.length) return;
    const fading = new THREE.Group();
    fading.position.copy(letters.position);
    fading.quaternion.copy(letters.quaternion);
    for (const child of [...letters.children]) {
      const object = child as THREE.Mesh<
        THREE.BufferGeometry,
        THREE.MeshBasicMaterial
      >;
      const originalMaterial = object.material;
      object.material = originalMaterial.clone();
      if (object.geometry !== tileGeometry && object.geometry !== tileEdges)
        originalMaterial.dispose();
      object.material.transparent = true;
      object.material.depthWrite = false;
      fading.add(object);
    }
    cube.add(fading);
    const opacities = fading.children.map(
      (child) =>
        (child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>)
          .material.opacity,
    );
    transition(
      (progress) => {
        fading.children.forEach((child, i) => {
          (
            child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
          ).material.opacity = opacities[i] * (1 - progress);
        });
      },
      () => {
        cube.remove(fading);
        for (const child of fading.children) {
          const object = child as THREE.Mesh<
            THREE.BufferGeometry,
            THREE.MeshBasicMaterial
          >;
          if (
            object.geometry !== tileGeometry &&
            object.geometry !== tileEdges
          ) {
            object.geometry.dispose();
            object.material.map?.dispose();
          }
          object.material.dispose();
        }
      },
    );
  }
  return {
    display,
    fade: fadeDraft,
    dispose() {
      disposeLetters();
      letters.removeFromParent();
      tileGeometry.dispose();
      tileEdges.dispose();
      tileMaterial.dispose();
      blue.dispose();
    },
    pulse(now: number) {
      blue.opacity = 0.72 + 0.28 * Math.sin(now * 0.004);
    },
  };
}
