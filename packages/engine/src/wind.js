// wind.js: one wind for every carrier. Pure, stateless, seekable in t.
//
//   windField(seed, opts) -> { at(x, z, t), puffs(t0, t1), arrival(puff, x, z), seed, center, span, speed, ... }
//
// A wind that travels: gusts are compact puffs carried downwind, so a gust reaches each palm, pennant or
// banner in turn. at() is a function of (seed, x, z, t) only; seeking is free.
//
// Three spectra for the gusts, chosen by name (`spectrum`, default 'sea'):
//
//   today  puffs of one size (150 to 300 px across, 2 to 4 s at a point): white below about 0.1 Hz and a
//          cliff above 0.3 Hz. The original palm wind, kept exactly with the cap off (`cap: false`); with the
//          default cap on, its top tenth is bent like the others'.
//   sea    Kolmogorov's -5/3: puffs in a ladder of sizes, each rung twice the last. A sea breeze; gusts bunch and ebb.
//   calm   1/f (pink): a slower, stiller, more even wind.
//
// How the tuned winds are built. A rung of duration T, with about one puff overlapping a point at any time, adds
// a flat block of power up to the frequency 1/T. If the rung's amplitude grows as T^h the blocks stack into
// S(f) ~ f^-beta with beta = 2h + 1: h = 1/3 gives -5/3, h = 0 gives 1/f. The longest rung sets the flat low end
// that von Karman's spectrum has below its corner. A puff is a function of (seed, rung, time slot, space cell),
// found again by hashing; nothing is stored but a small cache.
//
// The gust cap. The strongest gusts are flattened so a carrier never takes the peak push (a banner's downwind end
// scrunches in the very strongest gust). The cap acts on the wind speed with a soft knee: below `knee` the speed
// passes untouched, above it the speed bends smoothly and saturates toward `max`.
//
//     s <= k : f(s) = s
//     s  > k : f(s) = k + (m - k) tanh((s - k) / (m - k))
//
// f is monotone, f(k) = k, f'(k) = 1 (C1: no corner where the knee starts), f -> m as s grows, never reaching it.
// at() applies it to `speed` and re-derives `gust = speed - mean`, so every field a carrier can read agrees. The
// wind has one speed and a unit direction (dx, dz), so the push is speed times that direction and the cap
// already covers it. puffs() are cat's-paw drawing hints (they carry no push) and are not capped.
//
// The default level, from the measured distribution (6 seeds, 3 points, 1 hour, default options): speed p50 0.43,
// p90 1.08, p95 1.35, p97 1.57, p99 2.0, max 4.3 for 'sea' (calm: p97 1.54; today: p97 1.46). The cap is
// meanSpeed + 1.3 gustStrength (1.5 at defaults, about p96 of every preset), the knee at two thirds of it
// (1.0, about p89), so the top tenth of the time is bent and the middle is left alone.

import { rng } from './rng.js';
import { makeNoise } from './noise.js';
import { clamp } from './math.js';

const DEG = Math.PI / 180;

/** Named target slopes (beta in S ~ f^-beta). A number is taken as beta itself; `today` has none. */
export const WIND_SPECTRA = { sea: 5 / 3, calm: 1, kolmogorov: 5 / 3, pink: 1, today: null };

/** The cap, in units of gustStrength above meanSpeed, and the knee as a share of the cap. */
export const WIND_CAP = { gust: 1.3, knee: 2 / 3 };

/**
 * The soft knee: s passes untouched up to `knee`, then bends and saturates toward `max`. C1 and monotone.
 * @param {number} s speed @param {number} knee @param {number} max
 */
export function softCap(s, knee, max) {
  if (s <= knee) return s;
  const w = max - knee;
  return knee + w * Math.tanh((s - knee) / w);
}

/** Sets the tuned gust size so the tuned wind has the same standard deviation of speed as today's (measured). */
const GAIN = 1.8;
/** The standard deviation of the signed fluctuation at GAIN, per unit gustStrength (measured). */
const SIGMA = 0.7;

// ── today: stateless Poisson puffs of one size, advected at the mean wind speed ──

