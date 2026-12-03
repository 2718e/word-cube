import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { editGuess, faces, puzzle } from "./puzzle";
import { nearestFace, normals, type Face } from "./view";

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
<header><button id="menu" aria-label="Open menu" aria-haspopup="dialog">☰</button><span class="brand">word<span>cube</span></span><button id="clear" disabled>Clear</button></header>
<main><section class="stage" aria-label="Puzzle cube"><nav class="faces" aria-label="Choose cube face">${faces.map((f) => `<button data-face="${f}" aria-label="View ${f.toLowerCase()} face">${f}</button>`).join("")}</nav><div id="cube" aria-label="Drag to rotate the hollow cube"></div></section>
<div class="keyboard" aria-label="On-screen keyboard">${["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((row, i) => `<div class="key-row">${i === 2 ? '<button class="wide" disabled aria-label="Submit guess, coming soon">Enter</button>' : ""}${[...row].map((k) => `<button data-key="${k}">${k}</button>`).join("")}${i === 2 ? '<button class="wide" data-key="Backspace" aria-label="Delete letter">⌫</button>' : ""}</div>`).join("")}</div><span id="draft-status" class="sr-only" role="status"></span></main>
<dialog><h1>Word cube</h1><p>${puzzle.name} · Puzzle 001</p><p>Drag to rotate, or choose a face. Start typing to align your word with the nearest face. Clear the word to rotate again.</p><p>Guess checking is coming next.</p><button id="reset">Reset view</button><p id="offline-status">Offline support available after installation.</p><button id="close-menu">Close</button></dialog>`;
const dialog = document.querySelector("dialog")!;
const clear = document.querySelector<HTMLButtonElement>("#clear")!;
const faceButtons = [
  ...document.querySelectorAll<HTMLButtonElement>("[data-face]"),
];
let draft = "";
let displayDraft: (word: string, starting: boolean) => void = () => {};
function input(key: string) {
  const next = key === "Escape" ? "" : editGuess(draft, key);
  if (next === draft) return;
  const starting = !draft && !!next;
  draft = next;
  clear.disabled = !draft;
  faceButtons.forEach((b) => {
    b.disabled = !!draft;
  });
  document.querySelector("#draft-status")!.textContent = draft
    ? `Current word: ${draft}. Rotation locked.`
    : "Word cleared. Rotation unlocked.";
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
  if (e.key === "Backspace" || e.key === "Escape" || /^[a-z]$/i.test(e.key)) {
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
  camera.position.set(9, 7, 11);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableZoom = false;
  const geometry = new THREE.BoxGeometry(0.93, 0.93, 0.93);
  const material = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const mesh = new THREE.InstancedMesh(geometry, material, puzzle.cells.length);
  const edges = new THREE.EdgesGeometry(geometry);
  const wire = new THREE.LineBasicMaterial({ color: 0xe6e6e6 });
  const matrix = new THREE.Matrix4();
  puzzle.cells.forEach(({ position: [x, y, z] }, i) => {
    matrix.makeTranslation(x - 2, 2 - y, 2 - z);
    mesh.setMatrixAt(i, matrix);
    const line = new THREE.LineSegments(edges, wire);
    line.position.set(x - 2, 2 - y, 2 - z);
    scene.add(line);
  });
  scene.add(mesh);
  const letters = new THREE.Group();
  scene.add(letters);
  const blue = new THREE.LineBasicMaterial({
    color: 0x22aaff,
    transparent: true,
  });
  const tileGeometry = new THREE.BoxGeometry(0.86, 0.86, 0.12);
  const tileEdges = new THREE.EdgesGeometry(tileGeometry);
  const tileMaterial = new THREE.MeshBasicMaterial({ color: 0x001326 });
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeFace: Face = "Front";
  let transition:
    | {
        from: THREE.Quaternion;
        to: THREE.Quaternion;
        start: number;
        duration: number;
      }
    | undefined;
  let frame = 0;
  const radius = 16;
  function orientation(face: Face) {
    const normal = new THREE.Vector3(...normals[face]);
    // A tiny offset avoids a singular lookAt at the poles.
    const eye = normal.clone().multiplyScalar(radius);
    if (Math.abs(normal.y) === 1) eye.z = 0.001;
    return new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().lookAt(
        eye,
        new THREE.Vector3(),
        new THREE.Vector3(0, 1, 0),
      ),
    );
  }
  function draw() {
    renderer.render(scene, camera);
  }
  function tick(now: number) {
    frame = 0;
    if (transition) {
      const t = Math.min(1, (now - transition.start) / transition.duration);
      camera.quaternion.slerpQuaternions(
        transition.from,
        transition.to,
        t * t * (3 - 2 * t),
      );
      camera.position.set(0, 0, radius).applyQuaternion(camera.quaternion);
      if (t === 1) {
        transition = undefined;
        controls.update();
        controls.enabled = !draft;
      }
    }
    if (draft && !reduceMotion.matches)
      blue.opacity = 0.72 + 0.28 * Math.sin(now * 0.004);
    draw();
    if (transition || (draft && !reduceMotion.matches))
      frame = requestAnimationFrame(tick);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function align(face: Face, duration: number) {
    activeFace = face;
    faceButtons.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.face === face)),
    );
    transition = {
      from: camera.quaternion.clone(),
      to: orientation(face),
      start: performance.now(),
      duration: reduceMotion.matches ? 1 : duration,
    };
    controls.enabled = false;
    schedule();
  }
  function disposeLetters() {
    for (const child of [...letters.children]) {
      letters.remove(child);
      if (child instanceof THREE.Sprite) {
        child.material.map?.dispose();
        child.material.dispose();
      }
    }
  }
  displayDraft = (word, starting) => {
    if (starting) {
      activeFace = nearestFace(camera.position.toArray());
      align(activeFace, 420);
    }
    controls.enabled = !word && !transition;
    disposeLetters();
    letters.quaternion.copy(orientation(activeFace));
    letters.position.copy(
      new THREE.Vector3(...normals[activeFace]).multiplyScalar(2.64),
    );
    [...word].forEach((letter, i) => {
      const block = new THREE.Mesh(tileGeometry, tileMaterial);
      block.position.set(i - 2, 2, 0);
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
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: texture, depthTest: true }),
      );
      sprite.position.set(i - 2, 2, 0.09);
      sprite.scale.set(0.78, 0.78, 1);
      letters.add(sprite);
    });
    schedule();
  };
  controls.addEventListener("change", () => {
    if (!transition && !draft)
      faceButtons.forEach((b) => b.setAttribute("aria-pressed", "false"));
    schedule();
  });
  controls.addEventListener("start", () => {
    if (transition && !draft) {
      transition = undefined;
      controls.enabled = true;
    }
  });
  faceButtons.forEach((b) =>
    b.addEventListener("click", () => {
      if (!draft) align(b.dataset.face as Face, 220);
    }),
  );
  document.querySelector("#reset")!.addEventListener("click", () => {
    input("Escape");
    align("Front", 250);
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
