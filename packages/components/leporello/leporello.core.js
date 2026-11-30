// Pure state, Z-fold geometry, panorama slicing, and keyboard navigation for <sg-leporello>.
import { leporelloState } from '../../paper/pleat.core.js';
import { resolvePaperSpring, stepSpring, flickTarget } from '../../paper/spring.core.js';

export { leporelloState };

export const LEPORELLO_DETENTS = Object.freeze([0, 0.25, 0.5, 0.75, 1]);

/** Clamp openness to [0, 1]. */
export function clampOpen(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0, Math.min(1, n));
}

/** Handle keyboard stepping for concertina unfold/fold. Returns next openness or null. */
export function handleLeporelloKey(key, open = 1) {
  const o = clampOpen(open);
  if (key === 'ArrowRight' || key === 'ArrowUp') return clampOpen(o + 0.25);
  if (key === 'ArrowLeft' || key === 'ArrowDown') return clampOpen(o - 0.25);
  if (key === 'Home' || key === 'Escape') return 0;
  if (key === 'End') return 1;
  if (key === 'Enter' || key === ' ') return o > 0.5 ? 0 : 1;
  return null;
}

/** Human-readable status text for the concertina fold state. */
export function pleatLabel(open, count) {
  const pct = Math.round(clampOpen(open) * 100);
  if (pct <= 8) return `Folded pocket brochure (${count} panels)`;
  if (pct >= 94) return `Unfolded panoramic spread (${count} panels)`;
  return `Partially pleated (${pct}% open, ${count} panels)`;
}

/**
 * Compute exact physical Z-fold angle, paired cos/invCos projection scale,
 * and ridge/valley shading intensities from openness in [0, 1].
 */
export function foldGeometry(open, { maxDeg = 68 } = {}) {
  const o = clampOpen(open);
  const fold = 1 - o;
  const deg = fold <= 1e-4 ? 0 : maxDeg * Math.pow(fold, 0.58);
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const invCos = 1 / Math.max(0.2, cos);
  const sin = Math.sin(rad);
  return {
    open: o,
    fold,
    deg,
    cos,
    invCos,
    sin,
    mountainHighlight: Math.min(1, fold * 1.15),
    valleyShadow: Math.min(1, Math.pow(fold, 0.78) * 1.05),
    shadowDepth: 0.14 + 0.86 * Math.pow(fold, 0.72),
  };
}

/**
 * Compute the exact horizontal slice viewBox for panel `index` of `total`
 * across a continuous panoramic SVG viewBox string.
 */
export function panoramaSliceBox(viewBox, index, total) {
  const parts = String(viewBox ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const valid = parts.length >= 4 && parts.slice(0, 4).every(Number.isFinite);
  const [vx, vy, vw, vh] = valid ? parts : [0, 0, 1600, 360];
  const n = Math.max(1, Math.round(total));
  const i = Math.max(0, Math.min(n - 1, Math.round(index)));
  const sliceW = vw / n;
  const x = vx + sliceW * i;
  const fmt = v => Number(v.toFixed(3));
  return {
    x: fmt(x),
    y: fmt(vy),
    width: fmt(sliceW),
    height: fmt(vh),
    viewBox: `${fmt(x)} ${fmt(vy)} ${fmt(sliceW)} ${fmt(vh)}`,
  };
}

/**
 * Compute grounded sawtooth accordion tabletop shadow polygons aligned with
 * alternating front (mountain) and back (valley) seams of an N-panel Z-fold.
 */
export function sawtoothPoints(
  panels,
  fold,
  { width = 1000, yBase = 20, maxAmp = 15, offsetX = 14, offsetY = 24 } = {},
) {
  const n = Math.max(2, Math.round(panels));
  const f = clampOpen(fold);
  const amp = maxAmp * Math.pow(f, 0.72);
  const dx = offsetX * f;
  const dy = 7 + offsetY * Math.pow(f, 0.78);

  const footprint = [];
  for (let k = 0; k <= n; k++) {
    const x = Number(((k / n) * width).toFixed(2));
    const isFront = k % 2 === 0;
    const y = Number((yBase + (isFront ? amp : -amp)).toFixed(2));
    footprint.push([x, y]);
  }

  const castLower = [];
  for (let k = n; k >= 0; k--) {
    const [fx, fy] = footprint[k];
    castLower.push([Number((fx + dx).toFixed(2)), Number((fy + dy).toFixed(2))]);
  }
  const castPolygon = [...footprint, ...castLower];

  const wedges = [];
  for (let k = 0; k < n; k++) {
    const [x0, y0] = footprint[k];
    const [x1, y1] = footprint[k + 1];
    const isValleyGoing = k % 2 === 0;
    const cx = Number(((x0 + x1) * 0.5 + dx * 0.55).toFixed(2));
    const cy = Number((Math.max(y0, y1) + dy * (isValleyGoing ? 0.78 : 0.62)).toFixed(2));
    wedges.push([
      [x0, y0],
      [x1, y1],
      [cx, cy],
    ]);
  }

  return { footprint, castPolygon, wedges, amp, dx, dy };
}

/** Advance concertina Z-fold spring `{ value, velocity }` toward `target` over `dtSec`. */
export function stepLeporello(state, target, dtSec, { register = 'warm', still = false } = {}) {
  const t = clampOpen(target);
  const preset = resolvePaperSpring(register, still);
  const res = stepSpring(state, t, dtSec, { ...preset, eps: 5e-4, velEps: 3e-3 });
  const value = clampOpen(res.value);
  const velocity = value === res.value ? res.velocity : 0;
  return { value, velocity, settled: res.settled || (value === t && velocity === 0) };
}

/** Compute weighted concertina accordion stop from drag position and release velocity. */
export function flickLeporello(open, velocity, opts = {}) {
  return flickTarget(clampOpen(open), velocity, {
    friction: 5.4,
    min: 0,
    max: 1,
    detents: LEPORELLO_DETENTS,
    detentBias: 0.35,
    ...opts,
  });
}