function todayWind(seed, o = {}) {
  const { meanSpeed = 0.2, dirDeg = 0, gustRate = 0.24, gustStrength = 1, speed = 130, span = 1400, center = 600 } = o;
  const noise = makeNoise(`wind:${seed}`);
  const SL = 1.1, RMAX = 300, pEx = clamp(gustRate * SL);
  const baseDir = dirDeg * DEG;
  const maxLife = (span + 2 * RMAX) / (speed * 0.85);
  const memo = new Map();
  const puffOf = i => {
    if (memo.has(i)) return memo.get(i);
    const r = rng(`puff:${seed}:${i}`);
    let p = null;
    if (r() < pEx) {
      const R = r.range(150, RMAX);
      p = {
        id: i, born: i * SL + r() * SL, R, Rc: r.range(320, 900),
        strength: gustStrength * (0.55 + 0.75 * Math.pow(r(), 1.4)), speed: speed * r.range(0.85, 1.15), lane: r.range(-250, 250),
      };
      p.life = (span + 2 * R) / p.speed;
    }
    if (memo.size > 400) memo.delete(memo.keys().next().value);
    memo.set(i, p);
    return p;
  };
  const dirAt = t => baseDir + 0.22 * noise(t * 0.04, 3.1, 0.5);
  return {
    seed, center, span, speed, meanSpeed, dirDeg,
    puffs(t0, t1) {
      const out = [];
      for (let i = Math.floor((t0 - maxLife) / SL); i <= Math.floor(t1 / SL); i++) {
        const p = puffOf(i);
        if (p && p.born <= t1 && p.born + p.life >= t0) out.push(p);
      }
      return out;
    },
    arrival(p, x, z = 0) {
      const d = dirAt(p.born);
      const rel = (x - center) * Math.cos(d) + z * Math.sin(d);
      return p.born + (rel + span / 2 + p.R) / p.speed;
    },
    at(x, z, t) {
      const d = dirAt(t), dx = Math.cos(d), dz = Math.sin(d);
      const rel = (x - center) * dx + z * dz, cross0 = -(x - center) * dz + z * dx;
      let gust = 0;
      for (let i = Math.floor((t - maxLife) / SL); i <= Math.floor(t / SL); i++) {
        const p = puffOf(i);
        if (!p || t < p.born) continue;
        const along = -span / 2 - p.R + p.speed * (t - p.born);
        const q = ((rel - along) / p.R) ** 2 + ((cross0 - p.lane) / p.Rc) ** 2;
        if (q < 1) gust += p.strength * (1 - q) * (1 - q);
      }
      const mean = meanSpeed * (0.8 + 0.4 * noise(t * 0.05, 7.7, 0.5) + 0.2 * noise(x * 0.004, t * 0.2, 1.5));
      return { dx, dz, speed: mean + gust, gust, mean };
    },
  };
}

// ── sea and calm: the ladder of puffs ──

