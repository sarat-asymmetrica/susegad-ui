// Maad: coconut palms on a Goan shore at dusk. The pure half.
//
// A scene of several palms standing under one wind. Each palm is a coconut grown from botany (packages/palm:
// 27 to 33 fronds on a golden spiral, a rooted cantilever trunk, nuts in bunches); the wind is the engine's
// windField, so a gust crosses the shore and reaches each palm in turn. Everything here is a function of
// (seed, time, register, wind): no stored state, so seeking is free and the still is just t = 0 with no wind.
//
// The model places the palms and works out what each one feels. The renderer draws.

import { rng, windField } from '../../engine/index.js';
import { coconut, palmWind, posePalm } from '../../palm/palm.js';

export const W = 1200, H = 700;
export const STILL_TIME = 0;
/** Horizon and the edge of the sand, in frame units. */
export const HORIZON = 290, SAND_Y = 538;
/**
 * A palm is a picture (baked once) while no gust is near it. Two thresholds on the strongest gust at its foot over
 * the last ten seconds, so a gust hovering at the line cannot make it flip: it turns to a picture only after
 * `gmax` has stayed under CALM for HOLD seconds running, and turns live again when `gmax` goes over LEAVE.
 */
export const CALM = 0.05, LEAVE = 0.08, HOLD = 1;

/**
 * How each register lives on the shore. quiet is the shore still, in ink alone, nothing moving. warm is the
 * wind and the palms answering it, with sand lifting at the feet. playful adds dry leaflets let go from the
 * dead fronds, the gust's brush marks on the sky and sea, and a koel that flits between palms now and then.
 * `fps` is the pace the inked lines re-roll at (the boil); `flutter` scales the leaflets' shiver.
 */
export const LOOKS = {
  quiet: { wind: 0, flutter: 0.6, fps: 0, marks: false, dust: false, leaves: false, koel: false },
  warm: { wind: 1, flutter: 1, fps: 7, marks: true, dust: true, leaves: false, koel: false },
  playful: { wind: 1, flutter: 1.7, fps: 12, marks: true, dust: true, leaves: true, koel: true },
};

/** A palm's bitmap, in frame units: R to either side of the foot, T above it, B below. Wide enough for the crown at full lean, tall enough for the spear. */
export const palmBox = h => ({ R: h * 0.85, T: h * 1.5, B: h * 0.12 });

/** The palms of one evening: where they stand, how tall, which way the sun is. Pure; memoised per seed. */
const layouts = new Map();
export function layout(seed = 1) {
  if (layouts.has(seed)) return layouts.get(seed);
  const r = rng(`maad:${seed}`);
  const sunSide = r.sign(); // -1: the sun is low on the left, +1: on the right. The palms are lit from it.
  const n = r.int(4, 5), palms = [];
  for (let i = 0; i < n; i++) {
    const h = r.range(0.82, 1.1) * 340;
    const base = 548 + (i % 2) * 18 + r.range(-6, 6), x = 120 + i * ((W - 240) / (n - 1)) + r.range(-30, 30), z = r.range(-60, 60);
    const palm = coconut(`${seed}:${i}`, { x, z });
    const rest = posePalm(palm, null, 0, { detail: 0.45 });
    // a dry leaflet lets go from the middle of the dead frond (or the oldest, if none is dead)
    const dead = rest.fronds.find(f => f.dead) ?? rest.fronds[rest.fronds.length - 1], m = dead.rachis[Math.min(8, dead.rachis.length - 1)];
    palms.push({ i, x, z, h, base, palm, rest, origin: [m[0], m[1]] });
  }
  // far to near: the lower the foot, the nearer the palm
  const order = palms.map((p, k) => k).sort((a, b) => palms[a].base - palms[b].base);
  const out = { seed, sunSide, palms, order, horizon: HORIZON, sandY: SAND_Y };
  if (layouts.size > 8) layouts.delete(layouts.keys().next().value);
  layouts.set(seed, out);
  return out;
}

/** One wind for the shore, in frame units. strength 1 is the default breeze; 0 is none; 2 a stiff one. */
const fields = new Map();
export function shoreWind(seed = 1, strength = 1) {
  const key = `${seed}|${strength}`;
  if (!fields.has(key)) {
    if (fields.size > 8) fields.delete(fields.keys().next().value);
    fields.set(key, windField(seed, { gustStrength: strength, meanSpeed: 0.2 * Math.min(1, strength), center: W / 2, span: W + 200 }));
  }
  return fields.get(key);
}

/** The wind a palm feels when only the breeze blows: for the picture it is baked to while no gust is near. */
const calmMemo = new Map();
export function calmWind(field, palm) {
  const k = `${palm.seed}|${field.meanSpeed}`;
  if (!calmMemo.has(k)) {
    const m = field.meanSpeed, F = n => new Float64Array(n).fill(m * m);
    if (calmMemo.size > 64) calmMemo.delete(calmMemo.keys().next().value);
    calmMemo.set(k, { t: 0, dx: 1, dz: 0, speed: m, gust: 0, gmax: 0, slow: F(41), fast: F(37) });
  }
  return calmMemo.get(k);
}

// The decision is made on a grid of 0.25 s (the wind's own slow step) from the wind's history alone: walk the last
// LOOK seconds from "live", and see where the rule leaves the palm. No state is carried between frames, so a seek
// gives the same answer as playing there. The gust at each grid point is a pure function, so it is kept once.
const GRID = 0.25, SPAN = 40, LOOK = 12;
const gusts = new WeakMap();
function gustAt(field, palm, i) {
  let m = gusts.get(field);
  if (!m) gusts.set(field, m = new Map());
  const k = `${palm.x}|${palm.z}|${i}`;
  let g = m.get(k);
  if (g === undefined) {
    if (m.size > 20000) m.clear();
    m.set(k, g = field.at(palm.x, palm.z, i * GRID).gust);
  }
  return g;
}
/** Is this palm a picture at time t? (hysteresis: see CALM) */
export function isBaked(field, palm, t) {
  const end = Math.floor(t / GRID);
  let baked = false, run = 0;
  for (let i = end - Math.round(LOOK / GRID); i <= end; i++) {
    let m = 0;
    for (let j = i - SPAN; j <= i; j++) { const g = gustAt(field, palm, j); if (g > m) m = g; }
    if (m < CALM) { run += GRID; if (run >= HOLD) baked = true; }
    else { run = 0; if (m > LEAVE) baked = false; }
  }
  // the grid is a quarter-second behind; a gust that has just arrived turns the palm live without waiting for it
  return baked && field.at(palm.x, palm.z, t).gust <= LEAVE;
}

/**
 * The per-frame description: the evening, how the register lives in it, and what each palm feels.
 * `winds[i]` is null where nothing blows (quiet, or wind 0), so the renderer draws the rest pose.
 */
export function model({ time = 0, seed = 1, register = 'warm', params = {} } = {}) {
  const look = LOOKS[register] || LOOKS.warm;
  const strength = params?.wind ?? 1;
  const L = layout(seed), field = shoreWind(seed, strength);
  const blows = look.wind > 0 && strength > 0;
  const winds = blows ? L.palms.map(p => palmWind(field, p.palm, time)) : null;
  const baked = winds ? L.palms.map((p, k) => isBaked(field, p.palm, time)) : null;
  return { seed, time, register, look, strength, L, field, winds, baked, settled: !blows };
}
