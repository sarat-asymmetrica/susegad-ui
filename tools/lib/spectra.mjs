// Spectra and signal measures: the lab's wind and canoe measuring modules, unified, so a scene can prove its own physics
// ("measured, not assumed"). Pure, no dependencies, runs in Node.
//
// Where the lab's two versions disagreed (wind/analysis.js, canoe/measure.js) this keeps the wind's:
//  - Welch detrends each segment linearly (the canoe only removed the mean), so a drift or a random walk does not leak into the low bins;
//  - the one-sided doubling skips the DC and Nyquist bins (the canoe doubled every bin, overstating those two by 2x);
//  - the density is x^2 per Hz (the canoe's was per rad/s: divide by 2*PI for that). bandEnergy is in x^2 either way.
// The FFT was the same radix-2 loop in both.

/** In-place radix-2 FFT of (re, im); length must be a power of two. */
export function fft(re, im) {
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

export const mean = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
export const variance = a => { const m = mean(a); let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - m) ** 2; return s / a.length; };

/** Hann-windowed, linearly detrended segments at 50% overlap, as complex spectra. */
function segments(x, nperseg) {
  if (nperseg & (nperseg - 1)) throw new RangeError(`nperseg must be a power of two, got ${nperseg}`);
  if (x.length < nperseg) throw new RangeError(`series of ${x.length} samples is shorter than one segment (${nperseg})`);
  const hann = new Float64Array(nperseg);
  let u = 0;
  for (let i = 0; i < nperseg; i++) { hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / nperseg); u += hann[i] ** 2; }
  const out = [], hop = nperseg >> 1;
  for (let s = 0; s + nperseg <= x.length; s += hop) {
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < nperseg; i++) { sx += i; sy += x[s + i]; sxx += i * i; sxy += i * x[s + i]; }
    const b = (nperseg * sxy - sx * sy) / (nperseg * sxx - sx * sx), a = (sy - b * sx) / nperseg;
    const re = new Float64Array(nperseg), im = new Float64Array(nperseg);
    for (let i = 0; i < nperseg; i++) re[i] = (x[s + i] - a - b * i) * hann[i];
    fft(re, im);
    out.push({ re, im });
  }
  return { segs: out, u };
}

/**
 * Welch power spectral density, one-sided, in x^2 per Hz.
 * @param {ArrayLike<number>} x
 * @param {number} dt seconds between samples
 * @param {number} [nperseg] a power of two
 */
export function welch(x, dt, nperseg = 2048) {
  const { segs, u } = segments(x, nperseg);
  const nf = nperseg / 2 + 1, p = new Float64Array(nf), f = new Float64Array(nf);
  for (const s of segs) for (let k = 0; k < nf; k++) p[k] += s.re[k] ** 2 + s.im[k] ** 2;
  const scale = dt / (u * segs.length);
  for (let k = 0; k < nf; k++) { p[k] *= scale * (k === 0 || k === nf - 1 ? 1 : 2); f[k] = k / (nperseg * dt); }
  return { f, p, nseg: segs.length };
}

/** Average several Welch spectra (same grid). */
export function meanSpectrum(specs) {
  const f = specs[0].f, p = new Float64Array(f.length);
  for (const s of specs) for (let k = 0; k < p.length; k++) p[k] += s.p[k] / specs.length;
  return { f, p };
}

/** Magnitude-squared coherence and cross-spectrum phase between two series. */
export function coherence(x, y, dt, nperseg = 1024) {
  const A = segments(x, nperseg), B = segments(y, nperseg);
  const nf = nperseg / 2 + 1, f = new Float64Array(nf), sxx = new Float64Array(nf), syy = new Float64Array(nf), cr = new Float64Array(nf), ci = new Float64Array(nf);
  for (let s = 0; s < A.segs.length; s++) for (let k = 0; k < nf; k++) {
    const a = A.segs[s], b = B.segs[s];
    sxx[k] += a.re[k] ** 2 + a.im[k] ** 2; syy[k] += b.re[k] ** 2 + b.im[k] ** 2;
    cr[k] += a.re[k] * b.re[k] + a.im[k] * b.im[k]; ci[k] += a.re[k] * b.im[k] - a.im[k] * b.re[k]; // conj(a) * b
  }
  const msc = new Float64Array(nf), phase = new Float64Array(nf);
  for (let k = 0; k < nf; k++) { f[k] = k / (nperseg * dt); msc[k] = (cr[k] ** 2 + ci[k] ** 2) / (sxx[k] * syy[k] || 1); phase[k] = Math.atan2(ci[k], cr[k]); }
  return { f, msc, phase };
}

/** Average a spectrum into log-spaced bins so every decade weighs the same. */
export function logBin(f, p, fmin, fmax, perDecade = 8) {
  const n = Math.max(2, Math.round(Math.log10(fmax / fmin) * perDecade)), F = [], P = [];
  for (let b = 0; b < n; b++) {
    const lo = fmin * (fmax / fmin) ** (b / n), hi = fmin * (fmax / fmin) ** ((b + 1) / n);
    let s = 0, c = 0, ls = 0;
    for (let k = 1; k < f.length; k++) if (f[k] >= lo && f[k] < hi) { s += p[k]; c++; ls += Math.log(f[k]); }
    if (c) { F.push(Math.exp(ls / c)); P.push(s / c); }
  }
  return { f: F, p: P };
}