function tunedWind(seed, o = {}) {
  const { meanSpeed = 0.2, dirDeg = 0, gustStrength = 1, speed = 130, span = 1400, center = 600 } = o;
  let spec = o.spectrum ?? 'sea';
  if (typeof spec === 'string') {
    if (!(spec in WIND_SPECTRA)) throw new RangeError(`windField: unknown spectrum "${spec}"`);
    spec = WIND_SPECTRA[spec];
  }
  const today = todayWind(seed, o);
  const mix = spec == null ? 0 : clamp(o.mix ?? 1);
  const beta = spec ?? 5 / 3;
  if (mix === 0) return Object.assign(today, { beta: null, mix: 0 });

  const { tmin = 0.4, tmax = 60, overlap = 0.6, lift = 0.4 } = o;
  const noise = makeNoise(`wind:${seed}`); // the same slow mean and direction drift as today
  const baseDir = dirDeg * DEG;
  const dirAt = t => baseDir + 0.22 * noise(t * 0.04, 3.1, 0.5);

  // The ladder. Rung j has nominal duration T_j = tmin * 2^j and puff radius R_j = T_j * speed / 2.
  const nR = Math.max(1, Math.round(Math.log2(tmax / tmin)) + 1);
  const h = (beta - 1) / 2;
  const w = Array.from({ length: nR }, (_, j) => 2 ** (j * h));
  const wn = Math.sqrt(w.reduce((a, b) => a + b * b, 0));
  const LOW = 0.6; // slot and cell sizes are set so a slot-cell holds a puff with this probability
  const rungs = Array.from({ length: nR }, (_, j) => {
    const R = (tmin * 2 ** j * speed) / 2, D = 3 * R; // travel distance D, gone after 3 radii
    const lam = (overlap * speed) / (2 * R * D); // births per second per px
    const SL = R / speed, CW = LOW / (lam * SL);
    return { j, R, D, SL, CW, amp: GAIN * gustStrength * (w[j] / wn) / Math.sqrt(overlap / 0.6), memo: new Map() };
  });

  // Ranges the puff draws can take, so a query knows how far to look.
  const RK = [0.85, 1.18], VK = [0.9, 1.1];
  const puffOf = (rg, i, k) => {
    const key = i * 8192 + (k + 4096);
    if (rg.memo.has(key)) return rg.memo.get(key);
    const r = rng(`tp:${seed}:${rg.j}:${i}:${k}`);
    let p = null;
    if (r() < LOW) {
      const R = rg.R * r.range(RK[0], RK[1]), vp = speed * r.range(VK[0], VK[1]);
      const tb = (i + r()) * rg.SL, x0 = (k + r()) * rg.CW;
      const sign = r() < 0.5 ? -1 : 1, mag = 0.55 + 0.75 * Math.pow(r(), 1.4);
      // The centre travels x0 + vp (t - tb). It swells and fades by where it is on that track (not by the
      // clock), so a gust is the same gust at two points and only arrives later: Taylor's frozen turbulence.
      // `born` is when the centre would have been at the upwind edge of the stage.
      p = {
        id: `${rg.j}.${i}.${k}`, level: rg.j, tb, x0, D: 3 * R, R, Rc: r.range(320, 900),
        born: tb - (x0 + span / 2 + R) / vp, life: (span + 2 * R) / vp, die: tb + (4 * R) / vp,
        strength: rg.amp * mag * 1.3, sign, speed: vp, lane: r.range(-250, 250),
      };
    }
    if (rg.memo.size > 800) rg.memo.delete(rg.memo.keys().next().value);
    rg.memo.set(key, p);
    return p;
  };

  // one signed puff's contribution at along-wind coordinate rel, cross coordinate c, time t
  const bump = (p, rel, c, t) => {
    const u = (rel - p.x0) / p.D;
    if (u <= 0 || u >= 1) return 0;
    const along = p.x0 + p.speed * (t - p.tb);
    const q = ((rel - along) / p.R) ** 2 + ((c - p.lane) / p.Rc) ** 2;
    if (q >= 1) return 0;
    const e = Math.sin(Math.PI * u);
    return p.sign * p.strength * (1 - q) * (1 - q) * e * e;
  };

  // slot ranges that can reach a point at time t on rung rg
  const slotLo = (rg, t) => Math.floor((t - (3 * RK[1] + RK[1]) * rg.R / (speed * VK[0])) / rg.SL);
  const slotHi = (rg, t) => Math.floor((t + (RK[1] * rg.R) / (speed * VK[0])) / rg.SL);

  const fluct = (rel, c, t) => {
    let s = 0;
    for (const rg of rungs) {
      const i0 = slotLo(rg, t), i1 = slotHi(rg, t);
      const k0 = Math.floor((rel - 3 * RK[1] * rg.R) / rg.CW), k1 = Math.floor(rel / rg.CW);
      for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
        const p = puffOf(rg, i, k);
        if (p) s += bump(p, rel, c, t);
      }
    }
    return s;
  };

  return {
    seed, center, span, speed, meanSpeed, dirDeg, beta, mix,
    /**
     * The positive puffs alive in [t0, t1] that cross the stage, for drawing. By default only the ones the palm's
     * cat's-paws were made for (radius 100 to 450 px); pass { rmin: 0, rmax: Infinity } for every rung.
     */
    puffs(t0, t1, { rmin = 100, rmax = 450 } = {}) {
      const out = [];
      if (mix < 1) for (const p of today.puffs(t0, t1)) out.push(p);
      for (const rg of rungs) {
        const i0 = slotLo(rg, t0), i1 = slotHi(rg, t1);
        const k0 = Math.floor((-span / 2 - 3 * RK[1] * rg.R) / rg.CW), k1 = Math.floor((span / 2) / rg.CW);
        for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
          const p = puffOf(rg, i, k);
          if (p && p.sign > 0 && p.R >= rmin && p.R <= rmax && p.tb - p.R / p.speed <= t1 && p.die >= t0) out.push(p);
        }
      }
      return out;
    },
    /** Seconds until this puff's centre reaches (x, z). */
    arrival(p, x, z = 0) {
      if (p.level === undefined) return today.arrival(p, x, z);
      const d = dirAt(p.tb);
      const rel = (x - center) * Math.cos(d) + z * Math.sin(d);
      return p.tb + (rel - p.x0) / p.speed;
    },
    at(x, z, t) {
      const d = dirAt(t), dx = Math.cos(d), dz = Math.sin(d);
      const rel = (x - center) * dx + z * dz, cross0 = -(x - center) * dz + z * dx;
      const mean = meanSpeed * (0.8 + 0.4 * noise(t * 0.05, 7.7, 0.5) + 0.2 * noise(x * 0.004, t * 0.2, 1.5));
      const g1 = Math.max(0, fluct(rel, cross0, t) + lift * SIGMA * gustStrength);
      const gust = mix < 1 ? Math.sqrt(1 - mix) * today.at(x, z, t).gust + Math.sqrt(mix) * g1 : g1; // independent: root weights keep the variance
      return { dx, dz, speed: mean + gust, gust, mean };
    },
  };
}

