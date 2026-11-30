// Pure state & navigation core for <sg-unfold> (carousel pop-up book hosting live scenes).
// Lineage: after Dakshi Goel's `unfold` (https://github.com/Dksie09/unfold, MIT License).

import { bookState, clamp } from '../../paper/fold.core.js';
import { PAPER_SPRING, resolvePaperSpring, stepSpring, flickTarget } from '../../paper/spring.core.js';

export { bookState, PAPER_SPRING, resolvePaperSpring, stepSpring, flickTarget };

/** Clamp or wrap a spread index cleanly. */
export function clampSpread(index, count) {
  const n = Math.max(1, Math.round(count));
  const i = Math.round(Number(index) || 0);
  return Math.max(0, Math.min(n - 1, i));
}

/** Step focus from keyboard navigation keys. Returns next state or null if unhandled. */
export function handleKey(key, { index = 0, count = 1, open = true, closeup = false } = {}) {
  const n = Math.max(1, Math.round(count));
  if (key === 'Escape') {
    if (closeup) return { index, open, closeup: false };
    if (open) return { index, open: false, closeup: false };
    return null;
  }
  if (!open) {
    if (key === 'Enter' || key === ' ' || key === 'ArrowRight') {
      return { index: clampSpread(index, n), open: true, closeup: false };
    }
    return null;
  }
  if (closeup) return null;
  if (key === 'ArrowRight') return { index: clampSpread(index + 1, n), open: true, closeup: false };
  if (key === 'ArrowLeft') {
    if (index <= 0) return { index: 0, open: false, closeup: false };
    return { index: clampSpread(index - 1, n), open: true, closeup: false };
  }
  if (key === 'Home') return { index: 0, open: true, closeup: false };
  if (key === 'End') return { index: n - 1, open: true, closeup: false };
  return null;
}

/** Advance animated book focus and openness toward targets with register-calibrated spring physics. */
export function stepBook(current, target, dtSec, { register = 'warm', still = false, count = null } = {}) {
  const preset = resolvePaperSpring(register, still);
  const f = stepSpring({ value: current.focus, velocity: current.vFocus ?? 0 }, target.focus, dtSec, {
    ...preset,
    eps: 0.001,
    velEps: 0.004,
  });
  const o = stepSpring({ value: current.open, velocity: current.vOpen ?? 0 }, target.open, dtSec, {
    ...preset,
    eps: 0.001,
    velEps: 0.004,
  });
  let focus = f.value;
  let vFocus = f.velocity;
  if (count !== null && Number.isFinite(count)) {
    const maxF = Math.max(0, Math.round(count) - 1);
    if (focus < 0) { focus = 0; vFocus = 0; }
    else if (focus > maxF) { focus = maxF; vFocus = 0; }
  }
  const open = clamp(o.value, 0, 1);
  const vOpen = open === o.value ? o.velocity : 0;
  return {
    focus,
    open,
    vFocus,
    vOpen,
    settled: f.settled && o.settled,
  };
}

/** Compute weighted book-spread destination from drag position and release velocity. */
export function flickSpread(focus, velocity, count, opts = {}) {
  const n = Math.max(1, Math.round(count));
  const detents = Array.from({ length: n }, (_, i) => i);
  return flickTarget(focus, velocity, { friction: 5.2, min: 0, max: n - 1, detents, detentBias: 0.36, ...opts });
}

/** Normalize spread metadata extracted from authored light-DOM <section> children. */
export function normalizeSpreads(rawSpreads) {
  return rawSpreads.map((s, i) => ({
    index: i,
    id: s.id || `spread-${i + 1}`,
    title: String(s.title || `Spread ${i + 1}`).trim(),
    caption: String(s.caption || '').trim(),
    scene: String(s.scene || '').trim(),
    floor: String(s.floor || '').trim(),
    cutout: String(s.cutout || '').trim(),
    spotLabel: String(s.spotLabel || 'Open notes').trim(),
    hasSpot: Boolean(s.hasSpot),
  }));
}
