import * as THREE from "three";
import { faces } from "../puzzle";
import { normals, feedbackPosition } from "../view";
import { faceOrientation } from "../rotation";
import { feedbackChanged, type FeedbackModel } from "./feedback-model";
export function createFeedbackRenderer(
  cube: THREE.Group,
  edges: THREE.EdgesGeometry,
  blockLines: Map<string, THREE.LineSegments>,
) {
  const solvedLetters = new THREE.Group();
  cube.add(solvedLetters);
  const glyphs = new Map<string, THREE.Mesh[]>();
  function disposeFeedback(group: THREE.Object3D) {
    group.removeFromParent();
    group.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          (child.material as THREE.MeshBasicMaterial).map?.dispose();
        }
        (child.material as THREE.Material).dispose();
      }
    });
  }
  function reveal(
    current: FeedbackModel,
    showMixed: boolean,
    previous?: FeedbackModel,
  ) {
    if (!previous) {
      for (const child of [...solvedLetters.children]) disposeFeedback(child);
      glyphs.clear();
    }
    const { correct, yellow, axes, faceYellow } = current;
    for (const key of new Set([...yellow.keys(), ...correct.keys()])) {
      const green = correct.has(key);
      const color = green ? "#57ff8b" : "#ffda57",
        line = blockLines.get(key)!;
      const changed = !!previous && feedbackChanged(key, current, previous);
      if (previous && !changed) continue;
      const existing = solvedLetters.children.find(
        (child) => child.userData.cellKey === key,
      );
      if (existing) disposeFeedback(existing);
      glyphs.delete(key);
      const blockFeedback = new THREE.Group();
      blockFeedback.userData.cellKey = key;
      solvedLetters.add(blockFeedback);
      for (const scale of [1, 1.025, 1.055]) {
        const halo = new THREE.LineSegments(
          edges,
          new THREE.LineBasicMaterial({
            color,
            transparent: true,
            opacity: scale === 1 ? 1 : 0.18,
          }),
        );
        halo.position.copy(line.position);
        halo.scale.setScalar(scale);
        blockFeedback.add(halo);
      }
      for (const face of faces) {
        const normal = new THREE.Vector3(...normals[face]);
        if (line.position.dot(normal) !== 2) continue;
        const relevantYellow = faceYellow.get(face)!.get(key) ?? [];
        if (!green && !relevantYellow.length) continue;
        const values = green ? [correct.get(key)!] : relevantYellow;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 256;
        const ctx = canvas.getContext("2d")!;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        function paint(
          letter: string,
          x: number,
          y: number,
          size: number,
          isGreen: boolean,
        ) {
          ctx.font = `${isGreen || size > 100 ? "bold" : "normal"} ${size}px Arial`;
          ctx.shadowColor = isGreen ? "#57ff8b" : "#ffda57";
          ctx.shadowBlur = isGreen ? 24 : 12;
          ctx.fillStyle = isGreen ? "#c5ffda" : "#fff0b0";
          ctx.fillText(letter, x, y);
          if (isGreen) return;
          let horizontal = false,
            vertical = false;
          for (const axis of axes.get(`${key}:${letter}`) ?? []) {
            const vector = new THREE.Vector3(
              axis === 0 ? 1 : 0,
              axis === 1 ? -1 : 0,
              axis === 2 ? -1 : 0,
            ).applyQuaternion(faceOrientation(face).invert());
            horizontal ||= Math.abs(vector.x) > 0.5;
            vertical ||= Math.abs(vector.y) > 0.5;
          }
          ctx.fillStyle = "#ffda57";
          for (const [dx, dy, enabled] of [
            [size * 0.39, 0, horizontal],
            [0, size * 0.52, vertical],
          ] as const) {
            if (!enabled) continue;
            ctx.beginPath();
            ctx.arc(x + dx, y + dy, Math.max(3, size * 0.045), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        const mixed = green && showMixed && relevantYellow.length > 0;
        const texture = new THREE.CanvasTexture(canvas);
        function renderLetters() {
          ctx.clearRect(0, 0, 256, 256);
          const render = (
            letter: string,
            i: number,
            list: string[],
            isGreen: boolean,
            corners = false,
          ) => {
            const [x, y] = feedbackPosition(list.length, i, corners);
            paint(
              letter,
              x,
              y,
              corners ? 60 : mixed ? 152 : list.length > 1 ? 96 : 192,
              isGreen,
            );
          };
          values.forEach((letter, i) => render(letter, i, values, green));
          if (mixed)
            relevantYellow.forEach((letter, i, list) =>
              render(letter, i, list, false, true),
            );
          ctx.globalAlpha = 1;
          texture.needsUpdate = true;
        }
        renderLetters();
        const glyph = new THREE.Mesh(
          new THREE.PlaneGeometry(0.78, 0.78),
          new THREE.MeshBasicMaterial({ map: texture, transparent: true }),
        );
        glyph.position.copy(line.position).addScaledVector(normal, 0.471);
        glyph.userData.baseY = glyph.position.y;
        glyph.quaternion.copy(faceOrientation(face));
        blockFeedback.add(glyph);
        glyphs.set(key, [...(glyphs.get(key) ?? []), glyph]);
      }
    }
  }
  return { reveal, glyphs };
}
