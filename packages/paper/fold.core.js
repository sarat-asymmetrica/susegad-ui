// Pure carousel pop-up book kinematics for <sg-unfold>.
// Lineage: after Dakshi Goel's `unfold` (https://github.com/Dksie09/unfold, MIT License).
//
// Pages radiate from a vertical spine at the origin. Page k sits at angle phi[k]
// (measured from +x towards +z). Physical spread p lives between page p and page p+1.
// Its floor is a square creased along the diagonal: at 90 degrees it lies flat,
// and as the walls close the diagonal crease rises like a tent until it stands
// vertically inside the shut book. Zero DOM or Three.js dependencies; runs in Node.

export const RIGHT_ANGLE = Math.PI / 2;

export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const smooth = x => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/** Unit vector along a page at angle `a` (from +x toward +z). */
export const dirOf = a => [Math.cos(a), 0, Math.sin(a)];

/** Unit normal pointing from page at angle `a` into the spread on its +angle side. */
export const normalOf = a => [-Math.sin(a), 0, Math.cos(a)];

/** How strongly physical spread `i` is in front (1 = focused, 0 = outside +/- 1 spread). */
export const focusOf = (i, f) => smooth(1 - Math.abs(i - f));

/**
 * Page angles for `count` spreads, continuous physical focus `f` in [0, count - 1],
 * and book openness `open` in [0, 1].
 *
 * The focused spread opens to a right angle (90 deg). The remaining half-circle
 * (90 deg) is shared among the other spreads with exponential falloff so distant
 * spreads fold neatly into stacks on either side.
 */
export function pageAngles(f, open = 1, count = 4) {
  const n = Math.max(1, Math.round(count));
  const o = clamp(open, 0, 1);
  const fc = clamp(f, 0, Math.max(0, n - 1));
  if (n === 1) return [0, RIGHT_ANGLE * o];

  const span = Math.PI;
  const b = [];
  const g = [];
  let sb = 0;
  let sg = 0;
  for (let i = 0; i < n; i++) {
    const d = Math.abs(i - fc);
    const bb = smooth(1 - d);
    b.push(bb);
    sb += bb;
    const gg = (1 - bb) * Math.exp(-0.9 * d) + 1e-7;
    g.push(gg);
    sg += gg;
  }
  const rest = Math.max(0, span - RIGHT_ANGLE * sb);
  const phi = [0];
  for (let i = 0; i < n; i++) {
    phi.push(phi[i] + (RIGHT_ANGLE * b[i] + (rest * g[i]) / sg) * o);
  }
  return phi;
}

/** Camera azimuth bisecting the focused spread for continuous focus `f`. */
export function focusAngle(phi, f) {
  const n = phi.length - 1;
  if (n <= 1) return (phi[0] + (phi[1] ?? RIGHT_ANGLE)) / 2;
  const fc = clamp(f, 0, n - 1);
  const i0 = Math.max(0, Math.min(n - 2, Math.floor(fc)));
  const fr = clamp(fc - i0, 0, 1);
  const ca = (phi[i0] + phi[i0 + 1]) / 2;
  const cb = (phi[i0 + 1] + phi[i0 + 2]) / 2;
  return ca + (cb - ca) * fr;
}

/**
 * Apex of the diagonally creased floor square between walls at angles `a` and `b`.
 * Solves |P| = L * sqrt(2) and |P - L*dir(a)| = |P - L*dir(b)| = L in the bisector plane.
 * At theta = 90 deg, y = 0 (flat floor). At theta = 0 deg, y = L (standing vertical).
 */
export function floorApex(a, b, L = 1) {
  const th = clamp(b - a, 0, RIGHT_ANGLE);
  const u = dirOf((a + b) / 2);
  const x = L / Math.cos(th / 2);
  const y = Math.sqrt(Math.max(0, 2 * L * L - x * x));
  return [u[0] * x, y, u[2] * x];
}

/** Spread openness in [0, 1]: 0 when walls touch, 1 when at 90 degrees. */
export function spreadOpenness(phi, p) {
  const a = phi[p] ?? 0;
  const b = phi[p + 1] ?? a;
  return clamp((b - a) / RIGHT_ANGLE, 0, 1);
}

/** Pop-up cut-out lift in [0, 1]: stands upright only once its spread opens past 72%. */
export function tabLift(openness) {
  return smooth((clamp(openness, 0, 1) - 0.72) / 0.28);
}

/** Colour wash reveal in [0, 1]: ink line-art while folded, full colour in front. */
export function washReveal(openness) {
  return smooth((clamp(openness, 0, 1) - 0.35) / 0.65);
}

/** Map between logical spread index (0 = first after cover) and physical slot. */
export const physicalOf = (logical, count = 4) => Math.max(0, count - 1) - logical;
export const logicalOf = (physical, count = 4) => Math.max(0, count - 1) - physical;

/**
 * Complete pure frame snapshot for a carousel pop-up book of `count` spreads.
 * @param {{ focus?: number, open?: number, count?: number, L?: number }} [opts]
 */
export function bookState({ focus = 0, open = 1, count = 4, L = 1 } = {}) {
  const n = Math.max(1, Math.round(count));
  const physFocus = physicalOf(clamp(focus, 0, n - 1), n);
  const phi = pageAngles(physFocus, open, n);
  const cameraAngle = focusAngle(phi, physFocus);
  const spreads = [];
  for (let logical = 0; logical < n; logical++) {
    const p = physicalOf(logical, n);
    const a = phi[p];
    const b = phi[p + 1];
    const openness = spreadOpenness(phi, p);
    const apex = floorApex(a, b, L);
    spreads.push({
      logical,
      physical: p,
      a,
      b,
      mid: (a + b) / 2,
      openness,
      reveal: washReveal(openness),
      tabLift: tabLift(openness),
      apex,
      active: openness > 0.88,
    });
  }
  return { count: n, open: clamp(open, 0, 1), focus: clamp(focus, 0, n - 1), phi, cameraAngle, spreads };
}
