// Chai: three small things. The pure half.
//
// Ported from asymmetrica-web/explorations/susegad/pieces/chai.js (read only;
// never edited). The steam's curl field and streamlines, the wisp windows,
// the tulsi creeper's geometry and its leaf shape are the plate's own pure
// code, unchanged. The port adds the steam's schedule, the vine's growth, the
// registers and model(). No DOM in any of it.

import { rng, makeNoise, N, clamp, phase, ease, TAU, measure, smoothstep } from '../../engine/index.js';

export const W = 1200, H = 520;
export const INK = '#1d2742';
export const GROUND = 388;
export const GLASS = { cx: 200, top: 240, bottom: GROUND - 2, rt: 52, rb: 40, level: 272 };
export const DIYA = { cx: 574, rim: 342, rx: 76, ry: 36 };
export const SPOUT = [DIYA.cx + DIYA.rx + 20, DIYA.rim - 22];
export const FLAME = { x: SPOUT[0] - 8, y: SPOUT[1] - 4 };
export const VINE = { x0: 830, x1: 1150, y: 356 };


// ── Pure core (the plate's own) ─────────────────────────────────────────────

const field = makeNoise(77);
const FS = 0.011;
/** Curl of a scalar noise potential: a swirling, divergence-free flow. */
export function curl(x, y, t, z) {
  const e = 1, psi = (a, b) => field(a * FS, b * FS + t * 0.22, z + t * 0.1);
  return [(psi(x, y + e) - psi(x, y - e)) / (2 * e * FS), -(psi(x + e, y) - psi(x - e, y)) / (2 * e * FS)];
}
/** Trace a rising streamline through the curl field with thermal buoyancy and optional pointer wake. */
export function streamline(x, y, t, z, steps = 90, step = 2.2, drift = 0.55, wake = null) {
  const pts = [[x, y]];
  const R = 42, R2 = 2 * R * R, maxR2 = (R * 3.5) * (R * 3.5);
  const hasWake = Boolean(wake && Number.isFinite(wake.x) && Number.isFinite(wake.y) && (wake.strength ?? 1) > 0);
  const wStrength = hasWake ? clamp(wake.strength ?? 1, 0, 2) : 0;
  const wvx = hasWake ? (wake.vx || 0) : 0, wvy = hasWake ? (wake.vy || 0) : 0;
  const wSpeed = Math.hypot(wvx, wvy);
  const wux = wSpeed > 1e-6 ? wvx / wSpeed : 0, wuy = wSpeed > 1e-6 ? wvy / wSpeed : 0;
  const wMag = wSpeed > 1e-6 ? (wSpeed / (wSpeed + 1.2)) * wStrength : 0;
  const swirlAmp = 0.4 * wux * wMag + 0.18 * wStrength;

  for (let i = 0; i < steps; i++) {
    const u = i / steps;
    const [cx, cy] = curl(x, y, t, z);
    // Thermal buoyancy: narrower and crisper off the hot tea, broadening into slower ambient eddies higher up
    const spread = 0.24 + 0.45 * u + 0.68 * u * u;
    const buoy = 1.22 - 0.34 * u;
    const ds = step * (1 + 0.22 * Math.exp(-u * 2.8) - 0.14 * u);
    let vx = cx * drift * spread;
    let vy = -buoy + cy * drift * (0.22 + 0.16 * u);

    if (hasWake) {
      const dx = x - wake.x, dy = y - wake.y, r2 = dx * dx + dy * dy;
      if (r2 < maxR2) {
        const falloff = Math.exp(-r2 / R2) * (1 - smoothstep(R * 2.4, R * 3.5, Math.sqrt(r2)));
        vx += (wux * wMag * 0.55 - (dy / R) * swirlAmp) * falloff;
        vy += (wuy * wMag * 0.35 + (dx / R) * swirlAmp * 0.5) * falloff;
      }
    }

    vy = Math.min(-0.22, vy);
    const l = Math.hypot(vx, vy) || 1;
    x += (vx / l) * ds; y += (vy / l) * ds;
    pts.push([x, y]);
  }
  return pts;
}

/** The visible slice of a wisp at `age`: a window sliding up its streamline. */
export function wispWindow(pts, age, life, rate = 38, len = 70) {
  const step = 2.2, head = Math.min(pts.length - 1, Math.floor((age * rate) / step));
  const tail = Math.max(0, head - Math.floor((len * (0.7 + 0.5 * (age / life))) / step));
  return pts.slice(tail, head + 1);
}

export function vineGeometry() {
  const pts = [];
  for (let x = VINE.x0; x <= VINE.x1; x += 4) {
    const u = (x - VINE.x0) / (VINE.x1 - VINE.x0);
    pts.push([x, VINE.y - 6 * Math.sin(u * TAU * 1.6 + 0.4) * (0.4 + 0.6 * u) - 3 * N(u * 3, 5.5)]);
  }
  const stem = measure(pts);
  const r = rng('tulsi'), leaves = [], curls = [];
  let d = 26, side = 1;
  while (d < stem.length - 34) {
    leaves.push({ d, side, len: r.range(22, 28), wid: r.range(12, 15), open: r.range(0.75, 1.15) });
    if (r.chance(0.35)) leaves.push({ d: d + 3, side: -side, len: r.range(15, 19), wid: r.range(9, 11), open: r.range(0.8, 1.2) });
    if (r.chance(0.22)) curls.push({ d: d + 12, side: -side, r: r.range(6, 9) });
    d += r.range(28, 38); side = -side;
  }
  return { stem, leaves, curls };
}
export const VINE_GEO = vineGeometry();

