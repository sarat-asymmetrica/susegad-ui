import { test } from 'node:test';
import assert from 'node:assert/strict';
import { windField, softCap, WIND_SPECTRA } from '../index.js';

const OPT = { center: 600, span: 1400 };
const NOCAP = { ...OPT, cap: false };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// ── the instrument: a minimal Welch spectrum and log-log slope (known answers first) ──

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang), h = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < h; k++) {
        const a = i + k, b = a + h;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
/** Hann window, linear detrend, 50% overlap; one-sided PSD. */
function welch(x, dt, n = 2048) {
  const hann = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  const u = hann.reduce((a, h) => a + h * h, 0), nf = n / 2 + 1, p = new Float64Array(nf);
  let nseg = 0;
  for (let s = 0; s + n <= x.length; s += n >> 1, nseg++) {
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sx += i; sy += x[s + i]; sxx += i * i; sxy += i * x[s + i]; }
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = (x[s + i] - a - b * i) * hann[i];
    fft(re, im);
    for (let k = 0; k < nf; k++) p[k] += re[k] ** 2 + im[k] ** 2;
  }
  for (let k = 0; k < nf; k++) p[k] *= (dt / (u * nseg)) * (k === 0 || k === nf - 1 ? 1 : 2);
  return { f: Float64Array.from({ length: nf }, (_, k) => k / (n * dt)), p };
}
/** Average spectra on one grid. */
function meanSpec(specs) {
  const p = new Float64Array(specs[0].p.length);
  for (const s of specs) for (let k = 0; k < p.length; k++) p[k] += s.p[k] / specs.length;
  return { f: specs[0].f, p };
}
/** beta in S ~ f^-beta: least squares on log-binned log-log data over [fmin, fmax]. */
function fitBeta(spec, fmin, fmax, perDecade = 8) {
  const nb = Math.round(Math.log10(fmax / fmin) * perDecade), lx = [], ly = [];
  for (let b = 0; b < nb; b++) {
    const lo = fmin * (fmax / fmin) ** (b / nb), hi = fmin * (fmax / fmin) ** ((b + 1) / nb);
    let s = 0, c = 0, lf = 0;
    for (let k = 1; k < spec.f.length; k++) if (spec.f[k] >= lo && spec.f[k] < hi) { s += spec.p[k]; c++; lf += Math.log10(spec.f[k]); }
    if (c) { lx.push(lf / c); ly.push(Math.log10(s / c)); }
  }
  const mx = lx.reduce((a, b) => a + b) / lx.length, my = ly.reduce((a, b) => a + b) / ly.length;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < lx.length; i++) { sxy += (lx[i] - mx) * (ly[i] - my); sxx += (lx[i] - mx) ** 2; }
  return -sxy / sxx;
}

test('instrument: welch recovers the slope of white noise (0) and a random walk (2)', () => {
  let s = 12345;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 - 0.5; };
  const w = Float64Array.from({ length: 65536 }, rnd);
  assert.ok(Math.abs(fitBeta(welch(w, 0.1, 1024), 0.05, 4)) < 0.2, 'white noise has beta 0');
  const walk = new Float64Array(w.length);
  for (let i = 1; i < walk.length; i++) walk[i] = walk[i - 1] + w[i];
  assert.ok(Math.abs(fitBeta(welch(walk, 0.1, 1024), 0.05, 2) - 2) < 0.2, 'a random walk has beta 2');
});

// ── each preset equals the lab's field ──

// Generated once by running the lab's palm.js windField(3, {}) and tunedWind(3, { spectrum }) at these points
// [x, z, t]; each row is [dx, dz, speed, gust, mean].
const PTS = [[300, 0, 12.5], [600, 20, 87.3], [900, -30, 401.1], [700, 10, 1234.56]];
const REF = {
  today: [[0.999999640923, -0.000847439898568, 0.135479766602, 0, 0.135479766602], [0.999993842582, 0.00350924474287, 0.161678218531, 0, 0.161678218531], [0.999847399837, 0.0174693170835, 1.31638133835, 1.13892169068, 0.177459647666], [0.996138277351, -0.0877982482562, 0.869402690452, 0.678754762121, 0.190647928331]],
  sea: [[0.999999640923, -0.000847439898568, 1.21170031079, 1.07622054419, 0.135479766602], [0.999993842582, 0.00350924474287, 1.05953905202, 0.897860833484, 0.161678218531], [0.999847399837, 0.0174693170835, 0.216587889958, 0.0391282422916, 0.177459647666], [0.996138277351, -0.0877982482562, 0.341738194852, 0.151090266521, 0.190647928331]],
  calm: [[0.999999640923, -0.000847439898568, 1.15436468673, 1.01888492013, 0.135479766602], [0.999993842582, 0.00350924474287, 0.424395527184, 0.262717308653, 0.161678218531], [0.999847399837, 0.0174693170835, 0.177459647666, 0, 0.177459647666], [0.996138277351, -0.0877982482562, 0.477603289963, 0.286955361632, 0.190647928331]],
};
for (const name of ['today', 'sea', 'calm']) {
  test(`${name}: equals the lab's field at sample points (cap off)`, () => {
    const f = windField(3, { spectrum: name, cap: false });
    PTS.forEach((p, i) => {
      const w = f.at(...p);
      [w.dx, w.dz, w.speed, w.gust, w.mean].forEach((v, k) => assert.ok(near(v, REF[name][i][k], 1e-9), `${name} point ${i} field ${k}: ${v} vs ${REF[name][i][k]}`));
    });
  });
}

