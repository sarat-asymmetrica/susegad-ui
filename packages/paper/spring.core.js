// Pure spring-damper and flick-momentum kinematics for Susegad paper structures (zero DOM).
const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const fin = Number.isFinite;

/** Register-calibrated spring presets (quiet: instant; warm: critically damped; playful: slight bounce). */
export const PAPER_SPRING = Object.freeze({
  quiet: Object.freeze({ stiffness: 0, damping: 1, instant: true }),
  warm: Object.freeze({ stiffness: 225, damping: 30, instant: false }),
  playful: Object.freeze({ stiffness: 260, damping: 21, instant: false }),
});

/** Select spring preset for register and motion preference. */
export const resolvePaperSpring = (register = 'warm', still = false) =>
  (still || register === 'quiet' ? PAPER_SPRING.quiet : PAPER_SPRING[register] || PAPER_SPRING.warm);

/** Advance a 1D spring `{ value, velocity }` toward `target` over `dt` seconds with sub-stepping. */
export function stepSpring(state, target, dt, opts = {}) {
  const { stiffness = 225, damping = 30, maxStep = 1 / 120, eps = 1e-3, velEps = 5e-3, instant = false } = opts;
  const t = fin(target) ? target : 0;
  let x = typeof state === 'number' ? state : (fin(state?.value) ? state.value : t);
  let v = typeof state === 'number' ? 0 : (fin(state?.velocity) ? state.velocity : 0);
  if (instant || !fin(stiffness) || stiffness <= 0) return { value: t, velocity: 0, settled: true };

  const totalDt = clamp(Number(dt) || 0, 0, 0.1);
  if (totalDt <= 0) {
    return Math.abs(t - x) <= eps && Math.abs(v) <= velEps
      ? { value: t, velocity: 0, settled: true }
      : { value: x, velocity: v, settled: false };
  }

  const steps = Math.max(1, Math.ceil(totalDt / Math.max(1 / 480, Number(maxStep) || 1 / 120)));
  const h = totalDt / steps;
  const c = Math.max(0, Number(damping) || 0);
  for (let i = 0; i < steps; i++) {
    v += (stiffness * (t - x) - c * v) * h;
    x += v * h;
  }
  return Math.abs(t - x) <= eps && Math.abs(v) <= velEps
    ? { value: t, velocity: 0, settled: true }
    : { value: x, velocity: v, settled: false };
}

/** Compute momentum coast destination clamped to `[min, max]`, snapping to `detents` with `detentBias`. */
export function flickTarget(value, velocity = 0, opts = {}) {
  const { friction = 5.5, min = -Infinity, max = Infinity, detents = null, detentBias = 0.35 } = opts;
  const x = fin(value) ? value : 0;
  const v = fin(velocity) ? velocity : 0;
  const lo = fin(min) ? min : -Infinity;
  const hi = fin(max) ? max : Infinity;
  const coast = clamp(x + v / Math.max(0.25, Number(friction) || 5.5), lo, hi);
  if (!Array.isArray(detents) || !detents.length) return coast;

  const stops = detents.map(Number).filter(d => fin(d) && d >= lo - 1e-9 && d <= hi + 1e-9).map(d => clamp(d, lo, hi)).sort((a, b) => a - b);
  if (!stops.length) return coast;
  if (stops.length === 1 || coast <= stops[0]) return stops[0];
  if (coast >= stops.at(-1)) return stops.at(-1);

  let idx = 0;
  while (idx < stops.length - 2 && stops[idx + 1] < coast) idx++;
  const a = stops[idx], b = stops[idx + 1], span = b - a;
  if (span <= 1e-9) return a;

  const th = 0.5 - clamp(Number(detentBias) || 0, 0, 1) * 0.35;
  if (v > 0.05) return (coast - a) / span >= th ? b : a;
  if (v < -0.05) return (b - coast) / span >= th ? a : b;
  return coast - a <= b - coast ? a : b;
}
