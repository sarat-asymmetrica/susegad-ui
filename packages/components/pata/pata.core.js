// Pure state & keyboard navigation core for <sg-pata> (unrolling painted scroll between wooden rollers).
import { pataState, rollerRadius } from '../../paper/roller.core.js';
import { resolvePaperSpring, stepSpring, flickTarget } from '../../paper/spring.core.js';

export { pataState, rollerRadius };

/** Clamp scroll progress cleanly into [0, 1]. */
export function clampProgress(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

/** Handle keyboard stepping through scroll landmarks or fractional progress. */
export function handlePataKey(key, { progress = 0, stops = 4 } = {}) {
  const step = 1 / Math.max(1, stops - 1);
  const p = clampProgress(progress);
  if (key === 'ArrowRight' || key === 'ArrowDown' || key === 'PageDown') return clampProgress(p + step);
  if (key === 'ArrowLeft' || key === 'ArrowUp' || key === 'PageUp') return clampProgress(p - step);
  if (key === 'Home') return 0;
  if (key === 'End') return 1;
  return null;
}

/** Human-readable status text naming the active stop and percentage unrolled. */
export function scrollStatus(progress, stops) {
  const p = clampProgress(progress);
  const pct = Math.round(p * 100);
  if (!stops.length) return `Unrolled ${pct}%`;
  const idx = Math.min(stops.length - 1, Math.round(p * (stops.length - 1)));
  return `${stops[idx].title} (${idx + 1} / ${stops.length}, ${pct}%)`;
}

/** Map physical roller radius to visible CSS cylinder width in pixels. */
export function rollerWidth(radius, { coreRadius = 12, baseWidth = 22, gain = 5.4, min = 20, max = 48 } = {}) {
  const r = Number.isFinite(radius) ? radius : coreRadius;
  const w = Math.round(baseWidth + Math.max(0, r - coreRadius) * gain);
  return Math.max(min, Math.min(max, w));
}

/** Compute horizontal strip offset in pixels for a given progress, strip width, and viewport width. */
export function stripOffset(progress, stripWidth, viewportWidth) {
  const p = clampProgress(progress);
  const travel = Math.max(0, (Number(stripWidth) || 0) - (Number(viewportWidth) || 0));
  return p * travel;
}

/** Advance scroll roller inertia `{ value, velocity }` toward `target` over `dtSec`. */
export function stepPata(state, target, dtSec, { register = 'warm', still = false } = {}) {
  const t = clampProgress(target);
  const preset = resolvePaperSpring(register, still);
  const res = stepSpring(state, t, dtSec, { ...preset, eps: 5e-4, velEps: 3e-3 });
  const value = clampProgress(res.value);
  const velocity = value === res.value ? res.velocity : 0;
  return { value, velocity, settled: res.settled || (value === t && velocity === 0) };
}

/** Compute wooden-roller coast destination clamped to `[0, 1]`. */
export function flickPata(progress, velocity, opts = {}) {
  return flickTarget(clampProgress(progress), velocity, { friction: 4.8, min: 0, max: 1, ...opts });
}