test('control for the reference test: a different seed does not match', () => {
  const w = windField(4, { spectrum: 'sea', cap: false }).at(...PTS[0]);
  assert.ok(!near(w.speed, REF.sea[0][2], 1e-6));
});

test('sea is the default spectrum, and an unknown name is an error', () => {
  assert.deepEqual(windField(3, NOCAP).at(...PTS[1]), windField(3, { ...NOCAP, spectrum: 'sea' }).at(...PTS[1]));
  assert.throws(() => windField(3, { spectrum: 'gale' }), RangeError);
});

// ── the spectra ──

function betaOf(make, seeds, fmin, fmax) {
  const dt = 0.1, n = 12000, specs = [];
  for (let s = 1; s <= seeds; s++) {
    const f = make(s), u = new Float64Array(n);
    for (let i = 0; i < n; i++) u[i] = f.at(600, 0, 50 + i * dt).speed;
    specs.push(welch(u, dt, 2048));
  }
  return fitBeta(meanSpec(specs), fmin, fmax);
}

test('sea falls as f^(-5/3) between 0.05 and 1 Hz; today does not (so the test can fail)', () => {
  const sea = betaOf(s => windField(s, { ...NOCAP, spectrum: 'sea' }), 4, 0.05, 1);
  assert.ok(Math.abs(sea - WIND_SPECTRA.sea) < 0.2, `sea beta ${sea}`);
  const today = betaOf(s => windField(s, { ...NOCAP, spectrum: 'today' }), 4, 0.05, 1);
  assert.ok(Math.abs(today - WIND_SPECTRA.sea) > 0.7, `today beta ${today} is not -5/3`);
});

test('calm falls as 1/f between 0.05 and 1 Hz', () => {
  const calm = betaOf(s => windField(s, { ...NOCAP, spectrum: 'calm' }), 4, 0.05, 1);
  assert.ok(Math.abs(calm - 1) < 0.2, `calm beta ${calm}`);
});

test('the cap leaves the slopes close (default options, sea and calm)', () => {
  const sea = betaOf(s => windField(s, { ...OPT, spectrum: 'sea' }), 4, 0.05, 1);
  const calm = betaOf(s => windField(s, { ...OPT, spectrum: 'calm' }), 4, 0.05, 1);
  assert.ok(Math.abs(sea - 5 / 3) < 0.25, `capped sea beta ${sea}`);
  assert.ok(Math.abs(calm - 1) < 0.25, `capped calm beta ${calm}`);
});

// ── the gust cap ──

test('softCap: identity below the knee, saturates toward max, monotone, C1 at the knee', () => {
  const k = 1, m = 1.5;
  for (const s of [0, 0.3, 0.99, 1]) assert.equal(softCap(s, k, m), s);
  let prev = -Infinity;
  for (let s = 0; s < 40; s += 0.01) { const v = softCap(s, k, m); assert.ok(v >= prev && v <= m, `s ${s} -> ${v}`); prev = v; }
  assert.ok(m - softCap(10, k, m) < 1e-6, 'saturates');
  // the slope is 1 on both sides of the knee (finite differences): no corner where it starts
  const e = 1e-6, left = (softCap(k, k, m) - softCap(k - e, k, m)) / e, right = (softCap(k + e, k, m) - softCap(k, k, m)) / e;
  assert.ok(near(left, 1, 1e-6) && near(right, 1, 1e-4), `slopes ${left} ${right}`);
  // red control: a hard clip has a corner and the same difference sees it
  const clip = s => Math.min(s, m), cr = (clip(m + e) - clip(m)) / e, cl = (clip(m) - clip(m - e)) / e;
  assert.ok(Math.abs(cr - cl) > 0.9, 'a hard clip is not C1');
});