/**
 * The wind field.
 * @param {number|string} seed
 * @param {{
 *   meanSpeed?: number, dirDeg?: number, gustStrength?: number, gustRate?: number, speed?: number, span?: number, center?: number,
 *   spectrum?: 'sea'|'calm'|'today'|number,  // default 'sea' (-5/3); a number is beta itself
 *   cap?: boolean|number,  // the gust cap: true (default) uses WIND_CAP; a number is the top speed (above 1.4 x meanSpeed, else RangeError); false switches it off
 *   mix?: number, tmin?: number, tmax?: number, lift?: number, overlap?: number,  // tuned winds only; see the head of the file
 * }} [o]
 * @returns the field: `at(x, z, t)` -> { dx, dz, speed, gust, mean } (speed = mean + gust, both capped),
 *   `puffs(t0, t1)`, `arrival(puff, x, z)`, and `cap` ({ knee, max }, or null when off).
 */
export function windField(seed, o = {}) {
  const field = (o.spectrum ?? 'sea') === 'today' ? todayWind(seed, o) : tunedWind(seed, o);
  const { meanSpeed = 0.2, gustStrength = 1 } = o;
  const capOpt = o.cap === undefined ? true : o.cap;
  // the mean runs to 1.4 x meanSpeed, so a top speed under that would put speed below the mean it is built on
  if (capOpt !== true && capOpt !== false && !(Number.isFinite(capOpt) && capOpt > 1.4 * meanSpeed)) {
    throw new RangeError(`windField: cap must be true, false or a number above the strongest mean (1.4 x meanSpeed = ${1.4 * meanSpeed}), got ${String(capOpt)}`);
  }
  if (capOpt === false) return Object.assign(field, { cap: null });
  const max = typeof capOpt === 'number' ? capOpt : meanSpeed + WIND_CAP.gust * gustStrength;
  const knee = max * WIND_CAP.knee;
  const raw = field.at;
  field.at = (x, z, t) => {
    const w = raw(x, z, t);
    if (w.speed <= knee) return w;
    const speed = softCap(w.speed, knee, max);
    return { dx: w.dx, dz: w.dz, speed, gust: Math.max(0, speed - w.mean), mean: w.mean };
  };
  field.cap = { knee, max };
  return field;
}
