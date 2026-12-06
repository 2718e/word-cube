import { completionShape } from "./word-particles";
import * as THREE from "three";
import type { Puzzle } from "../puzzle";
import {
  cellKey,
  type PuzzleEvaluator,
  type Guess,
  type Direction,
  type Slot,
} from "../guesses";
import { guessFrame } from "../rotation";
import { forwardSlots } from "../guess-selection";
import type { Face } from "../view";
import { deriveFeedback } from "./feedback-model";
import { createFeedbackRenderer } from "./feedback-renderer";
import { createDraftRenderer } from "./draft-renderer";
import { createMarkers } from "./markers";
import { createAnimation } from "./animation";
import { bindInteraction } from "./interaction";
export function createCube(
  host: HTMLDivElement,
  puzzle: Puzzle,
  evaluator: PuzzleEvaluator,
  options: {
    onSelection: (slots: Slot[]) => void;
    onHistory: (slot: Slot) => void;
    onCell: (key: string, face: Face) => HTMLElement;
  },
) {
  const { faceSlots } = evaluator;
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, 16);
  const cube = new THREE.Group();
  scene.add(cube);
  cube.quaternion.setFromEuler(new THREE.Euler(0.45, -0.6, 0));
  const geometry = new THREE.BoxGeometry(0.93, 0.93, 0.93);
  const material = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const mesh = new THREE.InstancedMesh(geometry, material, puzzle.cells.length);
  const edges = new THREE.EdgesGeometry(geometry);
  const wire = new THREE.LineBasicMaterial({ color: 0xe6e6e6 });
  const matrix = new THREE.Matrix4();
  const blockLines = new Map<string, THREE.LineSegments>();
  puzzle.cells.forEach(({ position: [x, y, z] }, i) => {
    matrix.makeTranslation(x - 2, 2 - y, 2 - z);
    mesh.setMatrixAt(i, matrix);
    const line = new THREE.LineSegments(edges, wire);
    line.position.set(x - 2, 2 - y, 2 - z);
    cube.add(line);
    blockLines.set(cellKey([x, y, z]), line);
  });
  cube.add(mesh);

  let guesses: Guess[] = [];
  let draft = "";
  let direction: Direction = "horizontal";
  const showMixed = true;
  const activeRotation = cube.quaternion.clone();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const feedback = createFeedbackRenderer(cube, edges, blockLines);
  const markers = createMarkers(cube, camera, mesh, reduceMotion, evaluator);
  const currentFrame = () =>
    guessFrame(draft ? activeRotation : cube.quaternion);
  const currentSlots = () =>
    forwardSlots(
      puzzle.slots as Slot[],
      draft ? activeRotation : cube.quaternion,
      direction,
    );
  const animation = createAnimation({
    shapeForSlot: (slot) => completionShape(puzzle, slot),
    cube,
    camera,
    blockLines,
    glyphs: feedback.glyphs,
    reduceMotion,
    update(now, delta) {
      markers.update(currentSlots(), guesses, delta);
      options.onSelection(currentSlots());
      if (draft && !reduceMotion.matches) draftRenderer.pulse(now);
    },
    draw: () => renderer.render(scene, camera),
    needsFrame: () =>
      markers.isAnimating() || (!!draft && !reduceMotion.matches),
  });
  const { schedule } = animation;
  const draftRenderer = createDraftRenderer(
    cube,
    evaluator,
    schedule,
    animation.transition,
  );
  const interaction = bindInteraction({
    canvas: renderer.domElement,
    cube,
    camera,
    mesh,
    puzzle,
    markers: markers.markers,
    schedule,
    onHistory: options.onHistory,
    onCell: options.onCell,
  });
  const resize = new ResizeObserver(() => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // Let the extreme diagonal corners extend just beyond narrow viewports.
    camera.fov = THREE.MathUtils.radToDeg(
      2 *
        Math.atan(
          Math.tan(THREE.MathUtils.degToRad(27) / 2) /
            Math.min(1, camera.aspect),
        ),
    );
    camera.updateProjectionMatrix();
    schedule();
  });
  resize.observe(host);

  function setGuesses(next: Guess[], previous?: Guess[]) {
    guesses = next;
    animation.finishTransitions();
    feedback.reveal(
      deriveFeedback(guesses, evaluator),
      showMixed,
      previous ? deriveFeedback(previous, evaluator) : undefined,
    );
    schedule();
  }
  return {
    setDraft(word: string, nextDirection: Direction, starting: boolean) {
      draft = word;
      direction = nextDirection;
      if (starting) activeRotation.copy(cube.quaternion);
      draftRenderer.display(draft, currentSlots());
    },
    selectedSlots: currentSlots,
    setGuesses,
    applyGuess(next: Guess[], previous: Guess[], completed: Slot[]) {
      setGuesses(next, previous);
      draftRenderer.fade();
      animation.celebrate(completed);
    },
    celebratePuzzle: animation.celebratePuzzle,
    celebrateWords() {
      const visible = new Set(
        faceSlots(currentFrame().face, "horizontal", currentFrame().turn)
          .concat(
            faceSlots(currentFrame().face, "vertical", currentFrame().turn),
          )
          .map(evaluator.slotKey),
      );
      animation.celebrate(
        evaluator
          .completedSlots(guesses)
          .filter((slot) => visible.has(evaluator.slotKey(slot))),
      );
    },
    setAnimationDuration: animation.setDuration,
    resetView() {
      animation.reset();
      cube.quaternion.identity();
      schedule();
    },
    reset() {
      animation.reset();
    },
    dispose() {
      resize.disconnect();
      interaction.dispose();
      animation.dispose();
      draftRenderer.dispose();
      // Shared geometry/materials/textures are released once, after all effects finish.
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>();
      scene.traverse((object) => {
        if (!(
          object instanceof THREE.Mesh ||
          object instanceof THREE.Line ||
          object instanceof THREE.Points
        ))
          return;
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material]) {
          materials.add(material);
          if ("map" in material && material.map instanceof THREE.Texture)
            textures.add(material.map);
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      textures.forEach((texture) => texture.dispose());
      mesh.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
export type Cube = ReturnType<typeof createCube>;
