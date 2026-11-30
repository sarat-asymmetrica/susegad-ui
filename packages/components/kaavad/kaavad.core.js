// Pure state & keyboard navigation core for <sg-kaavad> (hinged storytelling cabinet).
import { kaavadState } from '../../paper/hinge.core.js';
import { stepSpring } from '../../paper/spring.core.js';

export { kaavadState };

/** Clamp layer step to [0, layers]. */
export function clampLayer(step, layers = 2) {
  const n = Math.max(1, Math.round(layers));
  const v = Number(step);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(n, v));
}

/** Handle keyboard stepping on the cabinet stage. Returns next integer layer or null. */
export function handleKaavadKey(key, { step = 0, layers = 2 } = {}) {
  const n = Math.max(1, Math.round(layers));
  const cur = Math.round(clampLayer(step, n));
  if (key === 'ArrowRight' || key === 'Enter' || key === ' ') return Math.min(n, cur + 1);
  if (key === 'ArrowLeft') return Math.max(0, cur - 1);
  if (key === 'Home' || key === 'Escape') return 0;
  if (key === 'End') return n;
  return null;
}

/** Human-readable status string for screen readers and visible status bar. */
export function layerLabel(step, layers = 2) {
  const s = Math.round(clampLayer(step, layers));
  if (s <= 0) return 'Outer doors closed';
  if (s >= layers) return 'Central sanctum open';
  return `Layer ${s} of ${layers} open`;
}

/**
 * Compute non-overlapping 3D polyptych wing transforms for all door layers.
 * When both layers open (progress -> layers), outer wings glide outward along
 * the flared edge of the inner wings so all four painted wings fan smoothly
 * around the unobstructed central sanctum.
 */
export function kaavadWingLayout({ layers = 2, progress = 0, register = 'warm', still = false } = {}) {
  const n = Math.max(1, Math.round(layers));
  const p = clampLayer(progress, n);
  const maxDeg = register === 'playful' ? 156 : 144;
  const state = kaavadState({ layers: n, progress: still ? n : p, maxDeg });

  if (still) {
    return {
      mode: 'flat',
      state,
      leaves: state.pairs.map(pair => ({
        layer: pair.layer,
        open: pair.open,
        leftDeg: 0,
        rightDeg: 0,
        leftTxPct: 0,
        rightTxPct: 0,
        tzBasePx: 0,
        tzLeafFactor: 0,
        shade: 1,
        castShadow: 0,
      })),
    };
  }

  const u0 = state.pairs[0]?.open ?? 0;
  const u1 = n >= 2 ? (state.pairs[1]?.open ?? 0) : 0;

  const innerMaxDeg = register === 'playful' ? 142 : 134;
  const outerBaseDeg = register === 'playful' ? 156 : 148;
  const outerFullDeg = register === 'playful' ? 166 : 160;

  const deg1 = u1 * innerMaxDeg;
  const deg0 = u0 * (outerBaseDeg + (outerFullDeg - outerBaseDeg) * u1);
  const nz = v => (v === 0 ? 0 : v);

  const leaves = [];
  for (const pair of state.pairs) {
    if (pair.layer === 0) {
      const txPct = 71 * u1;
      leaves.push({
        layer: 0,
        open: pair.open,
        leftDeg: nz(-deg0),
        rightDeg: nz(deg0),
        leftTxPct: nz(-txPct),
        rightTxPct: nz(txPct),
        tzBasePx: 11,
        tzLeafFactor: 0.72 * u1,
        shade: pair.shade,
        castShadow: pair.castShadow,
      });
    } else {
      leaves.push({
        layer: pair.layer,
        open: pair.open,
        leftDeg: nz(-deg1),
        rightDeg: nz(deg1),
        leftTxPct: 0,
        rightTxPct: 0,
        tzBasePx: 5,
        tzLeafFactor: 0,
        shade: pair.shade,
        castShadow: pair.castShadow,
      });
    }
  }

  return { mode: '3d', state, leaves };
}

/**
 * Advance Kaavad wooden-hinge progress toward `target` with register-calibrated damping
 * and hard latch stops at closed bounds so doors never swing through the cabinet frame.
 */
export function stepKaavad(state, target, dtSec, { layers = 2, register = 'warm', still = false } = {}) {
  const n = Math.max(1, Math.round(layers));
  const t = clampLayer(target, n);
  if (still || register === 'quiet') return { value: t, velocity: 0, settled: true };

  const x0 = typeof state === 'number' ? state : (Number.isFinite(state?.value) ? state.value : t);
  const preset = register === 'playful'
    ? { stiffness: 220, damping: 22, instant: false }
    : { stiffness: 185, damping: 27.5, instant: false };

  const res = stepSpring(state, t, dtSec, { ...preset, eps: 1e-3, velEps: 4e-3 });
  let value = Math.max(0, Math.min(n, res.value));
  let velocity = value === res.value ? res.velocity : 0;

  // Latch stop when closing onto an integer seat so doors never overshoot through closed bounds
  if (t < x0 && t === Math.round(t) && value <= t) {
    return { value: t, velocity: 0, settled: true };
  }
  return { value, velocity, settled: res.settled || (value === t && velocity === 0) };
}
