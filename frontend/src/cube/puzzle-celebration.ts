import * as THREE from "three";

/** A fixed five-second spin with background bursts that fade for two more seconds. */
export function createPuzzleCelebration(cube: THREE.Group) {
  const background = new THREE.Group();
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(360 * 3);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const colors = new Float32Array(360 * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 0.12,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  const particles = new THREE.Points(geometry, material);
  background.add(particles);
  const initial = cube.quaternion.clone();
  const start = performance.now();
  const bursts = Array.from({ length: 12 }, (_, i) => ({
    delay: i * 0.38,
    origin: new THREE.Vector3(
      (Math.random() - 0.5) * 13,
      (Math.random() - 0.5) * 9,
      -6,
    ),
    color: new THREE.Color().setHSL(i / 12, 0.9, 0.65),
  }));
  const velocities = Array.from({ length: 360 }, () =>
    new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, 0)
      .normalize()
      .multiplyScalar(1 + Math.random() * 2),
  );
  cube.parent?.add(background);
  function update(now: number) {
    const age = (now - start) / 1000;
    const progress = Math.min(1, Math.max(0, age / 5));
    // Smooth acceleration/deceleration, exactly two full turns.
    const angle = progress * progress * (3 - 2 * progress) * Math.PI * 4;
    cube.quaternion
      .copy(initial)
      .premultiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          angle,
        ),
      );
    velocities.forEach((velocity, i) => {
      const burst = bursts[Math.floor(i / 30)];
      const elapsed = age - burst.delay;
      const visible = elapsed >= 0 && elapsed < 2.5;
      const point = visible
        ? burst.origin.clone().addScaledVector(velocity, elapsed)
        : new THREE.Vector3(10000, 10000, 10000);
      point.y -= visible ? elapsed * elapsed * 0.5 : 0;
      geometry.getAttribute("position").setXYZ(i, point.x, point.y, point.z);
      const fade = visible ? Math.max(0, 1 - elapsed / 2.5) : 0;
      geometry
        .getAttribute("color")
        .setXYZ(
          i,
          burst.color.r * fade,
          burst.color.g * fade,
          burst.color.b * fade,
        );
    });
    geometry.getAttribute("position").needsUpdate = true;
    geometry.getAttribute("color").needsUpdate = true;
    return age < 7;
  }
  return {
    update,
    dispose() {
      cube.quaternion.copy(initial);
      background.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