function longRun(opts, seeds = 6) {
  let max = 0;
  const speeds = [];
  for (let s = 1; s <= seeds; s++) {
    const f = windField(s, opts);
    for (const x of [300, 600, 900]) for (let t = 50; t < 3650; t += 0.25) {
      const v = f.at(x, 0, t).speed;
      speeds.push(v);
      if (v > max) max = v;
    }
  }
  speeds.sort((a, b) => a - b);
  return { max, p96: speeds[Math.floor(0.96 * speeds.length)] };
}

for (const spectrum of ['sea', 'calm', 'today']) {
  test(`cap (${spectrum}): the hour-long maximum stays at or below the cap; without it the same run exceeds it`, () => {
    const cap = windField(1, { ...OPT, spectrum }).cap.max;
    assert.equal(cap, 1.5);
    assert.equal(windField(1, { ...OPT, spectrum }).cap.knee, 1, 'the knee is two thirds of the cap (the header says about p89)');
    const on = longRun({ ...OPT, spectrum }), off = longRun({ ...OPT, spectrum, cap: false });
    assert.ok(on.max <= cap, `capped max ${on.max} > ${cap}`);
    assert.ok(on.max > cap * 0.9, `the cap is reached, not far above the peaks: ${on.max}`);
    assert.ok(off.max > cap * 1.5, `uncapped max ${off.max} must exceed the cap clearly (red control)`);
    assert.ok(off.p96 > cap * 0.85 && off.p96 < cap * 1.15, `uncapped p96 ${off.p96} vs cap ${cap}`);
  });
}

test('cap: below the knee the output equals the uncapped field, exactly', () => {
  const on = windField(2, OPT), off = windField(2, NOCAP);
  const { knee } = on.cap;
  let below = 0, above = 0;
  for (let t = 50; t < 1850; t += 0.31) for (const x of [300, 900]) {
    const a = on.at(x, 5, t), b = off.at(x, 5, t);
    if (b.speed <= knee) { below++; assert.deepEqual(a, b); } else { above++; assert.ok(a.speed < b.speed && a.speed > knee); }
  }
  assert.ok(below > 1000 && above > 50, `${below} below, ${above} above`);
});

test('cap: every output agrees (speed = mean + gust, gust >= 0, direction and mean untouched, nothing above the cap)', () => {
  const on = windField(5, OPT), off = windField(5, NOCAP);
  for (let t = 50; t < 3650; t += 0.4) {
    const a = on.at(600, 0, t), b = off.at(600, 0, t);
    assert.ok(near(a.speed, a.mean + a.gust, 1e-12) && a.gust >= 0 && a.speed <= on.cap.max && a.mean === b.mean && a.dx === b.dx && a.dz === b.dz);
  }
});

test('cap: a number is the top speed, false switches it off, a bigger gustStrength raises the default', () => {
  assert.equal(windField(1, { cap: 0.9 }).cap.max, 0.9);
  assert.equal(windField(1, NOCAP).cap, null);
  assert.ok(windField(1, { gustStrength: 2 }).cap.max > windField(1, {}).cap.max);
  let m = 0;
  const f = windField(7, { ...OPT, cap: 0.9 });
  for (let t = 50; t < 1850; t += 0.25) m = Math.max(m, f.at(600, 0, t).speed);
  assert.ok(m <= 0.9);
});

test('cap: only true, false or a number above the strongest mean is accepted; anything else is a RangeError like spectrum', () => {
  for (const bad of [NaN, Infinity, -1, 0, 0.1, 0.27, '1.5', 'on', null, {}]) assert.throws(() => windField(1, { ...OPT, cap: bad }), RangeError, `cap ${String(bad)}`);
  for (const ok of [true, false, undefined, 0.3, 0.9, 5]) assert.doesNotThrow(() => windField(1, { ...OPT, cap: ok }), `cap ${ok}`);
  // meanSpeed scales the floor: the mean runs to 1.4 x meanSpeed, and a top speed under it would make speed < mean
  assert.throws(() => windField(1, { ...OPT, meanSpeed: 0.5, cap: 0.6 }), /mean/);
  assert.doesNotThrow(() => windField(1, { ...OPT, meanSpeed: 0.5, cap: 0.8 }));
  assert.throws(() => windField(1, { ...OPT, spectrum: 'today', cap: NaN }), RangeError);
});

