// Rampon: dusk on the Goan shore. The pure half.
//
// Ported from asymmetrica-web/explorations/susegad/pieces/rampon.js (read
// only; never edited). makeScene(seed) decides everything about one evening
// (palms, sun, boat, birds) and is unchanged from the source: it was already
// pure. render.js owns the canvas, the sea's per-frame boil, and now the koel.
// Trimmed from the plate for the library port: the headland and the sand's
// stipple and tide lines are left out (decoration, not the scene's
// identity); the sea, shore, palms, boat and birds are the same techniques.

import { rng, windField, clamp, lerp, TAU } from '../../engine/index.js';

export const W = 1200, H = 800;

/**
 * How each register lives in this evening. quiet is a single still (no
 * boil, no wind, no birds in flight); warm boils gently, at half the frame
 * rate, with the palms swaying and a few birds; playful is the full plate,
 * boiling at 12fps with more birds, and (via `interactive` in index.js) a
 * click reseeds a new evening.
 */
export const LOOKS = {
  quiet: { fps: 0, wind: 0, birds: 0 },
  warm: { fps: 7, wind: 0.7, birds: 0.6 },
  playful: { fps: 12, wind: 1, birds: 1 },
};

/** A named random stream for a seed, matching the plate's own naming. */
const sk = (seed, name) => `${name}:${seed}`;

/** Everything about one evening: palms, sun, boat, birds. Pure, and memoised per seed. */
export function makeScene(seed) {
  const r = rng(sk(seed, 'rampon'));
  const warm = r.pick(['#e2a126', '#d6543a', '#e8872c', '#dc6a32']);
  const horizon = r.range(385, 450);
  const side = r.sign(); // which side the palms stand on
  const sunR = r.range(30, 46);
  const sun = { x: side < 0 ? r.range(600, 920) : r.range(280, 600), r: sunR };
  sun.y = horizon - r.range(-0.35, 1.7) * sunR;
  const shore = r.range(645, 690);

  const palms = [];
  const count = r.int(2, 3), base = side < 0 ? r.range(40, 200) : r.range(1000, 1160);
  for (let i = 0; i < count; i++) {
    const k = i === 0 ? r.range(0.95, 1.1) : r.range(0.6, 0.82);
    let edge = base + side * i * r.range(95, 175) + (i ? r.range(-20, 20) : 0);
    const h = r.range(470, 600) * k;
    const lean = -side * (i ? r.range(0.02, 0.3) : r.range(0.2, 0.42));
    if (edge + lean * h < 70 || edge + lean * h > W - 70) edge = base - side * r.range(120, 200);
    const nF = r.int(10, 13);
    palms.push({
      id: (typeof seed === 'number' ? seed : seed.length) * 10 + i, k, x: edge, y: r.range(815, 850), h,
      lean, bend: r.range(-0.06, 0.06), w: 17 * k,
      fronds: Array.from({ length: nF }, (_, j) => ({
        i: j, a: lerp(-Math.PI - 0.55, 0.55, (j + r.range(-0.3, 0.3)) / (nF - 1)),
        len: r.range(0.72, 1.05) * 150 * k, droop: r.range(0.5, 0.85),
      })),
      nuts: r.int(3, 5),
    });
  }
  palms.sort((a, b) => a.k - b.k);

  const u = r.range(0.3, 0.8);
  const boat = {
    x: side < 0 ? r.range(640, 960) : r.range(240, 560),
    y: lerp(horizon + 14, shore - 18, u), s: lerp(0.6, 1.1, u), dir: r.sign(), phase: r() * TAU,
  };
  const birdsAll = Array.from({ length: r.int(3, 6) }, () => ({
    x0: r() * W, y: r.range(horizon * 0.22, horizon * 0.7), v: r.range(6, 15) * r.sign(),
    s: r.range(5, 9), flap: r.range(4, 6.5), ph: r() * TAU,
  }));
  return {
    seed, warm, horizon, side, sun, shore, palms, boat, birdsAll,
    skyTone: r.range(0.35, 0.85), windDir: -side,
  };
}