/** Tulsi leaf: ovate, soft point, in local coords along +x. */
export function leafShape(len, wid) {
  const out = [];
  for (let i = 0; i <= 16; i++) { const u = i / 16; out.push([u * len, (wid / 2) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 0.85)]); }
  for (let i = 15; i > 0; i--) { const u = i / 16; out.push([u * len, -(wid / 2) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 0.85)]); }
  return out;
}
export const place = (pts, x, y, a, s = 1) => pts.map(([px, py]) => [x + (px * Math.cos(a) - py * Math.sin(a)) * s, y + (px * Math.sin(a) + py * Math.cos(a)) * s]);


// ── What the port adds ───────────────────────────────────────────────────────

/**
 * Thermal convection state for the clay diya flame: slow breathing buoyancy,
 * subtle 6-9 Hz tip lick (bounded, no strobing), smooth draft lean, and warm halo pulse.
 */
export function flameState(t, lean = 0, lit = 1) {
  const L = typeof lit === 'boolean' ? (lit ? 1 : 0) : clamp(Number.isFinite(lit) ? lit : 0, 0, 1.25);
  if (L <= 0.01) {
    return { lit: 0, h: 0, w: 0, lean: 0, tipX: FLAME.x, tipY: FLAME.y - 2, flicker: 1, haloPulse: 1, haloRadius: 0, haloAlpha: 0 };
  }
  const effLean = 24 * Math.tanh((Number.isFinite(lean) ? lean : 0) / 24);
  const breath = 0.06 * Math.sin(t * 2.3 + 0.4) + 0.055 * clamp(N(t * 2.1, 1.1), -1, 1);
  const lick = 0.026 * Math.sin(t * TAU * 6.8 + 0.7) + 0.022 * clamp(N(t * 8.1, 2.2), -1, 1);
  const flicker = 1 + clamp(breath + lick, -0.14, 0.14);
  const drop = Math.min(10, effLean * effLean * 0.015);
  const h = Math.max(12 * L, 56 * L * flicker - drop * L);
  const w = 10 * Math.min(1, 0.4 + L * 0.6) * (1 + clamp(0.045 * N(t * 2.6, 3.3) - 0.25 * (flicker - 1), -0.08, 0.08));
  const sway = 2.4 * clamp(N(t * 1.6, 4.4), -1, 1) + 1.0 * Math.sin(t * 1.9 + 1.2);
  const tipLick = 1.2 * Math.sin(t * TAU * 7.4 + 0.3) + 0.85 * clamp(N(t * 8.4, 5.5), -1, 1);
  const tipX = FLAME.x + effLean + sway + tipLick;
  const tipY = FLAME.y - 2 - h;
  const haloPulse = 1 + clamp(0.07 * Math.sin(t * 2.3 - 0.3) + 0.045 * clamp(N(t * 1.7, 6.6), -1, 1), -0.11, 0.11);
  return {
    lit: L,
    h,
    w,
    lean: effLean,
    tipX,
    tipY,
    flicker,
    haloPulse,
    haloRadius: 150 * (0.94 + 0.06 * haloPulse),
    haloAlpha: 0.28 * L * haloPulse,
  };
}

/** The steam: a wisp born every 0.85 s, each living 4.6 s. Which are alive at t, and how old. */
export const STEAM = { life: 4.6, period: 0.85 };
export function wispsAt(t) {
  const { life, period } = STEAM, out = [];
  const first = Math.max(0, Math.floor((t - life) / period)), last = Math.floor(t / period);
  for (let i = first; i <= last; i++) { const age = t - i * period; if (age >= 0 && age <= life) out.push({ i, age, alpha: Math.pow(Math.sin(Math.PI * (age / life)), 1.2) * 0.62 }); }
  return out;
}

/** How far the creeper has grown along its rule, 0 to 1, a time since it began: 3.4 s, eased. */
export const VINE_DUR = 3.4;
export const vineGrowth = local => ease.inOutSine(phase(local, 0, VINE_DUR));

/** How each register lives: steam and flicker pace, and whether a hand may touch the lamp and the vine. */
export const LOOKS = {
  quiet: { pace: 0, hand: false },
  warm: { pace: 0.8, hand: false },
  playful: { pace: 1, hand: true },
};

/** The plate's still: the steam rising, the lamp lit, the creeper grown and in flower. */
export const STILL_TIME = 6.2;

/**
 * @param {{ time?: number, seed?: number, register?: string, params?: Record<string, any>, W?: number, H?: number }} [args]
 */
export function model({ time = 0, seed = 1, register = 'warm', params = {} } = {}) {
  const look = LOOKS[register] || LOOKS.warm;
  const t = STILL_TIME + (time - STILL_TIME) * (look.pace || 1);
  return { time, t, seed, register, look, lit: params.lit !== false };
}
