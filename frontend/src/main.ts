import "./style.css";
import * as THREE from "three";
import {
  dragRotation,
  faceOrientation,
  guessFrame,
  twistDelta,
} from "./rotation";
import { editGuess, faces, puzzle } from "./puzzle";
import {
  cellKey,
  correctCells,
  faceSlots,
  parseGuesses,
  storageKey,
  type Guess,
  type Direction,
} from "./guesses";
import { normals } from "./view";

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
<header><button id="menu" aria-label="Open menu" aria-haspopup="dialog">☰</button><span class="brand">word<span>cube</span></span><button id="direction" aria-label="Guess direction: horizontal. Switch to vertical">↔ Horizontal</button><button id="clear" disabled>Clear</button></header>
<main><section class="stage" aria-label="Puzzle cube"><div id="cube" aria-label="Drag to rotate the hollow cube"></div></section>
<div class="keyboard" aria-label="On-screen keyboard">${["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((row, i) => `<div class="key-row">${i === 2 ? '<button class="wide" id="submit" data-key="Enter" disabled aria-label="Submit guess">Enter</button>' : ""}${[...row].map((k) => `<button data-key="${k}">${k}</button>`).join("")}${i === 2 ? '<button class="wide" data-key="Backspace" aria-label="Delete letter">⌫</button>' : ""}</div>`).join("")}</div><span id="draft-status" class="sr-only" role="status"></span></main>
<dialog><h1>Word cube</h1><p>${puzzle.name} · Puzzle 001</p><p>Drag to rotate the cube. Twist with two fingers to rotate it in the screen plane. Blue edge notches show where words start.</p><p>Start typing to anchor a guess to the nearest face and orientation. Rotation stays available. Use the direction button to switch between three horizontal rows and three vertical columns, even while typing. Enter applies your word to those slots. Correct positions glow green and remain revealed on shared blocks. Submitted guesses are saved in this browser.</p><button id="reset">Reset view</button><p id="offline-status">Offline support available after installation.</p><button id="close-menu">Close</button></dialog>`;
const dialog = document.querySelector("dialog")!;
const clear = document.querySelector<HTMLButtonElement>("#clear")!;
let direction: Direction = "horizontal";
const directionButton =
  document.querySelector<HTMLButtonElement>("#direction")!;
let guesses: Guess[] = [];
try {
  guesses = parseGuesses(localStorage.getItem(storageKey));
} catch {
  /* Storage may be unavailable. */
}
let draft = "";
let submitGuess: () => void = () => {};
const submit = document.querySelector<HTMLButtonElement>("#submit")!;
let displayDraft: (word: string, starting: boolean) => void = () => {};
function input(key: string) {
  if (key === "Enter") {
    if (draft.length === 5) submitGuess();
    return;
  }
  const next = key === "Escape" ? "" : editGuess(draft, key);
  if (next === draft) return;
  const starting = !draft && !!next;
  draft = next;
  clear.disabled = !draft;
  submit.disabled = draft.length !== 5;
  document.querySelector("#draft-status")!.textContent = draft
    ? `Current word: ${draft}. Direction: ${direction}.`
    : "Word cleared.";
  displayDraft(draft, starting);
}
document
  .querySelectorAll<HTMLButtonElement>("[data-key]")
  .forEach((b) => b.addEventListener("click", () => input(b.dataset.key!)));
clear.addEventListener("click", () => input("Escape"));
window.addEventListener("keydown", (e) => {
  if (
    dialog.open ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    (e.target instanceof HTMLButtonElement &&
      (e.key === "Enter" || e.key === " "))
  )
    return;
  if (
    e.key === "Enter" ||
    e.key === "Backspace" ||
    e.key === "Escape" ||
    /^[a-z]$/i.test(e.key)
  ) {
    e.preventDefault();
    input(e.key);
  }
});
document
  .querySelector("#menu")!
  .addEventListener("click", () => dialog.showModal());
document
  .querySelector("#close-menu")!
  .addEventListener("click", () => dialog.close());
const host = document.querySelector<HTMLDivElement>("#cube")!;
try {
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
  const solvedLetters = new THREE.Group();
  cube.add(solvedLetters);
  const greenWire = new THREE.LineBasicMaterial({ color: 0x57ff8b });
  const haloWire = new THREE.LineBasicMaterial({
    color: 0x25e876,
    transparent: true,
    opacity: 0.18,
  });
  const solved = new Set<string>();
  function revealCorrect() {
    for (const [key, letter] of correctCells(guesses)) {
      if (solved.has(key)) continue;
      solved.add(key);
      const line = blockLines.get(key)!;
      line.material = greenWire;
      for (const scale of [1.025, 1.055]) {
        const halo = new THREE.LineSegments(edges, haloWire);
        halo.position.copy(line.position);
        halo.scale.setScalar(scale);
        solvedLetters.add(halo);
      }
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext("2d")!;
      ctx.font = "bold 88px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "#38ff80";
      ctx.shadowBlur = 12;
      ctx.strokeStyle = "#68ff9b";
      ctx.lineWidth = 2;
      ctx.strokeText(letter, 64, 68);
      ctx.fillStyle = "#c5ffda";
      ctx.fillText(letter, 64, 68);
      const material = new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(canvas),
        transparent: true,
      });
      for (const face of faces) {
        const normal = new THREE.Vector3(...normals[face]);
        // Only draw on the block's outer cube faces.
        if (line.position.dot(normal) !== 2) continue;
        const glyph = new THREE.Mesh(
          new THREE.PlaneGeometry(0.78, 0.78),
          material,
        );
        glyph.position.copy(line.position).addScaledVector(normal, 0.471);
        glyph.quaternion.copy(faceOrientation(face));
        solvedLetters.add(glyph);
      }
    }
  }
  // Start markers belong to each face, so they turn and occlude with the cube.
  const markerGeometry = new THREE.PlaneGeometry(0.94, 0.94);
  const markerMaterials = new Map<string, THREE.MeshBasicMaterial>();
  function markerMaterial(horizontal: boolean, vertical: boolean) {
    const key = `${horizontal}:${vertical}`;
    if (markerMaterials.has(key)) return markerMaterials.get(key)!;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.strokeStyle = "#53c6ff";
    ctx.shadowColor = "#009dff";
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    function edge() {
      ctx.beginPath();
      ctx.moveTo(12, 12);
      ctx.lineTo(12, 108);
      ctx.lineTo(30, 128);
      ctx.lineTo(12, 148);
      ctx.lineTo(12, 244);
      ctx.stroke();
      ctx.stroke();
    }
    if (horizontal) edge();
    if (vertical) {
      ctx.save();
      ctx.translate(256, 0);
      ctx.rotate(Math.PI / 2);
      edge();
      ctx.restore();
    }
    const material = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    });
    markerMaterials.set(key, material);
    return material;
  }
  for (const face of faces) {
    const markers = new THREE.Group();
    markers.quaternion.copy(faceOrientation(face));
    markers.position.copy(
      new THREE.Vector3(...normals[face]).multiplyScalar(2.478),
    );
    for (const row of [0, 2, 4])
      for (const column of [0, 2, 4]) {
        if (row !== 0 && column !== 0) continue;
        const marker = new THREE.Mesh(
          markerGeometry,
          markerMaterial(column === 0, row === 0),
        );
        marker.position.set(column - 2, 2 - row, 0);
        markers.add(marker);
      }
    cube.add(markers);
  }
  const letters = new THREE.Group();
  cube.add(letters);
  const blue = new THREE.LineBasicMaterial({
    color: 0x22aaff,
    transparent: true,
  });
  const tileGeometry = new THREE.BoxGeometry(0.86, 0.86, 0.12);
  const tileEdges = new THREE.EdgesGeometry(tileGeometry);
  const tileMaterial = new THREE.MeshBasicMaterial({ color: 0x001326 });
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeFrame = { face: "Front" as (typeof faces)[number], turn: 0 };
  let frame = 0;
  function draw() {
    renderer.render(scene, camera);
  }
  function tick(now: number) {
    frame = 0;
    if (draft && !reduceMotion.matches)
      blue.opacity = 0.72 + 0.28 * Math.sin(now * 0.004);
    draw();
    if (draft && !reduceMotion.matches) frame = requestAnimationFrame(tick);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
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
  displayDraft = (word, starting) => {
    if (starting) activeFrame = guessFrame(cube.quaternion);
    disposeLetters();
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
    for (const row of [0, 2, 4]) {
      [...word].forEach((letter, i) => {
        const block = new THREE.Mesh(tileGeometry, tileMaterial);
        block.position.set(
          direction === "horizontal" ? i - 2 : row - 2,
          direction === "horizontal" ? 2 - row : 2 - i,
          0,
        );
        letters.add(block);
        const outline = new THREE.LineSegments(tileEdges, blue);
        outline.position.copy(block.position);
        letters.add(outline);
        const canvas = document.createElement("canvas");
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#55c8ff";
        ctx.shadowColor = "#008cff";
        ctx.shadowBlur = 14;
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
        letters.add(glyph);
      });
    }
    schedule();
  };
  submitGuess = () => {
    guesses.push({
      word: draft,
      slots: faceSlots(activeFrame.face, direction, activeFrame.turn),
    });
    let saved = true;
    try {
      localStorage.setItem(storageKey, JSON.stringify(guesses));
    } catch {
      saved = false;
    }
    revealCorrect();
    input("Escape");
    document.querySelector("#draft-status")!.textContent = saved
      ? "Guess applied to three slots and saved."
      : "Guess applied. Browser storage is unavailable; progress will not survive refresh.";
    schedule();
  };
  revealCorrect();
  directionButton.addEventListener("click", () => {
    direction = direction === "horizontal" ? "vertical" : "horizontal";
    directionButton.textContent =
      direction === "horizontal" ? "↔ Horizontal" : "↕ Vertical";
    directionButton.setAttribute(
      "aria-label",
      `Guess direction: ${direction}. Switch to ${direction === "horizontal" ? "vertical" : "horizontal"}`,
    );
    displayDraft(draft, false);
    document.querySelector("#draft-status")!.textContent =
      `Direction: ${direction}${draft ? `. Current word: ${draft}` : ""}.`;
  });
  const pointers = new Map<number, THREE.Vector2>();
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(
      event.pointerId,
      new THREE.Vector2(event.clientX, event.clientY),
    );
  });
  canvas.addEventListener("pointermove", (event) => {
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
  });
  for (const name of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    canvas.addEventListener(name, (event) => pointers.delete(event.pointerId));
  document.querySelector("#reset")!.addEventListener("click", () => {
    cube.quaternion.identity();
    schedule();
    dialog.close();
  });
  const resize = new ResizeObserver(() => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // Keep the whole cube inside narrow portrait viewports.
    camera.fov = THREE.MathUtils.radToDeg(
      2 *
        Math.atan(
          Math.tan(THREE.MathUtils.degToRad(34) / 2) /
            Math.min(1, camera.aspect),
        ),
    );
    camera.updateProjectionMatrix();
    schedule();
  });
  resize.observe(host);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else schedule();
  });
  reduceMotion.addEventListener("change", () => schedule());
} catch {
  host.innerHTML =
    '<p class="fallback">3D rendering requires WebGL. Please try a compatible browser.</p>';
}
if ("serviceWorker" in navigator)
  void navigator.serviceWorker.ready.then(() => {
    document.querySelector("#offline-status")!.textContent =
      "Available offline";
  });
