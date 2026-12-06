import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";
import { createDraftRenderer } from "./draft-renderer";
import { faceSlots, createPuzzleEvaluator } from "../guesses";
import { faceOrientation } from "../rotation";
import { faces, puzzle } from "../puzzle";

afterEach(() => vi.unstubAllGlobals());
it("keeps draft glyphs aligned with solved letters on every face and quarter turn", () => {
  vi.stubGlobal("document", {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({ fillText: vi.fn() }),
    }),
  });
  for (const face of faces)
    for (let turn = 0; turn < 4; turn++) {
      const cube = new THREE.Group();
      const renderer = createDraftRenderer(
        cube,
        createPuzzleEvaluator(puzzle),
        vi.fn(),
        vi.fn(),
      );
      renderer.display("A", faceSlots(face, "horizontal", turn));
      cube.updateMatrixWorld(true);
      const group = cube.children[0];
      const glyphs = group.children.filter(
        (child) =>
          child instanceof THREE.Mesh &&
          child.geometry instanceof THREE.PlaneGeometry &&
          child
            .getWorldQuaternion(new THREE.Quaternion())
            .angleTo(faceOrientation(face)) < 1e-7,
      );
      expect(glyphs).toHaveLength(3);
      for (const glyph of glyphs)
        expect(
          glyph
            .getWorldQuaternion(new THREE.Quaternion())
            .angleTo(faceOrientation(face)),
        ).toBeLessThan(1e-7);
      renderer.dispose();
      expect(cube.children).toHaveLength(0);
    }
});

it("uses valid draft styling for theme words outside the dictionary", () => {
  const context = { fillText: vi.fn(), fillStyle: "" };
  vi.stubGlobal("document", {
    createElement: () => ({ getContext: () => context }),
  });
  const themed = structuredClone(puzzle);
  themed.theme = {
    title: "Test",
    words: ["ZZZZZ"],
    titleStyle: { pattern: "solid", colors: ["#ff8000"] },
    celebrationShape: "star",
  };
  const cube = new THREE.Group();
  const renderer = createDraftRenderer(
    cube,
    createPuzzleEvaluator(themed),
    vi.fn(),
    vi.fn(),
  );
  renderer.display("ZZZZZ", faceSlots("Front"));
  expect(context.fillStyle).not.toBe("#e26868");
  renderer.display("QQQQQ", faceSlots("Front"));
  expect(context.fillStyle).toBe("#e26868");
  renderer.dispose();
});