// A bend, not a corner: the second difference of the speed (the change of the step, which the eye reads as a kink) over the
// frames that touch the bent part. The soft knee may add at most its own curvature (tanh'' is under 0.8 / (max - knee)) to what
// the uncapped wind already had; a hard clip adds a whole step at the corner and goes over that bound.
function kinks(seed, spectrum) {
  const on = windField(seed, { ...OPT, spectrum }), off = windField(seed, { ...OPT, spectrum, cap: false });
  const { knee, max } = on.cap, d = 1 / 60, s2 = a => Math.abs(a[2] - 2 * a[1] + a[0]);
  let soft = 0, raw = 0, clip = 0, step = 0;
  for (let t = 50; t < 1250; t += d) {
    const ts = [t - d, t, t + d], u = ts.map(x => off.at(600, 0, x).speed);
    if (Math.max(...u) <= knee) continue;
    soft = Math.max(soft, s2(ts.map(x => on.at(600, 0, x).speed)));
    raw = Math.max(raw, s2(u));
    clip = Math.max(clip, s2(u.map(s => Math.min(s, max))));
    step = Math.max(step, Math.abs(u[2] - u[1]));
  }
  return { soft, clip, bound: raw + (0.8 / (max - knee)) * step * step };
}
for (const spectrum of ['sea', 'calm', 'today']) {
  test(`cap (${spectrum}): a bend, not a corner: the second difference stays within the knee's own curvature, and a hard clip does not (red control)`, () => {
    for (const seed of [1, 5]) {
      const k = kinks(seed, spectrum);
      assert.ok(k.soft <= k.bound, `seed ${seed}: capped second difference ${k.soft} over the bound ${k.bound}`);
      assert.ok(k.clip > k.bound, `seed ${seed}: the hard clip's ${k.clip} must break the bound ${k.bound} or the test cannot see a corner`);
    }
  });
}

// ── determinism and seeking ──

test('same seed, same wind; seekable in any order; a fresh instance agrees', () => {
  for (const spectrum of ['sea', 'calm', 'today']) {
    const a = windField(5, { ...OPT, spectrum }), b = windField(5, { ...OPT, spectrum });
    const ts = [10, 3.3, 500, 12.5, 86000.1, 7.7, 10];
    const first = ts.map(t => a.at(300, 20, t));
    const second = [...ts].reverse().map(t => b.at(300, 20, t)).reverse();
    assert.deepEqual(first, second);
    assert.notDeepEqual(windField(6, { ...OPT, spectrum }).at(300, 20, 10), first[0]);
  }
});

test('stepping to t and jumping to t give the same wind; a flushed cache changes nothing', () => {
  const stepped = windField(2, OPT), jumped = windField(2, OPT);
  let last;
  for (let t = 0; t <= 400; t += 0.5) last = stepped.at(900, 0, t);
  assert.deepEqual(jumped.at(900, 0, 400), last);
  const want = jumped.at(900, 0, 40);
  for (let t = 0; t < 4000; t += 1.37) jumped.at(100, 0, t);
  assert.deepEqual(jumped.at(900, 0, 40), want);
});

// ── the contract carriers rely on ──

test('the API: properties, at(), puffs(), arrival()', () => {
  const f = windField(1, OPT);
  for (const k of ['seed', 'center', 'span', 'speed', 'meanSpeed', 'dirDeg', 'puffs', 'arrival', 'at', 'cap']) assert.ok(k in f, `has ${k}`);
  const w = f.at(500, 0, 30);
  assert.deepEqual(Object.keys(w).sort(), ['dx', 'dz', 'gust', 'mean', 'speed']);
  assert.ok(near(Math.hypot(w.dx, w.dz), 1, 1e-9));
  const ps = f.puffs(20, 60), p = ps[0];
  assert.ok(ps.length > 0 && ps.every(q => q.strength > 0 && q.R >= 100 && q.R <= 450 && Number.isFinite(q.born)));
  for (const k of ['id', 'born', 'R', 'Rc', 'strength', 'speed', 'lane', 'life']) assert.ok(k in p, `puff has ${k}`);
  assert.ok(f.puffs(20, 60, { rmin: 0, rmax: Infinity }).length > ps.length);
  assert.ok(near(f.arrival(p, 1000) - f.arrival(p, 200), 800 / p.speed, 0.5), 'a gust reaches the downwind point by distance over speed');
  const t = windField(1, { ...OPT, spectrum: 'today' }), tp = t.puffs(20, 60)[0];
  assert.ok(t.arrival(tp, 1000) > t.arrival(tp, 200));
});

test('24 hours and more: no NaN, no Infinity, nothing over the cap', () => {
  const f = windField(7, OPT);
  let bad = 0;
  for (const base of [0, 3600 * 6, 86400 - 600, 86400 * 30]) {
    for (let t = base; t < base + 600; t += 0.37) {
      const w = f.at(300 + (t % 5) * 100, 0, t);
      if (![w.speed, w.gust, w.mean, w.dx, w.dz].every(Number.isFinite) || w.speed > f.cap.max) bad++;
    }
  }
  assert.equal(bad, 0);
});
