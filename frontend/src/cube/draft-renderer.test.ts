import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";
import { createDraftRenderer } from "./draft-renderer";
import { createPuzzleEvaluator } from "../guesses";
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
      renderer.display("A", { face, turn }, "horizontal");
      cube.updateMatrixWorld(true);
      const group = cube.children[0];
      const glyphs = group.children.filter(
        (child) =>
          child instanceof THREE.Mesh &&
          child.geometry instanceof THREE.PlaneGeometry,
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
