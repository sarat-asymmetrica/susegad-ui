// Pure unrolling painted-scroll kinematics for <sg-pata> (after Patachitra and
// Emakimono wooden-roller scrolls). Zero DOM dependencies; deterministic in Node.
//
// Models a continuous strip of length `length` unrolling between two turned
// wooden rollers. As `progress` moves from 0 to 1, paper transfers from the right
// (or bottom) roller onto the left (or top) roller: roller radii change physically
// by conservation of cross-sectional area (pi * (R^2 - rCore^2) = thickness * rolledLen),
// and chapter landmarks report exact viewport visibility and ink-to-wash reveal.

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const smooth = x => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/** Physical radius of a scroll roller holding `rolledLength` of paper of `thickness`. */
export function rollerRadius(rolledLength, coreRadius = 12, thickness = 0.085) {
  const len = Math.max(0, rolledLength);
  return Math.sqrt(coreRadius * coreRadius + (len * thickness) / Math.PI);
}

/**
 * Compute scroll offset, left/right roller radii, curl shade, and landmark states.
 * @param {{ progress?: number, length?: number, viewport?: number, landmarks?: Array<{ id: string, at: number }>, coreRadius?: number }} [opts]
 */
export function pataState({ progress = 0, length = 3200, viewport = 960, landmarks = [], coreRadius = 12 } = {}) {
  const p = clamp(progress, 0, 1);
  const travel = Math.max(0, length - viewport);
  const offset = p * travel;
  const leftRolled = offset;
  const rightRolled = Math.max(0, travel - offset);

  const leftR = rollerRadius(leftRolled, coreRadius);
  const rightR = rollerRadius(rightRolled, coreRadius);

  const visibleLandmarks = landmarks.map((lm, index) => {
    const pos = typeof lm.at === 'number' ? lm.at * length : (index / Math.max(1, landmarks.length - 1)) * length;
    const screenX = pos - offset;
    const normX = viewport > 0 ? screenX / viewport : 0;
    // Fade in smoothly past the right curl and settle out before the left curl
    const enter = smooth((1.05 - normX) / 0.25);
    const exit = smooth((normX + 0.05) / 0.25);
    const presence = Math.min(enter, exit);
    const active = normX >= 0.15 && normX <= 0.85;
    return {
      id: lm.id ?? `stop-${index}`,
      index,
      pos,
      screenX,
      normX,
      presence,
      reveal: smooth((presence - 0.15) / 0.85),
      active,
    };
  });

  return {
    progress: p,
    offset,
    travel,
    leftRoller: { rolled: leftRolled, radius: leftR, curlShade: clamp(leftR / 36, 0.25, 0.85) },
    rightRoller: { rolled: rightRolled, radius: rightR, curlShade: clamp(rightR / 36, 0.25, 0.85) },
    landmarks: visibleLandmarks,
  };
}