const memo = new Map();
/** makeScene, memoised: the same seed always returns the same object. */
export function scene(seed = 1) {
  if (!memo.has(seed)) {
    if (memo.size > 8) memo.delete(memo.keys().next().value);
    memo.set(seed, makeScene(seed));
  }
  return memo.get(seed);
}

const swellMemo = new Map();
function swellParams(seed) {
  const s = typeof seed === 'object' && seed !== null ? seed.seed : seed;
  if (!swellMemo.has(s)) {
    if (swellMemo.size > 16) swellMemo.delete(swellMemo.keys().next().value);
    const r = rng(sk(s, 'swell'));
    const k1 = r.range(0.013, 0.018), w1 = r.range(1.05, 1.35), a1 = r.range(2.8, 3.6);
    swellMemo.set(s, {
      dir: r.sign(),
      k1, w1, a1, p1: r.range(0, TAU),
      k2: k1 * r.range(2.4, 3.1), w2: w1 * r.range(1.95, 2.35), a2: a1 * r.range(0.28, 0.38), p2: r.range(0, TAU),
    });
  }
  return swellMemo.get(s);
}

/**
 * Two-component directional coastal sea swell at x and time t (primary long
 * offshore swell + secondary shorter wind-chop). Pure and deterministic.
 * Returns { heave, slope, pitch, foam } — all zero when wind <= 0.
 */
export function swellAt(x, t, seed = 1, wind = 1) {
  if (!wind || wind <= 0 || !Number.isFinite(wind)) return { heave: 0, slope: 0, pitch: 0, foam: 0 };
  const p = swellParams(seed), w = clamp(wind, 0, 2);
  const s1 = Math.pow(w, 0.72), s2 = w * (0.45 + 0.55 * w);
  const th1 = p.dir * p.k1 * x - p.w1 * t + p.p1;
  const th2 = p.dir * p.k2 * x - p.w2 * t + p.p2;
  const heave = s1 * p.a1 * (Math.sin(th1) + 0.14 * Math.sin(2 * th1)) + s2 * p.a2 * Math.sin(th2);
  const slope = s1 * p.a1 * p.dir * p.k1 * (Math.cos(th1) + 0.28 * Math.cos(2 * th1)) + s2 * p.a2 * p.dir * p.k2 * Math.cos(th2);
  const pitch = -Math.atan(slope * 0.85);
  const crest = clamp((heave / (p.a1 + p.a2) + 0.15) / 1.15);
  const steep = clamp(Math.abs(slope) / 0.08);
  const foam = clamp(crest * (0.42 + 0.58 * steep) * clamp(w));
  return { heave, slope, pitch, foam };
}

const windMemo = new Map();
/** One travelling coastal wind field for this evening's shore. Pure, stateless, seekable. */
export function shoreWind(S) {
  const s = S?.seed ?? 1, dir = S?.windDir ?? 1;
  const key = `${s}|${dir}`;
  if (!windMemo.has(key)) {
    if (windMemo.size > 8) windMemo.delete(windMemo.keys().next().value);
    windMemo.set(key, windField(s, {
      spectrum: 'sea',
      meanSpeed: 0.28,
      gustStrength: 1.15,
      dirDeg: dir > 0 ? 0 : 180,
      speed: 145,
      center: W / 2,
      span: W + 240,
    }));
  }
  return windMemo.get(key);
}

// Causal damped cantilever taps (trunk lags behind passing gusts and rebounds smoothly).
const TAPS = [0, 0.35, 0.75, 1.25, 1.85];
const WEIGHTS = [0.16, 0.34, 0.29, 0.15, 0.06];

