import * as THREE from "three";
import { faces } from "../puzzle";
import { normals } from "../view";
import { clueDots, letterLayout, letterStyles } from "../letter-art";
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
    for (const key of new Set([
      ...yellow.keys(),
      ...correct.keys(),
      ...(previous?.yellow.keys() ?? []),
    ])) {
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
      if (!green && !yellow.has(key)) continue;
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
          const style = letterStyles[isGreen ? "green" : "yellow"];
          ctx.shadowColor = style.glow;
          ctx.shadowBlur = style.blur;
          ctx.fillStyle = style.ink;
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
            [size * clueDots.horizontal, 0, horizontal],
            [0, size * clueDots.vertical, vertical],
          ] as const) {
            if (!enabled) continue;
            ctx.beginPath();
            ctx.arc(
              x + dx,
              y + dy,
              Math.max(3, size * clueDots.radius),
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
        }
        const texture = new THREE.CanvasTexture(canvas);
        function renderLetters() {
          ctx.clearRect(0, 0, 256, 256);
          for (const glyph of letterLayout(
            correct.get(key),
            green && !showMixed ? [] : relevantYellow,
          ))
            paint(glyph.letter, glyph.x, glyph.y, glyph.size, glyph.green);
          ctx.globalAlpha = 1;
          texture.needsUpdate = true;
        }
        renderLetters();
        const glyph = new THREE.Mesh(
          new THREE.PlaneGeometry(0.78, 0.78),
          new THREE.MeshBasicMaterial({ map: texture, transparent: true }),
        );
        glyph.position.copy(line.position).addScaledVector(normal, 0.471);
        glyph.userData.basePosition = glyph.position.clone();
        glyph.quaternion.copy(faceOrientation(face));
        blockFeedback.add(glyph);
        glyphs.set(key, [...(glyphs.get(key) ?? []), glyph]);
      }
    }
  }
  return { reveal, glyphs };
}
