// Palm, the pure half: a coconut palm grown from botanical rules, answering the
// engine's wind. Plain JS, runs in Node, no canvas, no stored state.
//
//   coconut(seed, opts)      -> the palm's anatomy (trunk curve, fronds by age, bunches)
//   palmWind(field, palm, t) -> what one palm feels at time t (two short drive histories)
//   sway(...)                -> closed-form damped response: trunk slow, frond faster, leaflet flutter
//   posePalm(palm, wind, t)  -> the palm drawn at time t, projected to the picture plane
//
// Units: the palm is grown at height 1 (times opts.height); posePalm returns
// picture coordinates with y DOWN, origin at the base of the trunk, in those
// units. The wind is the engine's windField (packages/engine/src/wind.js), in
// the world of whoever places the palms (the maad scene uses pixels of its
// frame). Everything is a function of (seed, t): seeking is free and a still
// is just t = 0 with no wind.

import { rng, clamp, lerp, smoothstep, TAU } from '../engine/index.js';

const GOLDEN = (137.50776405 * Math.PI) / 180;
const DEG = Math.PI / 180;
const PITCH = 0.2; // the camera looks a little up: near things sit lower

// ── The palm ──────────────────────────────────────────────────────────────

/**
 * A coconut palm from its seed. Pure and deterministic.
 * @param {number|string} seed
 * @param {{ height?: number, fronds?: number, handed?: 1|-1, lean?: number, view?: number, x?: number, z?: number }} [o]
 *   x, z: where it stands in the wind field's world (used by palmWind).
 */
