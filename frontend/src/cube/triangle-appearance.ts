import * as THREE from "three";

// Lengths are in cube units: one letter block is 0.93 units wide.
// Edit these values, then reload the page to try a different appearance.
export const triangleStyle = {
  triangle: {
    length: 0.14, // Base-to-tip distance inward from the face edge.
    halfBase: 0.14, // Half the base width; smaller makes the triangle pointier.
    outlineColor: 0x53c6ff, // Same colour whether selected or unselected.
  },
  illumination: {
    edgeColor: 0x53c6ff, // Saturated, darker rim inside the outline.
    coreColor: 0xc2f4ff, // Pale luminous centre, contained inside the triangle.
    intensity: 1.68, // Multiplier for interior brightness; 1 preserves these colours.
    falloffPower: 0.88, // Smaller spreads the bright core; larger concentrates it.
    shadingSteps: 16, // Number of concentric triangular bands for smooth shading.
  },
  placement: {
    blockHalfSize: 0.465, // Keep equal to half the rendered block width.
    surfaceDepth: 2.48, // Slightly in front of the cube's outer surface.
    outlineDepthOffset: 0.004,
  },
};

// triangleStyle.illumination.coreColor = "#ffffff"
// triangleStyle.illumination.edgeColor = "#1689ce"

// The fill shades from a pale core to a saturated rim, like a small illuminated
// indicator. All geometry stays inside the outline; there is no external halo.
export function createTriangleAppearance() {
  const { triangle: style, illumination, placement } = triangleStyle;
  return (start: THREE.Vector3, along: THREE.Vector3) => {
    const centre = new THREE.Vector3(style.length / 3, 0, 0);
    const corners = [
      new THREE.Vector3(style.length, 0, 0),
      new THREE.Vector3(0, style.halfBase, 0),
      new THREE.Vector3(0, -style.halfBase, 0),
    ];
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const edgeColor = new THREE.Color(illumination.edgeColor);
    const coreColor = new THREE.Color(illumination.coreColor);
    const steps = Math.max(2, Math.round(illumination.shadingSteps));
    for (let ring = 0; ring <= steps; ring++) {
      const radius = ring / steps;
      const color = edgeColor
        .clone()
        .lerp(coreColor, Math.pow(1 - radius, illumination.falloffPower))
        .multiplyScalar(illumination.intensity);
      for (const corner of corners) {
        positions.push(...centre.clone().lerp(corner, radius).toArray());
        colors.push(...color.toArray());
      }
      if (ring === 0) continue;
      const inner = (ring - 1) * 3;
      const outer = ring * 3;
      for (let side = 0; side < 3; side++) {
        const next = (side + 1) % 3;
        indices.push(inner + side, outer + side, outer + next);
        indices.push(inner + side, outer + next, inner + next);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const triangle = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ vertexColors: true }),
    );
    triangle.position
      .copy(start)
      .addScaledVector(along, -placement.blockHalfSize);
    triangle.position.z = placement.surfaceDepth;
    triangle.rotation.z = Math.atan2(along.y, along.x);
    triangle.visible = false;
    const outline = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(style.length, 0, 0),
        new THREE.Vector3(0, style.halfBase, 0),
        new THREE.Vector3(0, -style.halfBase, 0),
      ]),
      new THREE.LineBasicMaterial({
        color: style.outlineColor,
        transparent: true,
        depthWrite: false,
      }),
    );
    outline.position.copy(triangle.position);
    outline.position.z += placement.outlineDepthOffset;
    outline.rotation.copy(triangle.rotation);
    outline.renderOrder = 2; // Keep the outline colour independent of the fill.
    return {
      triangle,
      outline,
      setActive(active: boolean) {
        triangle.visible = active;
      },
    };
  };
}