/** Least squares on log10-log10 data. */
export function fitLine(xs, ys) {
  const lx = xs.map(Math.log10), ly = ys.map(Math.log10), n = lx.length;
  const mx = mean(lx), my = mean(ly);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (lx[i] - mx) * (ly[i] - my); sxx += (lx[i] - mx) ** 2; syy += (ly[i] - my) ** 2; }
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx, r2: (sxy * sxy) / (sxx * syy) };
}

/** The spectral exponent beta over a band (S ~ f^-beta), from log-binned Welch output. */
export function fitBeta(spec, fmin, fmax) {
  const b = logBin(spec.f, spec.p, fmin, fmax);
  const fit = fitLine(b.f, b.p);
  return { beta: -fit.slope, r2: fit.r2 };
}

/**
 * Detrended fluctuation analysis (order 1). The profile is the cumulative sum
 * of the mean-removed series; F(n) ~ n^alpha. For a stationary noise
 * beta = 2 alpha - 1 (alpha 0.5 white, 1 pink, 1.5 brown).
 */
export function dfa(x, { minBox = 8, maxBox = x.length >> 2, perDecade = 8 } = {}) {
  const m = mean(x), N = x.length, y = new Float64Array(N);
  let c = 0;
  for (let i = 0; i < N; i++) { c += x[i] - m; y[i] = c; }
  const ns = [], Fs = [];
  const nb = Math.max(4, Math.round(Math.log10(maxBox / minBox) * perDecade));
  let last = 0;
  for (let b = 0; b <= nb; b++) {
    const n = Math.round(minBox * (maxBox / minBox) ** (b / nb));
    if (n === last) continue;
    last = n;
    let tot = 0, cnt = 0;
    for (let s = 0; s + n <= N; s += n) {
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (let i = 0; i < n; i++) { sx += i; sy += y[s + i]; sxx += i * i; sxy += i * y[s + i]; }
      const bb = (n * sxy - sx * sy) / (n * sxx - sx * sx), aa = (sy - bb * sx) / n;
      for (let i = 0; i < n; i++) tot += (y[s + i] - aa - bb * i) ** 2;
      cnt += n;
    }
    ns.push(n); Fs.push(Math.sqrt(tot / cnt));
  }
  const fit = fitLine(ns, Fs);
  return { alpha: fit.slope, beta: 2 * fit.slope - 1, r2: fit.r2 };
}

/** Runs where pred holds: [{ start, len }] in samples. */
export function runs(a, pred) {
  const out = [];
  let s = -1;
  for (let i = 0; i < a.length; i++) {
    if (pred(a[i])) { if (s < 0) s = i; } else if (s >= 0) { out.push({ start: s, len: i - s }); s = -1; }
  }
  if (s >= 0) out.push({ start: s, len: a.length - s });
  return out;
}

/**
 * Gust statistics of a series.
 *  gustFactor:  mean over 10-minute windows of (peak 3 s moving average / window mean)
 *  events:      excursions above mean + k sigma: rate per minute, mean duration, CV of the gaps between starts
 *               (CV 1 is a Poisson process, below 1 is more regular than chance)
 *  calm:        the longest run, and the fraction of time, with (value - base) below `calmBelow`
 */
export function gustStats(u, dt, { base = 0, calmBelow = 0.05, window = 600, avg = 3, k = 1 } = {}) {
  const m = mean(u), sd = Math.sqrt(variance(u)), nW = Math.round(window / dt), nA = Math.max(1, Math.round(avg / dt));
  const gf = [];
  for (let w = 0; w + nW <= u.length; w += nW) {
    let peak = 0, run = 0, wm = 0;
    for (let i = 0; i < nW; i++) {
      wm += u[w + i]; run += u[w + i];
      if (i >= nA) run -= u[w + i - nA];
      if (i >= nA - 1 && run / nA > peak) peak = run / nA;
    }
    gf.push(peak / (wm / nW));
  }
  const ev = runs(u, v => v > m + k * sd);
  const gaps = [];
  for (let i = 1; i < ev.length; i++) gaps.push((ev[i].start - ev[i - 1].start) * dt);
  const gm = gaps.length ? mean(gaps) : 0;
  const calm = runs(u, v => v - base < calmBelow);
  return {
    mean: m, sd, gustFactor: gf.length ? mean(gf) : NaN,
    eventsPerMin: (ev.length / (u.length * dt)) * 60,
    eventMeanDur: ev.length ? (ev.reduce((a, r) => a + r.len, 0) / ev.length) * dt : 0,
    eventGapCV: gaps.length > 2 ? Math.sqrt(variance(gaps)) / gm : NaN,
    calmLongest: calm.reduce((a, r) => Math.max(a, r.len), 0) * dt,
    calmFraction: calm.reduce((a, r) => a + r.len, 0) / u.length,
  };
}