/** How far a palm leans into the travelling wind at time t, with cantilever lag. Pure. */
export function palmSway(p, t, S, wind) {
  if (!wind || wind <= 0) return 0;
  const field = shoreWind(S), kScale = 0.75 + 0.35 * (p.k ?? 1);
  let lagged = 0, nowSpeed = 0;
  for (let i = 0; i < TAPS.length; i++) {
    const sp = field.at(p.x, 0, t - TAPS[i] * kScale).speed;
    if (i === 0) nowSpeed = sp;
    lagged += WEIGHTS[i] * sp;
  }
  const dir = S?.windDir ?? 1;
  const raw = (lagged * 0.068 + (nowSpeed - lagged) * 0.022) * wind * dir;
  return 0.17 * Math.tanh(raw / 0.17);
}

/** Articulated trunk lean + per-frond dynamic droop, whip, and leaflet flutter at time t. Pure. */
export function palmPose(p, t, S, wind) {
  const sway = palmSway(p, t, S, wind);
  if (!wind || wind <= 0) {
    return {
      sway: 0, gust: 0, speed: 0,
      fronds: p.fronds.map(f => ({ angle: f.a, droop: f.droop, bendW: 0, whip: 0, flutter: 0 })),
    };
  }
  const field = shoreWind(S), crownX = p.x + (p.lean ?? 0) * (p.h ?? 0);
  const wNow = field.at(crownX, 0, t), wLag = field.at(crownX, 0, t - 0.22);
  const dir = S?.windDir ?? 1, gRate = wNow.gust - wLag.gust;
  const fronds = p.fronds.map(f => {
    const freq = 0.85 + 0.35 * ((f.i * 0.6180339887) % 1);
    const ph = (p.id ?? 1) * 1.7 + f.i * 2.39996;
    const align = Math.cos(f.a) * dir;
    const osc = Math.sin(TAU * freq * t + ph) * 0.65 + Math.sin(TAU * freq * 1.618 * t + ph * 1.9) * 0.35;
    const whip = osc * (0.045 + 0.14 * clamp(wNow.gust, 0, 1.6)) * wind + clamp(gRate, -0.8, 0.8) * 0.07 * wind;
    const angle = f.a + sway * 1.35 + dir * (0.06 * wNow.speed + 0.08 * wNow.gust * (0.65 - 0.35 * align)) * wind + whip * 0.75;
    const droop = Math.max(0.18, f.droop + (-0.14 * align * wNow.gust + 0.12 * osc * (0.28 + wNow.gust)) * wind);
    const bendW = dir * wind * (0.14 + 0.30 * wNow.speed + 0.25 * wNow.gust) + whip * 0.12;
    const flutter = wind * (0.25 + 0.75 * clamp(wNow.speed, 0, 1.5));
    return { angle, droop, bendW, whip, flutter };
  });
  return { sway, gust: wNow.gust * wind, speed: wNow.speed * wind, fronds };
}

/** The birds actually on screen this register: a fraction of the seed's full flock. */
export function visibleBirds(S, birdsFactor) {
  return S.birdsAll.slice(0, Math.round(S.birdsAll.length * clamp(birdsFactor)));
}

/**
 * A bird's x position at time t, wrapping smoothly off both edges. Pure and
 * shared: render.js draws from it, and the koel soundscape (which needs no
 * hook into the renderer at all, unlike Paus's rain) calls it to know when a
 * bird is actually crossing the sky.
 */
export function birdX(bird, t) {
  return (((bird.x0 + t * bird.v) % (W + 200)) + W + 200) % (W + 200) - 100;
}

/**
 * The per-frame description: which evening, how the register lives in it,
 * and the wind/bird factors render.js scales its own time-varying drawing by.
 */
export function model({ time = 0, seed = 1, register = 'warm' } = {}) {
  const look = LOOKS[register] || LOOKS.warm;
  const S = scene(seed);
  return {
    seed, time, register, look, S,
    birds: visibleBirds(S, look.birds),
    swell: swellAt(S.boat.x, time, seed, look.wind),
    palms: S.palms.map(p => palmPose(p, time, S, look.wind)),
  };
}