export function coconut(seed, o = {}) {
  const r = rng(`coconut:${seed}`);
  const height = (o.height ?? 1) * r.range(0.93, 1.07);
  const handed = o.handed ?? r.sign();
  const N = o.fronds ?? r.int(27, 33);
  const view = o.view ?? 0;

  // Trunk: heading from vertical. Lean is concentrated at the base and the
  // stem straightens toward the light, with a slow second wave so no two
  // palms are the same curve. Integrated by arc length, so it never stretches.
  const lean0 = r.sign() * r.range(0.1, 0.4) * (o.lean ?? 1);
  const wavePh = r.range(0, TAU), waveF = r.range(0.9, 1.8), waveA = r.range(0.02, 0.06);
  const kinkAt = r.range(0.04, 0.2), kink = r.range(-0.1, 0.1);
  const zDrift = r.range(-0.12, 0.12);
  const heading = s => lean0 * Math.pow(1 - s, 1.7) + waveA * Math.sin(s * Math.PI * waveF + wavePh)
    + kink * Math.exp(-(((s - kinkAt) / 0.07) ** 2)) + 0.03 * Math.sign(lean0) * s;
  const NT = 40, trunk = { s: [], x: [], y: [], z: [], w: [] };
  let tx = 0, ty = 0;
  const w0 = 0.017; // half-width of a 20-m stem drawn a touch fat, in heights
  for (let i = 0; i <= NT; i++) {
    const s = i / NT;
    if (i) { const h = heading(s); tx += Math.sin(h) * height / NT; ty += Math.cos(h) * height / NT; }
    // bole flare at the foot, then a slow taper, a hair of swelling mid-way
    const flare = 1 + 1.15 * Math.exp(-s / 0.028), taper = lerp(1, 0.74, s) * (1 + 0.05 * Math.sin(s * 9 + wavePh));
    trunk.s.push(s); trunk.x.push(tx); trunk.y.push(ty); trunk.z.push(zDrift * height * s * s);
    trunk.w.push(w0 * height * flare * taper);
  }
  // leaf scars: dense low (old, close-set), a little open higher, tight again under the crown
  const rings = [];
  for (let s = 0.012; s < 0.985;) {
    rings.push(s);
    s += (0.0105 + 0.006 * smoothstep(0.05, 0.5, s) - 0.003 * smoothstep(0.85, 1, s)) * r.range(0.8, 1.25);
  }
  // roots: a few stub roots fanning from the bole
  const nRoots = r.int(5, 8);
  const roots = Array.from({ length: nRoots }, (_, i) => ({
    a: lerp(-1, 1, (i + r.range(-0.25, 0.25)) / (nRoots - 1)), len: r.range(0.03, 0.07) * height, lift: r.range(0.01, 0.03),
  }));

  // Fronds: k = 0 is the spear leaf, k = N-1 the oldest. Azimuth walks the
  // golden angle, so the crown is a ball, not a fan; elevation, arch, length
  // and stiffness are all functions of age.
  const nDead = r.int(1, 2), az0 = r.range(0, TAU);
  const L0 = 0.36 * height;
  const fronds = [];
  for (let k = 0; k < N; k++) {
    const a = k / (N - 1);
    const dead = k >= N - nDead;
    const grow = smoothstep(0, 4.5, k);
    const e0 = (dead ? -48 + r.range(-8, 8) : lerp(84, -30, Math.pow(a, 0.6)) + r.range(-5, 5)) * DEG;
    const bend = dead ? r.range(0.9, 1.25) : lerp(0.12, 1.5, a) * r.range(0.9, 1.12);
    const M = r.int(36, 46);
    const lphase = new Float32Array(M * 2), miss = new Uint8Array(M * 2);
    for (let i = 0; i < M * 2; i++) lphase[i] = r() * TAU;
    // splits: runs of leaflets missing or torn, more on old fronds
    const tear = dead ? 0.55 : lerp(0.0, 0.2, a);
    for (let i = 0; i < M * 2;) {
      if (r() < tear * 0.12) { const run = r.int(2, dead ? 7 : 4); for (let j = 0; j < run && i + j < M * 2; j++) miss[i + j] = 1; i += run; } else i++;
    }
    fronds.push({
      k, age: a, dead, M,
      az: az0 + handed * k * GOLDEN + r.range(-0.07, 0.07),
      e0, bend,
      len: L0 * lerp(0.42, 1, grow) * r.range(0.93, 1.07) * (a > 0.85 && !dead ? 0.94 : 1) * (dead ? 0.85 : 1),
      stiff: dead ? 0.1 : clamp(Math.pow(1 - a, 0.8) * 0.95 + 0.06),
      open: lerp(0.1, 1.0, smoothstep(0, 0.4, a)) + r.range(-0.05, 0.05), // leaflet angle off the rachis
      lift: lerp(1.2, -0.95, smoothstep(0, 0.8, a)) + r.range(-0.12, 0.12), // V of the leaflet pair: up when young, hanging when old
      lmax: lerp(0.5, 1, grow) * (dead ? 0.7 : 1),
      f: r.range(0.78, 1.4), zeta: r.range(0.14, 0.32), ph: r.range(0, TAU),
      lphase, miss,
      base: heightOnAxis(a, height), twist: r.range(-0.12, 0.12),
    });
  }

  // Bunches: nuts in clusters on branched stalks, under the middle fronds
  const nB = r.int(3, 5), bunches = [], used = new Set();
  while (bunches.length < nB) {
    const k = r.int(Math.round(N * 0.3), Math.round(N * 0.66));
    if (used.has(k)) continue;
    used.add(k);
    const n = r.int(7, 13), nuts = [];
    for (let i = 0; i < n; i++) {
      const u = i / n, ang = u * GOLDEN * 5 + r.range(-0.3, 0.3), rad = 0.0085 * height * (0.4 + 0.6 * Math.sqrt(u + 0.15));
      nuts.push({ x: Math.cos(ang) * rad * 1.6, y: -u * 0.045 * height + r.range(-0.004, 0.004) * height, z: Math.sin(ang) * rad * 1.6, r: r.range(0.0125, 0.0165) * height, c: r.range(0, 1), u });
    }
    bunches.push({ k, stalk: r.range(0.035, 0.055) * height, out: r.range(0.014, 0.03) * height, nuts, f: r.range(0.7, 1.1), ph: r.range(0, TAU) });
  }
  // Spathes: pale flower sheaths among the young fronds
  const spathes = Array.from({ length: r.int(1, 2) }, () => ({ k: r.int(2, 6), len: r.range(0.05, 0.075) * height, w: 0.0075 * height, az: r.range(0, TAU) }));

  return {
    seed, height, handed, view, N, x: o.x ?? 0, z: o.z ?? 0, nDead,
    f: 0.3 / Math.sqrt(height), zeta: 0.32, // trunk sway frequency (Hz) and damping: tall things sway slowly
    trunk, rings, roots, fronds, bunches, spathes,
    crown: [trunk.x[NT], trunk.y[NT]],
  };
}

