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
  yellowCells,
  yellowFaceCells,
  yellowAxes,
  excludedLetters,
  completedSlots,
  missCount,
  slotHistory,
  slotKey,
  type Slot,
  faceSlots,
  parseGuesses,
  storageKey,
  type Guess,
  type Direction,
} from "./guesses";
import { isValidWord } from "./words";
import { normals, feedbackPosition } from "./view";

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
<header><button id="menu" aria-label="Open menu" aria-haspopup="dialog">☰</button><span class="brand">word<span>cube</span></span><button id="clear" disabled>Clear</button><button id="help" aria-label="Help" aria-haspopup="dialog"><span class="help-icon">?</span></button></header>
<main><section class="stage" aria-label="Puzzle cube"><div id="cube" aria-label="Drag to rotate the hollow cube"></div></section>
<div class="keyboard" aria-label="On-screen keyboard"><div class="keyboard-toolbar"><button id="direction" aria-label="Guess direction: horizontal. Switch to vertical">↔</button><button id="mixed-feedback" aria-label="Show misplaced letters around correct letters" aria-pressed="false"><span class="mix-icon" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></span></button><span id="misses" role="status">Misses: 0</span></div>${["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((row, i) => `<div class="key-row">${i === 2 ? '<button class="wide" id="submit" data-key="Enter" disabled aria-label="Submit guess">Enter</button>' : ""}${[...row].map((k) => `<button data-key="${k}">${k}</button>`).join("")}${i === 2 ? '<button class="wide" data-key="Backspace" aria-label="Delete letter">⌫</button>' : ""}</div>`).join("")}</div><span id="draft-status" class="sr-only" role="status"></span></main>
<dialog id="help-dialog"><button class="dialog-close" aria-label="Close help">×</button><h1>How to play</h1><p>Drag to rotate the cube. Twist with two fingers to rotate it in the screen plane. Blue triangles mark the start and reading direction of each word, as defined by the puzzle.</p><p>Type to anchor a guess to the nearest face. The glowing triangles show which three rows or columns receive your guess. Switch rows and columns with the direction button. Words can read in either direction on each lane.</p><p>Green letters are correct. Yellow letters belong elsewhere in that word. Each guess costs one miss unless it completes a new word. Hazy purple dots appear behind triangles for words with past guesses. Tap a dot to see its guess history. Tap a block face to enlarge its feedback and see up to eight yellow letters. Any subsequent interaction dismisses it.</p><p>Submitted guesses are saved in this browser.</p></dialog><dialog id="settings"><button class="dialog-close" aria-label="Close menu">×</button><h1>Word cube</h1><p>${puzzle.name} · Puzzle 001</p><label class="animation-setting" for="animation-speed">Animation duration <output id="animation-duration">0.6 s</output><input id="animation-speed" type="range" min="0.2" max="1.2" step="0.1" value="0.6"></label><button id="reset">Reset view</button><button id="reset-puzzle">Reset puzzle</button><p id="offline-status">Offline support available after installation.</p></dialog><dialog id="history"><button class="dialog-close" aria-label="Close history">×</button><h1>Guess history</h1><div id="history-rows"></div></dialog>`;
const dialog = document.querySelector<HTMLDialogElement>("#settings")!;
const historyDialog = document.querySelector<HTMLDialogElement>("#history")!;
const helpDialog = document.querySelector<HTMLDialogElement>("#help-dialog")!;
document
  .querySelector("#help")!
  .addEventListener("click", () => helpDialog.showModal());
document
  .querySelectorAll<HTMLButtonElement>(".dialog-close")
  .forEach((button) =>
    button.addEventListener("click", () => button.closest("dialog")!.close()),
  );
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
    if (isValidWord(draft)) submitGuess();
    return;
  }
  const next = key === "Escape" ? "" : editGuess(draft, key);
  if (next === draft) return;
  const starting = !draft && !!next;
  draft = next;
  clear.disabled = !draft;
  submit.disabled = !isValidWord(draft);
  document.querySelector("#draft-status")!.textContent = draft
    ? `Current word: ${draft}. Direction: ${direction}.${draft.length === 5 && !isValidWord(draft) ? " Not in the wordlist." : ""}`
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
    historyDialog.open ||
    helpDialog.open ||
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
  let showMixed = false;
  const glyphs = new Map<string, THREE.Mesh[]>();
  let animationSeconds = 0.6;
  const speedSlider =
    document.querySelector<HTMLInputElement>("#animation-speed")!;
  speedSlider.addEventListener("input", () => {
    animationSeconds = Number(speedSlider.value);
    document.querySelector("#animation-duration")!.textContent =
      `${animationSeconds.toFixed(1)} s`;
  });
  const transitions: {
    start: number;
    duration: number;
    update: (progress: number) => void;
    finish: () => void;
  }[] = [];
  function transition(
    update: (progress: number) => void,
    finish = () => {},
    duration = animationSeconds * 1000,
  ) {
    if (reduceMotion.matches) {
      update(1);
      finish();
      return;
    }
    transitions.push({
      start: performance.now(),
      duration,
      update,
      finish,
    });
    update(0);
    schedule();
  }
  function finishTransitions() {
    for (const effect of transitions) {
      effect.update(1);
      effect.finish();
    }
    transitions.length = 0;
  }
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
  function revealCorrect(previous?: Guess[]) {
    finishTransitions();
    if (!previous) {
      for (const child of [...solvedLetters.children]) disposeFeedback(child);
      glyphs.clear();
    }
    const correct = correctCells(guesses),
      yellow = yellowCells(guesses),
      axes = yellowAxes(guesses);
    const oldCorrect = correctCells(previous ?? guesses),
      oldYellow = yellowCells(previous ?? guesses);
    const faceYellow = new Map(
      faces.map((face) => [face, yellowFaceCells(guesses, face)]),
    );
    const oldFaceYellow = new Map(
      faces.map((face) => [face, yellowFaceCells(previous ?? guesses, face)]),
    );
    const oldAxes = yellowAxes(previous ?? guesses);
    for (const key of new Set([...yellow.keys(), ...correct.keys()])) {
      const green = correct.has(key);
      const color = green ? "#57ff8b" : "#ffda57",
        line = blockLines.get(key)!;
      const changed =
        !!previous &&
        (oldCorrect.get(key) !== correct.get(key) ||
          JSON.stringify(oldYellow.get(key)) !==
            JSON.stringify(yellow.get(key)) ||
          faces.some(
            (face) =>
              JSON.stringify(faceYellow.get(face)!.get(key)) !==
              JSON.stringify(oldFaceYellow.get(face)!.get(key)),
          ) ||
          [...(yellow.get(key) ?? [])].some(
            (letter) =>
              JSON.stringify(
                [...(axes.get(`${key}:${letter}`) ?? [])].sort(),
              ) !==
              JSON.stringify(
                [...(oldAxes.get(`${key}:${letter}`) ?? [])].sort(),
              ),
          ));
      if (previous && !changed) continue;
      const build = () => {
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
              ctx.arc(
                x + dx,
                y + dy,
                Math.max(3, size * 0.045),
                0,
                Math.PI * 2,
              );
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
      };
      build();
    }
    document.querySelector("#misses")!.textContent =
      `Misses: ${missCount(guesses)}`;
  }
  const markers: {
    face: (typeof faces)[number];
    slot: Slot;
    triangle: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>;
    outline: THREE.LineLoop;
    glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    dot: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  }[] = [];
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 128;
  const glowContext = glowCanvas.getContext("2d")!;
  glowContext.shadowColor = "#26aeff";
  glowContext.shadowBlur = 18;
  glowContext.fillStyle = "#79d7ff";
  glowContext.beginPath();
  glowContext.moveTo(66, 64);
  glowContext.lineTo(48, 46);
  glowContext.lineTo(48, 82);
  glowContext.closePath();
  glowContext.fill();
  const glowTexture = new THREE.CanvasTexture(glowCanvas);
  const hazeCanvas = document.createElement("canvas");
  hazeCanvas.width = hazeCanvas.height = 128;
  const hazeContext = hazeCanvas.getContext("2d")!;
  const haze = hazeContext.createRadialGradient(64, 64, 0, 64, 64, 64);
  haze.addColorStop(0, "rgba(190, 140, 255, 0.85)");
  haze.addColorStop(0.35, "rgba(174, 110, 255, 0.5)");
  haze.addColorStop(1, "rgba(174, 110, 255, 0)");
  hazeContext.fillStyle = haze;
  hazeContext.fillRect(0, 0, 128, 128);
  const hazeTexture = new THREE.CanvasTexture(hazeCanvas);
  for (const face of faces) {
    const orientation = faceOrientation(face);
    const inverse = orientation.clone().invert();
    for (const slot of [...faceSlots(face), ...faceSlots(face, "vertical")]) {
      const local = (p: number[]) =>
        new THREE.Vector3(p[0] - 2, 2 - p[1], 2 - p[2]).applyQuaternion(
          inverse,
        );
      const start = local(slot.cells[0]);
      const along = local(slot.cells[1]).sub(start).normalize();
      const shape = new THREE.Shape();
      shape.moveTo(0.01, 0);
      shape.lineTo(-0.09, 0.1);
      shape.lineTo(-0.09, -0.1);
      shape.closePath();
      const triangle = new THREE.Mesh(
        new THREE.ShapeGeometry(shape),
        new THREE.MeshBasicMaterial({ color: 0x53c6ff }),
      );
      const group = new THREE.Group();
      group.quaternion.copy(orientation);
      triangle.position.copy(start).addScaledVector(along, -0.38);
      triangle.position.z = 2.48;
      triangle.rotation.z = Math.atan2(along.y, along.x);
      group.add(triangle);
      const outline = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0.01, 0, 0),
          new THREE.Vector3(-0.09, 0.1, 0),
          new THREE.Vector3(-0.09, -0.1, 0),
        ]),
        new THREE.LineBasicMaterial({ color: 0x53c6ff }),
      );
      outline.position.copy(triangle.position);
      outline.rotation.copy(triangle.rotation);
      group.add(outline);
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.7, 0.7),
        new THREE.MeshBasicMaterial({
          map: glowTexture,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      glow.position.copy(triangle.position);
      glow.position.z += 0.002;
      glow.rotation.copy(triangle.rotation);
      group.add(glow);
      const dot = new THREE.Mesh(
        new THREE.PlaneGeometry(0.38, 0.38),
        new THREE.MeshBasicMaterial({
          map: hazeTexture,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      dot.position.copy(start).addScaledVector(along, -0.72);
      dot.position.z = 2.48;
      group.add(dot);
      cube.add(group);
      markers.push({ face, slot, triangle, outline, glow, dot });
    }
  }
  const markerRay = new THREE.Raycaster();
  function updateMarkers() {
    cube.updateMatrixWorld(true);
    const current = draft ? activeFrame : guessFrame(cube.quaternion);
    const selected = new Set(
      faceSlots(current.face, direction, current.turn).map(slotKey),
    );
    const towardCamera = camera.position
      .clone()
      .applyQuaternion(cube.quaternion.clone().invert());
    const historySlots = new Set(
      guesses.flatMap((guess) => guess.slots.map(slotKey)),
    );
    for (const marker of markers) {
      const active =
        marker.face === current.face && selected.has(slotKey(marker.slot));
      marker.triangle.visible = active;
      marker.outline.visible = !active;
      marker.glow.material.opacity = active ? 0.9 : 0;
      marker.triangle.scale.setScalar(active ? 1.12 : 1);
      const normal = new THREE.Vector3(...normals[marker.face]);
      const world = marker.dot.getWorldPosition(new THREE.Vector3());
      markerRay.set(
        camera.position,
        world.clone().sub(camera.position).normalize(),
      );
      const visible =
        historySlots.has(slotKey(marker.slot)) &&
        normal.dot(towardCamera) > 2.48 &&
        markerRay.intersectObject(mesh).length === 0;
      const target = visible ? 0.75 : 0;
      marker.dot.material.opacity = reduceMotion.matches
        ? target
        : THREE.MathUtils.damp(
            marker.dot.material.opacity,
            target,
            16,
            markerDelta,
          );
      marker.dot.visible = visible && marker.dot.material.opacity > 0.01;
    }
  }
  let markerDelta = 1 / 60;
  let lastTick = 0;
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
  const celebrations: {
    start: number;
    slot: Slot;
    particles: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
    velocities: THREE.Vector3[];
  }[] = [];
  function celebrate(slots: Slot[]) {
    if (reduceMotion.matches) return;
    for (const slot of slots) {
      const positions: number[] = [],
        colors: number[] = [],
        velocities: THREE.Vector3[] = [];
      for (const position of slot.cells)
        for (let i = 0; i < 16; i++) {
          const origin = blockLines.get(cellKey(position))!.position;
          positions.push(origin.x, origin.y, origin.z);
          colors.push(...(i % 2 ? [0.1, 0.65, 1] : [0.2, 1, 0.5]));
          velocities.push(
            new THREE.Vector3(
              Math.random() - 0.5,
              Math.random() - 0.3,
              Math.random() - 0.5,
            ).multiplyScalar(2.5),
          );
        }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3),
      );
      geometry.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(colors, 3),
      );
      const particles = new THREE.Points(
        geometry,
        new THREE.PointsMaterial({
          size: 0.15,
          vertexColors: true,
          transparent: true,
          depthTest: false,
        }),
      );
      cube.add(particles);
      celebrations.push({
        start: performance.now(),
        slot,
        particles,
        velocities,
      });
    }
    schedule();
  }
  function tick(now: number) {
    frame = 0;
    markerDelta = Math.min(0.05, (now - lastTick) / 1000 || 1 / 60);
    lastTick = now;
    updateMarkers();
    for (const effect of [...transitions]) {
      const progress = reduceMotion.matches
        ? 1
        : Math.max(0, Math.min(1, (now - effect.start) / effect.duration));
      effect.update(progress);
      if (progress === 1) {
        effect.finish();
        transitions.splice(transitions.indexOf(effect), 1);
      }
    }
    updateKeyboard();
    if (draft && !reduceMotion.matches)
      blue.opacity = 0.72 + 0.28 * Math.sin(now * 0.004);
    for (const meshes of glyphs.values())
      for (const glyph of meshes)
        glyph.position.y = glyph.userData.baseY as number;
    for (const effect of [...celebrations]) {
      const age = (now - effect.start) / 1000;
      effect.slot.cells.forEach((position, i) => {
        const bounce = Math.sin(
          Math.min(1, Math.max(0, (age - i * 0.1) / 0.4)) * Math.PI,
        );
        for (const glyph of glyphs.get(cellKey(position)) ?? [])
          glyph.position.y += bounce * 0.12;
      });
      const positions = effect.particles.geometry.getAttribute("position");
      effect.velocities.forEach((velocity, i) => {
        const origin = blockLines.get(
          cellKey(effect.slot.cells[Math.floor(i / 16)]),
        )!.position;
        const particleAge = age;
        if (particleAge < 0 || particleAge > 2.8) {
          positions.setXYZ(i, 10000, 10000, 10000);
          return;
        }
        positions.setXYZ(
          i,
          origin.x + velocity.x * particleAge,
          origin.y + velocity.y * particleAge - particleAge * particleAge * 0.7,
          origin.z + velocity.z * particleAge,
        );
        const brightness = Math.max(0, 1 - particleAge / 2.8);
        effect.particles.geometry
          .getAttribute("color")
          .setXYZ(
            i,
            (i % 2 ? 0.1 : 0.2) * brightness,
            (i % 2 ? 0.65 : 1) * brightness,
            (i % 2 ? 1 : 0.5) * brightness,
          );
      });
      positions.needsUpdate = true;
      effect.particles.geometry.getAttribute("color").needsUpdate = true;
      if (age >= 2.8 || reduceMotion.matches) {
        cube.remove(effect.particles);
        effect.particles.geometry.dispose();
        effect.particles.material.dispose();
        celebrations.splice(celebrations.indexOf(effect), 1);
      }
    }
    draw();
    if (
      markers.some(
        (marker) =>
          marker.dot.material.opacity > 0.01 &&
          marker.dot.material.opacity < 0.74,
      ) ||
      transitions.length ||
      celebrations.length ||
      (draft && !reduceMotion.matches)
    )
      frame = requestAnimationFrame(tick);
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
        ctx.fillStyle = invalid ? "#e26868" : "#55c8ff";
        ctx.shadowColor = invalid ? "#c42828" : "#008cff";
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
  let keyboardState = "";
  function updateKeyboard() {
    const current = draft ? activeFrame : guessFrame(cube.quaternion);
    const state = `${guesses.length}:${current.face}:${current.turn}:${direction}`;
    if (state === keyboardState) return;
    keyboardState = state;
    const excluded = excludedLetters(
      guesses,
      faceSlots(current.face, direction, current.turn),
    );
    document
      .querySelectorAll<HTMLButtonElement>("[data-key]")
      .forEach((button) => {
        button.classList.toggle("excluded", excluded.has(button.dataset.key!));
      });
  }
  submitGuess = () => {
    if (!isValidWord(draft)) return;
    const previous = [...guesses];
    const before = new Set(completedSlots(guesses).map(slotKey));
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
    revealCorrect(previous);
    fadeDraft();
    celebrate(
      completedSlots(guesses).filter((slot) => !before.has(slotKey(slot))),
    );
    input("Escape");
    document.querySelector("#draft-status")!.textContent = saved
      ? "Guess applied to three slots and saved."
      : "Guess applied. Browser storage is unavailable; progress will not survive refresh.";
    schedule();
  };
  revealCorrect();
  document
    .querySelector("#mixed-feedback")!
    .addEventListener("click", (event) => {
      showMixed = !showMixed;
      (event.currentTarget as HTMLButtonElement).setAttribute(
        "aria-pressed",
        String(showMixed),
      );
      revealCorrect();
      schedule();
    });
  directionButton.addEventListener("click", () => {
    direction = direction === "horizontal" ? "vertical" : "horizontal";
    directionButton.textContent = direction === "horizontal" ? "↔" : "↕";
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
  const tapOrigin = new THREE.Vector2();
  let tapPointer: number | undefined;
  let expanded: HTMLDivElement | undefined;
  let dismissedPointer: number | undefined;
  function dismissExpanded(event: Event) {
    if (expanded && event instanceof PointerEvent)
      dismissedPointer = event.pointerId;
    expanded?.remove();
    expanded = undefined;
  }
  document.addEventListener("pointerdown", dismissExpanded, true);
  document.addEventListener("keydown", dismissExpanded, true);
  document.addEventListener("wheel", dismissExpanded, {
    capture: true,
    passive: true,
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
      const rows = slotHistory(guesses, marker.slot);
      document.querySelector("#history-rows")!.innerHTML = rows.length
        ? rows
            .map(
              (entry) =>
                `<div class="history-row">${[...entry.word].map((letter, i) => `<span class="history-cell ${entry.feedback[i]}">${letter}</span>`).join("")}</div>`,
            )
            .join("")
        : "<p>No guesses yet.</p>";
      historyDialog.showModal();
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
    const green = correctCells(guesses).get(key);
    const yellow = yellowFaceCells(guesses, face, 8).get(key) ?? [];
    expanded = document.createElement("div");
    expanded.className = "expanded-tile";
    expanded.setAttribute("role", "status");
    expanded.setAttribute(
      "aria-label",
      `${face} block. Correct letter: ${green ?? "none"}. Misplaced letters: ${yellow.join(", ") || "none"}. Interact to dismiss.`,
    );
    if (green) {
      const center = document.createElement("b");
      center.textContent = green;
      expanded.append(center);
    }
    yellow.forEach((letter, i) => {
      const glyph = document.createElement("span");
      glyph.textContent = letter;
      const [x, y] = feedbackPosition(
        yellow.length,
        i,
        !!green && yellow.length <= 4,
      );
      glyph.style.left = `${(x / 256) * 100}%`;
      glyph.style.top = `${(y / 256) * 100}%`;
      glyph.style.fontSize =
        green && yellow.length <= 4
          ? "24px"
          : yellow.length === 1
            ? "72px"
            : yellow.length <= 4
              ? "44px"
              : "32px";
      for (const axis of yellowAxes(guesses).get(`${key}:${letter}`) ?? []) {
        const vector = new THREE.Vector3(
          axis === 0 ? 1 : 0,
          axis === 1 ? -1 : 0,
          axis === 2 ? -1 : 0,
        ).applyQuaternion(faceOrientation(face).invert());
        const dot = document.createElement("i");
        dot.className =
          Math.abs(vector.x) > 0.5
            ? "letter-direction horizontal"
            : "letter-direction vertical";
        glyph.append(dot);
      }
      expanded!.append(glyph);
    });
    if (!green && !yellow.length) expanded.textContent = "No revealed letters";
    host.parentElement!.append(expanded);
  }
  canvas.addEventListener("pointerdown", (event) => {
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
  });
  canvas.addEventListener("pointermove", (event) => {
    if (
      tapOrigin.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 8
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
  });
  for (const name of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    canvas.addEventListener(name, (event) => {
      if (name === "pointerup" && tapPointer === event.pointerId) tap(event);
      tapPointer = undefined;
      pointers.delete(event.pointerId);
    });
  document.querySelector("#reset")!.addEventListener("click", () => {
    cube.quaternion.identity();
    schedule();
    dialog.close();
  });
  document.querySelector("#reset-puzzle")!.addEventListener("click", () => {
    finishTransitions();
    guesses = [];
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* Storage may be unavailable. */
    }
    for (const effect of celebrations) {
      cube.remove(effect.particles);
      effect.particles.geometry.dispose();
      effect.particles.material.dispose();
    }
    celebrations.length = 0;
    input("Escape");
    revealCorrect();
    schedule();
    dialog.close();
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