/** Lag (s) where the cross-correlation of two series peaks, searching +-maxLag. Positive: y lags x. */
export function xcorrLag(x, y, dt, maxLag) {
  const mx = mean(x), my = mean(y), n = x.length, L = Math.round(maxLag / dt);
  let best = -Infinity, bl = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; }
  for (let l = -L; l <= L; l++) {
    let s = 0;
    for (let i = Math.max(0, -l); i < Math.min(n, n - l); i++) s += (x[i] - mx) * (y[i + l] - my);
    if (s > best) { best = s; bl = l; }
  }
  return { lag: bl * dt, r: best / Math.sqrt(sx * sy) };
}


/** Smallest power of two >= n. */
export const nextPow2 = n => { let p = 1; while (p < n) p <<= 1; return p; };

/** FFT of a real series, zero-padded to a power of two. Returns { re, im, n } (n the padded length). */
export function rfft(x) {
  const n = nextPow2(x.length), re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < x.length; i++) re[i] = x[i];
  fft(re, im);
  return { re, im, n };
}

/**
 * The variance a one-sided density (from welch) holds in [fa, fb) Hz: the sum of p * df.
 * Over the whole band it equals the series' variance (Parseval), which is the check on the scale.
 */
export function bandEnergy(spec, fa, fb) {
  const df = spec.f[1] - spec.f[0];
  let v = 0;
  for (let k = 0; k < spec.f.length; k++) if (spec.f[k] >= fa && spec.f[k] < fb) v += spec.p[k] * df;
  return v;
}

/** Frequency (Hz) of the largest bin in [fa, fb) (the DC bin excluded). */
export function peakFreq(spec, fa = 0, fb = Infinity) {
  let best = -1, bf = NaN;
  for (let k = 1; k < spec.f.length; k++) if (spec.f[k] >= fa && spec.f[k] < fb && spec.p[k] > best) { best = spec.p[k]; bf = spec.f[k]; }
  return bf;
}

/** Seeded uniform [0,1) generator (mulberry32), so a test's signal is the same every run. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Standard normal samples from a seeded generator (Box-Muller). */
export function gaussian(n, seed = 1) {
  const r = rng(seed), a = new Float64Array(n);
  for (let i = 0; i < n; i++) a[i] = Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
  return a;
}

/**
 * Noise with power spectrum ~ f^-beta, by spectral synthesis (random phases, amplitude f^(-beta/2)), unit variance.
 * beta 0 white, 1 pink, 5/3 Kolmogorov, 2 brown. n is rounded up to a power of two.
 */
export function colouredNoise(n, beta, seed = 1) {
  const N = nextPow2(n), r = rng(seed), re = new Float64Array(N), im = new Float64Array(N);
  for (let k = 1; k < N / 2; k++) {
    const amp = k ** (-beta / 2), ph = 2 * Math.PI * r();
    re[k] = amp * Math.cos(ph); im[k] = amp * Math.sin(ph);
    re[N - k] = re[k]; im[N - k] = -im[k]; // conjugate symmetry: the inverse is real
  }
  // inverse FFT by conjugation: ifft(X) = conj(fft(conj(X))) / N; X is conjugate-symmetric so the result is real
  for (let k = 0; k < N; k++) im[k] = -im[k];
  fft(re, im);
  const out = new Float64Array(N), m = mean(re), sd = Math.sqrt(variance(re));
  for (let i = 0; i < N; i++) out[i] = (re[i] - m) / sd;
  return out;
}

/** Running sum of a series: white noise in, a random walk (beta 2) out. */
export function cumsum(x) {
  const y = new Float64Array(x.length);
  let c = 0;
  for (let i = 0; i < x.length; i++) y[i] = c += x[i];
  return y;
}

/** Sample fn(t) on a regular grid. */
export function series(fn, n, dt, t0 = 0) {
  const a = new Float64Array(n);
  for (let i = 0; i < n; i++) a[i] = fn(t0 + i * dt);
  return a;
}

/**
 * Longitudinal wind spectra near the ground, one-sided, in (m/s)^2 per Hz: the target a gust field is compared with.
 *   karman:  S(n) = 4 sigma^2 (L/U) / (1 + 70.8 (n L / U)^2)^(5/6)     (von Karman 1948, the form in ASCE 7 and Simiu and Scanlan)
 *   kaimal:  S(n) = 4 sigma^2 (Lk/U) / (1 + 6 n Lk / U)^(5/3)          (Kaimal 1972, IEC 61400-1 form with Lk = 8.1 * 0.7 z)
 * Both are flat at low n, bend near n ~ U / (2 pi L), and fall as n^(-5/3) above.
 * @returns {(n: number) => number}
 */
export function realSpectrum(kind = 'karman', { U = 5, z = 10, sigma = 0.85, L = 150 } = {}) {
  if (kind === 'karman') return n => (4 * sigma * sigma * (L / U)) / (1 + 70.8 * (n * L / U) ** 2) ** (5 / 6);
  const Lk = 8.1 * 0.7 * Math.min(60, z);
  return n => (4 * sigma * sigma * (Lk / U)) / (1 + 6 * n * Lk / U) ** (5 / 3);
}