function heightOnAxis(a, height) { return 0.05 * height * Math.pow(1 - a, 0.8); }

// ── Sway: a damped oscillator answers the local wind ──────────────────────

export const WINDOW = { slow: { n: 40, dt: 0.25 }, fast: { n: 36, dt: 0.07 } };

/**
 * What one palm feels at time t, as two short histories of the force
 * (speed squared) at its foot: a slow one (for the trunk, 10 s back) and a
 * fast one (for fronds, 2.5 s back). The response sums over them, so no
 * simulation state is kept anywhere.
 */
export function palmWind(field, palm, t) {
  const cur = field.at(palm.x, palm.z, t);
  let gmax = cur.gust; // the strongest gust at the foot over the slow window: 0 means the palm is calm and has been
  const make = ({ n, dt }) => {
    const F = new Float64Array(n + 1);
    for (let k = 0; k <= n; k++) { const w = field.at(palm.x, palm.z, t - k * dt); F[k] = w.speed * w.speed; if (w.gust > gmax) gmax = w.gust; }
    return F;
  };
  return {
    t, dx: cur.dx, dz: cur.dz, speed: cur.speed, gust: cur.gust,
    slow: make(WINDOW.slow), fast: make(WINDOW.fast), gmax,
  };
}

// The oscillator's kernel depends only on (f, zeta, n, dt), and a palm has about thirty fronds each with its own
// pair, so the kernels are kept (the same numbers, found once instead of every frame).
const kernels = new Map();
function kernelOf(f, zeta, n, dt) {
  const key = `${f}|${zeta}|${n}|${dt}`;
  let K = kernels.get(key);
  if (!K) {
    const w = TAU * f, wd = w * Math.sqrt(1 - zeta * zeta), a = zeta * w, g = (dt * w * w) / wd;
    K = new Float64Array(n);
    for (let k = 0; k < n; k++) K[k] = Math.exp(-a * k * dt) * Math.sin(wd * k * dt);
    K.g = g;
    if (kernels.size > 2000) kernels.clear();
    kernels.set(key, K);
  }
  return K;
}

/** Unit-DC-gain damped oscillator response to a force history F[k] = F(t - k dt). Returns { angle, rate }. */
export function response(F, dt, f, zeta) {
  const n = F.length - 1, h = kernelOf(f, zeta, n, dt), g = h.g;
  let s0 = 0, s1 = 0;
  for (let k = 0; k < n; k++) { s0 += h[k] * F[k]; s1 += h[k] * F[k + 1]; }
  return { angle: s0 * g, rate: ((s0 - s1) * g) / dt };
}

/**
 * Sway of one part of one palm at time t.
 *   trunk:   slow bend (about 0.2 to 0.4 Hz), a lagged, overshooting lean
 *   frond:   faster (0.8 to 1.4 Hz), each with its own frequency and damping
 *   leaflet: flutter, 3 to 7 Hz, amplitude grows with the local gust, never periodic
 * `wind` is a palmWind() result.
 * @param {{ kind: 'trunk'|'frond'|'leaflet', f?: number, zeta?: number, ph?: number, id?: number }} part
 * @returns {{ angle: number, rate: number }}
 */
export function sway(wind, part, t = wind.t) {
  if (part.kind === 'trunk') return response(wind.slow, WINDOW.slow.dt, part.f, part.zeta);
  if (part.kind === 'frond') return response(wind.fast, WINDOW.fast.dt, part.f, part.zeta);
  // leaflet: two incommensurate sines, amplitude from speed (force goes as speed squared)
  const amp = 0.05 + 0.5 * Math.min(1.6, wind.gust) ** 1.2 + 0.4 * wind.speed * wind.speed;
  const f = part.f ?? 4.3, ph = part.ph ?? 0;
  const a = Math.sin(TAU * f * t + ph) * 0.65 + Math.sin(TAU * f * 1.618 * t + ph * 2.3) * 0.35;
  return { angle: a * amp * 0.5, rate: 0 };
}

