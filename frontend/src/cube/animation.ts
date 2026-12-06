import { particleTexture, type ParticleShape } from "./word-particles";
import { createPuzzleCelebration } from "./puzzle-celebration";
import * as THREE from "three";
import { cellKey, type Slot } from "../guesses";
export function createAnimation(options: {
  shapeForSlot?: (slot: Slot) => ParticleShape;
  cube: THREE.Group;
  camera: THREE.PerspectiveCamera;
  blockLines: Map<string, THREE.LineSegments>;
  glyphs: Map<string, THREE.Mesh[]>;
  reduceMotion: MediaQueryList;
  update: (now: number, delta: number) => void;
  draw: () => void;
  needsFrame: () => boolean;
}) {
  const { cube, blockLines, glyphs, reduceMotion } = options;
  let animationSeconds = 0.6;
  let frame = 0;
  let disposed = false;
  const lifecycle = new AbortController();
  let lastTick = 0;
  let puzzleCelebration: ReturnType<typeof createPuzzleCelebration> | undefined;
  function stopPuzzleCelebration() {
    puzzleCelebration?.dispose();
    puzzleCelebration = undefined;
  }
  function celebratePuzzle() {
    stopPuzzleCelebration();
    if (reduceMotion.matches) return;
    puzzleCelebration = createPuzzleCelebration(cube, options.camera);
    schedule();
  }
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
  const particleLifetime = (2.8 * 2) / 3;
  const gravity = new THREE.Vector3();
  const inverseCubeWorld = new THREE.Matrix4();
  const celebrations: {
    start: number;
    slot: Slot;
    particles: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
    velocities: THREE.Vector3[];
    perCell: number;
  }[] = [];
  function celebrate(slots: Slot[]) {
    if (reduceMotion.matches) return;
    for (const slot of slots) {
      const shape = options.shapeForSlot?.(slot) ?? "spark";
      const perCell = shape === "spark" ? 16 : 5;
      const positions: number[] = [],
        colors: number[] = [],
        velocities: THREE.Vector3[] = [];
      for (const position of slot.cells)
        for (let i = 0; i < perCell; i++) {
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
          size: shape === "spark" ? 0.48 : 1.1,
          map: particleTexture(shape),
          alphaTest: 0.01,
          depthWrite: false,
          vertexColors: true,
          transparent: true,
          depthTest: false,
        }),
      );
      // Positions expand every frame: the initial bounding sphere is invalid.
      particles.frustumCulled = false;
      particles.renderOrder = 100;
      cube.add(particles);
      celebrations.push({
        start: performance.now(),
        slot,
        particles,
        velocities,
        perCell,
      });
    }
    schedule();
  }

  function tick(now: number) {
    frame = 0;
    const delta = Math.min(0.05, (now - lastTick) / 1000 || 1 / 60);
    lastTick = now;
    if (
      puzzleCelebration &&
      (reduceMotion.matches || !puzzleCelebration.update(now))
    )
      stopPuzzleCelebration();
    options.update(now, delta);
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
    for (const meshes of glyphs.values())
      for (const glyph of meshes)
        glyph.position.copy(glyph.userData.basePosition as THREE.Vector3);
    // Particle positions belong to the cube; gravity follows the camera's down
    // direction even while the cube or camera rotates.
    options.camera.updateWorldMatrix(true, false);
    cube.updateWorldMatrix(true, false);
    inverseCubeWorld.copy(cube.matrixWorld).invert();
    gravity
      .set(0, -1, 0)
      .transformDirection(options.camera.matrixWorld)
      .transformDirection(inverseCubeWorld);
    for (const effect of [...celebrations]) {
      const age = (now - effect.start) / 1000;
      effect.slot.cells.forEach((position, i) => {
        const progress = Math.min(1, Math.max(0, (age - i * 0.1) / 0.4));
        const bounce =
          progress === 0 || progress === 1 ? 0 : Math.sin(progress * Math.PI);
        for (const glyph of glyphs.get(cellKey(position)) ?? [])
          glyph.position.addScaledVector(
            new THREE.Vector3(0, 1, 0).applyQuaternion(glyph.quaternion),
            bounce * 0.12,
          );
      });
      const positions = effect.particles.geometry.getAttribute("position");
      effect.velocities.forEach((velocity, i) => {
        const origin = blockLines.get(
          cellKey(effect.slot.cells[Math.floor(i / effect.perCell)]),
        )!.position;
        const particleAge = age;
        if (particleAge < 0 || particleAge > particleLifetime) {
          positions.setXYZ(i, 10000, 10000, 10000);
          return;
        }
        positions.setXYZ(
          i,
          origin.x +
            velocity.x * particleAge +
            gravity.x * particleAge ** 2 * 0.7,
          origin.y +
            velocity.y * particleAge +
            gravity.y * particleAge ** 2 * 0.7,
          origin.z +
            velocity.z * particleAge +
            gravity.z * particleAge ** 2 * 0.7,
        );
        const brightness = Math.max(0, 1 - particleAge / particleLifetime);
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
      if (age >= particleLifetime || reduceMotion.matches) {
        cube.remove(effect.particles);
        effect.particles.geometry.dispose();
        effect.particles.material.map?.dispose();
        effect.particles.material.dispose();
        celebrations.splice(celebrations.indexOf(effect), 1);
      }
    }

    options.draw();
    if (
      transitions.length ||
      celebrations.length ||
      puzzleCelebration ||
      options.needsFrame()
    )
      schedule();
  }
  function schedule() {
    if (!disposed && !frame) frame = requestAnimationFrame(tick);
  }
  let hiddenAt: number | undefined;
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) {
        hiddenAt = performance.now();
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        if (hiddenAt !== undefined) {
          const pause = performance.now() - hiddenAt;
          for (const effect of celebrations) effect.start += pause;
          hiddenAt = undefined;
        }
        schedule();
      }
    },
    { signal: lifecycle.signal },
  );
  reduceMotion.addEventListener("change", schedule, {
    signal: lifecycle.signal,
  });
  function reset() {
    stopPuzzleCelebration();
    finishTransitions();
    for (const effect of celebrations) {
      cube.remove(effect.particles);
      effect.particles.geometry.dispose();
      effect.particles.material.map?.dispose();
      effect.particles.material.dispose();
    }
    celebrations.length = 0;
  }
  return {
    schedule,
    transition,
    finishTransitions,
    celebrate,
    celebratePuzzle,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      lifecycle.abort();
      reset();
    },
    setDuration(seconds: number) {
      animationSeconds = seconds;
    },
    reset,
  };
}
