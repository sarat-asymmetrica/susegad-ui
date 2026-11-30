// Pure nested-hinge kinematics for <sg-kaavad> (after the Rajasthani Kaavad
// folding storytelling cabinet). Zero DOM dependencies; deterministic in Node.
//
// Layers open sequentially from the outermost wooden shutters inward to the
// central sanctum panel. Opening layer k swings its left and right hinged doors
// outward (0 = closed flat, 1 = wide open at ~145 deg), casting proportional
// door-depth shadows and waking the layer's colour wash and live scene.

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const smooth = x => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Compute door angles, shade factors, and visibility for `layers` pairs of hinged doors
 * at continuous progress `progress` in [0, layers].
 *
 * At progress = 0: all outer shutters closed.
 * At progress = 1: outer layer (layer 0) wide open, revealing layer 1 doors.
 * At progress = layers: every door pair open, revealing the central sanctum.
 */
export function kaavadState({ layers = 2, progress = 0, maxDeg = 148 } = {}) {
  const n = Math.max(1, Math.round(layers));
  const p = clamp(progress, 0, n);
  const pairs = [];
  for (let i = 0; i < n; i++) {
    const u = smooth(clamp(p - i, 0, 1));
    const deg = u * maxDeg;
    const rad = (deg * Math.PI) / 180;
    // Foreshortened shadow & Lambertian shade on inner door faces
    const shade = 0.25 + 0.75 * Math.abs(Math.cos(rad * 0.5));
    const castShadow = Math.sin(Math.min(rad, Math.PI / 2)) * 0.42;
    const innerVisible = u > 0.32;
    pairs.push({
      layer: i,
      open: u,
      leftDeg: -deg,
      rightDeg: deg,
      shade,
      castShadow,
      innerVisible,
      reveal: smooth((u - 0.25) / 0.75),
    });
  }
  const sanctumReveal = smooth(clamp(p - (n - 0.55), 0, 0.55) / 0.55);
  return {
    layers: n,
    progress: p,
    pairs,
    sanctum: {
      open: sanctumReveal,
      active: sanctumReveal > 0.8,
      reveal: sanctumReveal,
    },
  };
}