// ── Pose: the palm at time t ──────────────────────────────────────────────

const v3 = (x, y, z) => [x, y, z];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const cp = Math.cos(PITCH), sp = Math.sin(PITCH);
/** Picture plane: x right; y down; things nearer the viewer (z > 0) sit lower. */
const proj = (p, out = [0, 0]) => { out[0] = p[0]; out[1] = -(p[1] * cp - p[2] * sp); return out; };

/** Crown displacement per unit of trunk force response, and the most a gale can move it, in palm heights. */
export const BEND_K = 0.04, BEND_MAX = 0.125;
/** The most a bunch of nuts swings out from its frond's foot, in palm heights (saturating, like the trunk's bend). */
export const SWING_MAX = 0.15;

/**
 * The palm at time t, in the picture plane. With wind = null it is the rest
 * pose (the still). Leaflets are returned as flat arrays, 7 numbers each:
 * base x, y, control x, y, tip x, y, half-width.
 * @param {ReturnType<typeof coconut>} palm
 * @param {ReturnType<typeof palmWind> | null} wind
 * @param {number} t
 * @param {{ detail?: number }} [o] detail 0.4..1 thins the leaflets for small palms
 */
export function posePalm(palm, wind, t, o = {}) {
  const detail = o.detail ?? 1, flutter = o.flutter ?? 1;
  const { trunk, height } = palm;
  const wdir = wind ? norm(v3(wind.dx, 0, wind.dz)) : v3(1, 0, 0);
  const gust = wind ? wind.gust : 0, speed = wind ? wind.speed : 0;

  // trunk: a stem is a tapering cantilever, rooted. Its deflection is zero AND flat (zero slope) at the
  // foot and gathers toward the crown: the static beam shape s^2 (3 - s) / 2, scaled so the crown moves
  // BEND_K heights per unit of force response and no more than BEND_MAX heights in a gale (tanh saturates).
  // The stem keeps its length: each step along is shortened by the usual (dd)^2 / 2 ds.
  const tr = wind ? sway(wind, { kind: 'trunk', f: palm.f, zeta: palm.zeta }) : { angle: 0 };
  const bendAmp = BEND_MAX * Math.tanh(BEND_K * tr.angle / BEND_MAX);
  const pts3 = [];
  let prevD = 0, shorten = 0;
  for (let i = 0; i < trunk.s.length; i++) {
    const s = trunk.s[i], d = bendAmp * height * s * s * (3 - s) * 0.5;
    if (i) { const dd = d - prevD, dl = (trunk.s[i] - trunk.s[i - 1]) * height; shorten += 0.5 * dd * dd / dl; }
    prevD = d;
    pts3.push(v3(trunk.x[i] + wdir[0] * d, trunk.y[i] - shorten, trunk.z[i] + wdir[2] * d));
  }
  const top = pts3[pts3.length - 1], below = pts3[pts3.length - 3];
  const axis = norm(v3(top[0] - below[0], top[1] - below[1], top[2] - below[2]));
  const trunkPts = pts3.map((p, i) => { const q = proj(p); return [q[0], q[1], trunk.w[i]]; });

  const ca = Math.cos(palm.view), sa = Math.sin(palm.view);
  const fronds = [], bases = [];
  for (const f of palm.fronds) {
    const az = f.az + palm.view;
    const sw = wind ? sway(wind, { kind: 'frond', f: f.f, zeta: f.zeta }) : { angle: 0, rate: 0 };
    const resp = Math.max(0, sw.angle), loose = 1 - f.stiff;
    const drag = (0.15 + 1.15 * resp) * (0.3 + loose * 0.9) * (wind ? 1 : 0);
    const nod = (wind ? 0.1 * sw.angle + 0.02 * sw.rate : 0) * (0.2 + loose); // overshoot up and down
    const e0 = f.e0 + nod;
    const rad = v3(Math.cos(az), 0, Math.sin(az)), side0 = v3(-Math.sin(az), 0, Math.cos(az));
    // frond foot: on the axis, a little out from the stem
    const along = f.base, rt = trunk.w[trunk.w.length - 1] * 0.8;
    const b = v3(top[0] + axis[0] * along + rad[0] * rt, top[1] + axis[1] * along, top[2] + axis[2] * along + rad[2] * rt);
    bases.push(b);

    // rachis: integrate direction along the arc, arching under gravity and leaning with the wind
    const NS = 14, seg = f.len / NS;
    const P3 = [b], D3 = [];
    let p = b;
    for (let j = 0; j < NS; j++) {
      const u = (j + 0.5) / NS;
      const e = e0 - f.bend * Math.pow(u, 1.4);
      let d = v3(Math.cos(e) * rad[0], Math.sin(e), Math.cos(e) * rad[2]);
      const side = v3(-rad[2], 0, rad[0]);
      d = norm(v3(d[0] + wdir[0] * drag * u + side[0] * f.twist * u, d[1] - 0.12 * drag * u, d[2] + wdir[2] * drag * u + side[2] * f.twist * u));
      D3.push(d);
      p = v3(p[0] + d[0] * seg, p[1] + d[1] * seg, p[2] + d[2] * seg);
      P3.push(p);
    }
    D3.push(D3[D3.length - 1]);

    // leaflets: two rows, a V under the rachis, combed downwind, fluttering
    const M = Math.max(8, Math.round(f.M * detail));
    const rec = new Float32Array(M * 14), lrow = new Uint8Array(M * 2), tips = [[], []];
    let nrec = 0;
    const u0 = 0.22;
    // scalar maths in this loop on purpose: it runs thousands of times a frame
    const amp = wind ? 0.05 + 0.5 * Math.min(1.6, wind.gust) ** 1.2 + 0.4 * wind.speed * wind.speed : 0;
    const s0x = -Math.sin(az), s0z = Math.cos(az), comb = 0.18 * speed + 0.35 * Math.min(1.5, gust);
    const hang = 0.1 + 0.5 * f.age, sagK = 0.12 + 0.2 * f.age, wx = wdir[0], wz = wdir[2], dsq = 0.024 / Math.sqrt(detail);
    const ctP = cp, stP = sp;
    for (let m = 0; m < M * 2; m++) {
      const row = m & 1, idx = m >> 1;
      const u = lerp(u0, 0.995, (idx + (row ? 0.5 : 0)) / M);
      const li = Math.min(f.M * 2 - 1, Math.floor((idx / M) * f.M) * 2 + row);
      if (f.miss[li]) continue;
      const x = u * NS, j = Math.min(NS - 1, Math.floor(x)), fr = x - j, A = P3[j], Bp = P3[j + 1], Da = D3[j], Db = D3[j + 1];
      const qx = A[0] + (Bp[0] - A[0]) * fr, qy = A[1] + (Bp[1] - A[1]) * fr, qz = A[2] + (Bp[2] - A[2]) * fr;
      let tx = Da[0] + (Db[0] - Da[0]) * fr, ty = Da[1] + (Db[1] - Da[1]) * fr, tz = Da[2] + (Db[2] - Da[2]) * fr;
      let l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      const d0 = s0x * tx + s0z * tz;
      let sx = s0x - tx * d0, sy = -ty * d0, sz = s0z - tz * d0; l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
      const nx = sy * tz - sz * ty, ny = sz * tx - sx * tz, nz = sx * ty - sy * tx;
      const sg = row ? 1 : -1, ph = f.lphase[li];
      let fl = 0;
      if (wind) { const ff = 3.2 + (ph / TAU) * 3.6; fl = (Math.sin(TAU * ff * t + ph) * 0.65 + Math.sin(TAU * ff * 1.618 * t + ph * 2.3) * 0.35) * amp * 0.5; }
      const lift = f.lift + fl * 1.6 * flutter, ang = clamp(f.open + fl * 0.5 * flutter, 0.06, 1.35) * (1.0 + 0.12 * Math.sin(ph));
      const ca2 = Math.cos(ang), sa2 = Math.sin(ang), cl = Math.cos(lift), sl = Math.sin(lift);
      let ddx = tx * ca2 + (sg * sx * cl + nx * sl) * sa2, ddy = ty * ca2 + (sg * sy * cl + ny * sl) * sa2, ddz = tz * ca2 + (sg * sz * cl + nz * sl) * sa2;
      ddx += wx * comb; ddy -= hang; ddz += wz * comb; l = Math.hypot(ddx, ddy, ddz) || 1; ddx /= l; ddy /= l; ddz /= l;
      const sn = Math.sin(Math.PI * clamp((u - 0.12) / 0.9));
      const Ll = 0.27 * f.len * f.lmax * (0.2 + 0.8 * Math.pow(sn, 0.65)) * (1 + 0.1 * Math.sin(ph * 3));
      const ex = qx + ddx * Ll, ey = qy + ddy * Ll, ez = qz + ddz * Ll;
      const cxm = (qx + ex) / 2, cym = (qy + ey) / 2 - Ll * sagK, czm = (qz + ez) / 2;
      // picture plane: x right, y down, nearer things lower
      const q1 = -(qy * ctP - qz * stP), c1 = -(cym * ctP - czm * stP), e1 = -(ey * ctP - ez * stP);
      const ro = nrec * 7; rec[ro] = qx; rec[ro + 1] = q1; rec[ro + 2] = cxm; rec[ro + 3] = c1; rec[ro + 4] = ex; rec[ro + 5] = e1; rec[ro + 6] = Ll * dsq;
      lrow[nrec++] = row; tips[row].push(ex, e1);
    }
    const rach = P3.map(pt => proj(pt));
    const mid = P3[NS >> 1], tip = P3[NS];
    fronds.push({
      k: f.k, age: f.age, dead: f.dead, stiff: f.stiff, len: f.len,
      depth: (mid[2] + tip[2]) / 2 - top[2],
      rachis: rach, leaflets: rec.subarray(0, nrec * 7), lrow: lrow.subarray(0, nrec), tips,
    });
  }
  fronds.sort((a, b) => a.depth - b.depth);

  // bunches hang from their frond's foot and swing a little, behind the wind
  const bunches = palm.bunches.map(B => {
    const f = palm.fronds[B.k], b = bases[B.k];
    const az = f.az + palm.view;
    const sw = wind ? sway(wind, { kind: 'frond', f: B.f, zeta: 0.2 }) : { angle: 0 };
    // the bunch swings downwind on its stalk, a little more than a stalk's length at most: a hanging bunch does not leave the tree in a gale
    const swing = SWING_MAX * height * Math.tanh(0.4 * sw.angle * B.stalk * 3 / (SWING_MAX * height));
    const anchor = v3(b[0] + Math.cos(az) * B.out + wdir[0] * swing, b[1], b[2] + Math.sin(az) * B.out + wdir[2] * swing);
    const end = v3(anchor[0] + Math.cos(az) * B.out * 0.4 + wdir[0] * swing * 0.6, anchor[1] - B.stalk, anchor[2] + Math.sin(az) * B.out * 0.4 + wdir[2] * swing * 0.6);
    const nuts = B.nuts.map(n => {
      const p = proj(v3(end[0] + n.x, end[1] + n.y, end[2] + n.z));
      return { x: p[0], y: p[1], r: n.r, c: n.c, z: n.z, u: n.u };
    });
    return { anchor: proj(anchor), end: proj(end), nuts, depth: end[2] - top[2], k: B.k };
  });

  const spathes = palm.spathes.map(S => {
    const b = bases[S.k], az = S.az + palm.view;
    const e = v3(b[0] + Math.cos(az) * S.len * 0.25, b[1] + S.len, b[2] + Math.sin(az) * S.len * 0.25);
    return { a: proj(b), b: proj(e), w: S.w };
  });

  const crown = proj(top);
  return { trunk: trunkPts, rings: palm.rings, roots: palm.roots, fronds, bunches, spathes, crown, height, gust, sway: tr.angle };
}

