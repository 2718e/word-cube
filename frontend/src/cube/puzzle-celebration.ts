import * as THREE from "three";

/** A fixed five-second spin with background bursts that fade for two more seconds. */
export function createPuzzleCelebration(
  cube: THREE.Group,
  camera: THREE.PerspectiveCamera,
) {
  const background = new THREE.Group();
  // Keep bursts in the visible camera plane, including portrait viewports.
  camera.updateWorldMatrix(true, false);
  const distance =
    camera
      .getWorldPosition(new THREE.Vector3())
      .distanceTo(cube.getWorldPosition(new THREE.Vector3())) + 4;
  const halfHeight =
    Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance;
  const halfWidth = halfHeight * camera.aspect;
  background.position.set(0, 0, -distance).applyMatrix4(camera.matrixWorld);
  background.quaternion.copy(camera.getWorldQuaternion(new THREE.Quaternion()));
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(360 * 3);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const colors = new Float32Array(360 * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 0.18,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const particles = new THREE.Points(geometry, material);
  // Animated positions must not use the initial, empty geometry's culling bounds.
  particles.frustumCulled = false;
  background.add(particles);
  const initial = cube.quaternion.clone();
  const start = performance.now();
  const bursts = Array.from({ length: 12 }, (_, i) => ({
    delay: i * 0.38,
    origin: new THREE.Vector3(
      Math.cos((i * Math.PI * 2) / 12) * halfWidth * 0.85,
      Math.sin((i * Math.PI * 2) / 12) * halfHeight * 0.85,
      0,
    ),
    color: new THREE.Color().setHSL(i / 12, 0.9, 0.65),
  }));
  const velocities = Array.from({ length: 360 }, () =>
    new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, 0)
      .normalize()
      .multiplyScalar(
        Math.min(halfWidth, halfHeight) * (0.15 + Math.random() * 0.3),
      ),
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
        : new THREE.Vector3();
      point.y -= visible ? elapsed * elapsed * halfHeight * 0.06 : 0;
      geometry.getAttribute("position").setXYZ(i, point.x, point.y, point.z);
      const fade = visible ? Math.max(0, 1 - elapsed / 2.5) * 1.5 : 0;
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