/** Convenience: wind + pose in one call. */
export function palmAt(palm, field, t, o) {
  return posePalm(palm, field ? palmWind(field, palm, t) : null, t, o);
}

// ── Things the gust shakes loose (round 2) ────────────────────────────────
// Stateless Poisson spawns, one chance per time slot, positions a closed
// function of age, so any t can be asked at any time (seekable) like the wind.

/**
 * Dry leaflets let go from the dead frond, and sand lifting at the foot, both
 * more likely when a gust is at the palm. Palm units, y down from the foot.
 * @param {ReturnType<typeof coconut>} palm
 * @param {ReturnType<typeof import('../engine/index.js').windField>} field
 * @param {number} t
 * @param {{ origin?: [number, number], leaves?: boolean, dust?: boolean }} [o] origin: where a dry leaflet starts (the dead frond's middle)
 * @returns {{ kind: 'leaf'|'dust', x: number, y: number, rot: number, a: number, s: number }[]}
 */
export function looseBits(palm, field, t, o = {}) {
  const out = [], h = palm.height, ox = o.origin?.[0] ?? 0, oy = o.origin?.[1] ?? -h * 0.95;
  if (o.leaves !== false) {
    const SL = 1.7, LIFE = 6;
    for (let i = Math.floor((t - LIFE) / SL); i <= Math.floor(t / SL); i++) {
      const r = rng(`bit:${palm.seed}:${i}`), born = i * SL + r() * SL;
      if (born > t || t - born > LIFE) continue;
      const w = field.at(palm.x, palm.z, born), p = 0.1 + 0.5 * clamp(w.gust);
      if (r() >= p) continue;
      const a = t - born, ph = r() * TAU, drift = (0.1 + 0.3 * clamp(w.gust, 0, 1.5)) * h;
      out.push({
        kind: 'leaf', rot: ph + a * (1.8 + 2 * w.gust), s: r.range(0.9, 1.3),
        x: ox + w.dx * drift * a + 0.02 * h * Math.sin(a * 2.4 + ph) * a * 0.5,
        y: oy + 0.05 * h * a + 0.012 * h * Math.sin(a * 4.6 + ph),
        a: Math.min(1, a / 0.4, (LIFE - a) / 1.2),
      });
    }
  }
  if (o.dust !== false) {
    const SL = 0.3, LIFE = 1.7;
    for (let i = Math.floor((t - LIFE) / SL); i <= Math.floor(t / SL); i++) {
      const r = rng(`dust:${palm.seed}:${i}`), born = i * SL + r() * SL;
      if (born > t || t - born > LIFE) continue;
      const w = field.at(palm.x, palm.z, born);
      if (w.gust < 0.22 || r() > clamp(w.gust * 1.3)) continue;
      const n = r.int(2, 4), a = t - born, u = a / LIFE;
      for (let k = 0; k < n; k++) {
        const sp = r.range(0.5, 1.2), x0 = r.range(-0.1, 0.1) * h, lift = r.range(0.01, 0.045) * h;
        out.push({
          kind: 'dust', rot: 0, s: r.range(0.5, 1.1),
          x: x0 + w.dx * (0.1 + 0.25 * w.gust) * h * a * sp, y: -0.003 * h - lift * Math.sin(Math.PI * Math.min(1, u * 1.1)) * 1.4,
          a: Math.sin(Math.PI * u) * clamp(w.gust),
        });
      }
    }
  }
  return out;
}

/**
 * A koel now and then flits from one palm to a neighbour: Poisson-timed,
 * one chance per slot. Returns null when no bird is in the air.
 * @returns {{ u: number, from: number, to: number, flap: number } | null} u is 0..1 along the flight
 */
export function koelFlight(seed, t, perches = 5) {
  const SL = 9;
  for (let i = Math.floor(t / SL); i >= Math.floor(t / SL) - 1; i--) {
    const r = rng(`koel:${seed}:${i}`);
    if (r() > 0.6) continue;
    const dur = r.range(1.5, 2.3), start = i * SL + r() * (SL - 2.4), from = r.int(0, perches - 1);
    let to = from + (r() < 0.5 ? 1 : -1); if (to < 0 || to >= perches) to = from + (to < 0 ? 1 : -1);
    if (t >= start && t <= start + dur) return { u: (t - start) / dur, from, to, flap: t * 14 + i };
  }
  return null;
}
