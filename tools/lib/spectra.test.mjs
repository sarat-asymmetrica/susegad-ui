import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fft, rfft, nextPow2, mean, variance, welch, fitBeta, fitLine, logBin, dfa, coherence, bandEnergy, peakFreq, gustStats, runs,
  xcorrLag, colouredNoise, gaussian, cumsum, rng, series, realSpectrum,
} from './spectra.mjs';

// Every measure gets a signal with a known answer, and the same assertion is then pointed at a wrong signal and must fail.
const near = (v, want, tol) => Math.abs(v - want) <= tol;
const DT = 0.1, N = 1 << 16; // 6553.6 s at 10 Hz

test('fft: a unit impulse is flat, a cosine lands in its bin, and a length is padded up', () => {
  const re = new Float64Array(8), im = new Float64Array(8);
  re[0] = 1; fft(re, im);
  assert.deepEqual([...re], Array(8).fill(1));
  const n = 64, c = Float64Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * 5 * i) / n));
  const r = rfft(c), mag = k => Math.hypot(r.re[k], r.im[k]);
  assert.ok(near(mag(5), n / 2, 1e-9) && mag(4) < 1e-9, 'bin 5 holds n/2');
  assert.equal(rfft(new Float64Array(100)).n, 128);
  assert.equal(nextPow2(129), 256);
  assert.equal(near(mag(6), n / 2, 1e-9), false, 'red: the wrong bin does not hold it');
});

test('welch: a pure sine peaks in its bin and the band holds its power (Parseval)', () => {
  const f0 = 0.5, A = 2, x = series(t => A * Math.sin(2 * Math.PI * f0 * t), N, DT);
  const spec = welch(x, DT, 1024);
  assert.ok(near(peakFreq(spec), f0, spec.f[1]), `peak at ${peakFreq(spec)}`);
  const power = bandEnergy(spec, 0.4, 0.6), want = (A * A) / 2;
  assert.ok(near(power, want, 0.05 * want), `band power ${power} vs ${want}`);
  assert.ok(near(bandEnergy(spec, 0, Infinity), variance(x), 0.02 * variance(x)), 'whole spectrum equals the variance');
  // red: a sine at another frequency fails the same two assertions
  const y = series(t => A * Math.sin(2 * Math.PI * 1.5 * t), N, DT), sy = welch(y, DT, 1024);
  assert.equal(near(peakFreq(sy), f0, sy.f[1]), false);
  assert.equal(near(bandEnergy(sy, 0.4, 0.6), want, 0.05 * want), false);
});

test('welch: white noise holds its variance, and a constant leaves nothing after the detrend', () => {
  const x = gaussian(N, 7), spec = welch(x, DT, 1024);
  assert.ok(near(bandEnergy(spec, 0, Infinity), variance(x), 0.03 * variance(x)));
  assert.ok(bandEnergy(welch(new Float64Array(4096).fill(5), DT, 1024), 0, Infinity) < 1e-12);
  // red: doubled, the same assertion fails
  assert.equal(near(bandEnergy(spec, 0, Infinity) * 2, variance(x), 0.03 * variance(x)), false);
});

test('welch: refuses a segment that is not a power of two or longer than the series', () => {
  assert.throws(() => welch(new Float64Array(5000), DT, 1000), RangeError);
  assert.throws(() => welch(new Float64Array(100), DT, 1024), RangeError);
});

test('spectral slope: white 0, pink 1, -5/3, brown 2, and a random walk 2', () => {
  const band = [0.02, 2];
  for (const beta of [0, 1, 5 / 3, 2]) {
    const got = fitBeta(welch(colouredNoise(N, beta, 3), DT, 2048), ...band);
    assert.ok(near(got.beta, beta, 0.1), `synthesised beta ${beta}: measured ${got.beta.toFixed(3)}`);
  }
  const walk = fitBeta(welch(cumsum(gaussian(N, 11)), DT, 2048), ...band);
  assert.ok(near(walk.beta, 2, 0.15), `random walk ${walk.beta}`);
  // red: white noise fails the -5/3 assertion, and the walk fails the white one
  const white = fitBeta(welch(gaussian(N, 5), DT, 2048), ...band);
  assert.equal(near(white.beta, 5 / 3, 0.1), false);
  assert.equal(near(walk.beta, 0, 0.1), false);
});

test('fitLine and logBin: an exact power law gives its exponent', () => {
  const xs = [1, 2, 4, 8, 16], ys = xs.map(x => 3 * x ** -1.5);
  const fit = fitLine(xs, ys);
  assert.ok(near(fit.slope, -1.5, 1e-9) && near(fit.r2, 1, 1e-9));
  const f = Float64Array.from({ length: 1000 }, (_, i) => i / 10), p = f.map(v => (v > 0 ? v ** -2 : 0));
  const b = logBin(f, p, 0.5, 40);
  assert.ok(b.f.length > 8 && near(fitLine(b.f, b.p).slope, -2, 0.02));
});

test('DFA: white 0.5, pink 1, brown and a walk 1.5; beta = 2 alpha - 1', () => {
  const w = dfa(gaussian(N, 2));
  assert.ok(near(w.alpha, 0.5, 0.05), `white ${w.alpha}`);
  const p = dfa(colouredNoise(N, 1, 4));
  assert.ok(near(p.alpha, 1, 0.08), `pink ${p.alpha}`);
  const b = dfa(colouredNoise(N, 2, 6));
  assert.ok(near(b.alpha, 1.5, 0.1), `brown ${b.alpha}`);
  const walk = dfa(cumsum(gaussian(N, 9)));
  assert.ok(near(walk.alpha, 1.5, 0.1), `walk ${walk.alpha}`);
  assert.ok(near(w.beta, 2 * w.alpha - 1, 1e-12));
  // red: the walk fails the white assertion, the white noise fails the walk one
  assert.equal(near(walk.alpha, 0.5, 0.05), false);
  assert.equal(near(w.alpha, 1.5, 0.1), false);
});

test('coherence: a delayed copy is 1 with the right phase, independent noise is near 0', () => {
  const x = gaussian(N + 40, 21), a = x.subarray(40, N + 40), d = 8; // y(t) = x(t - d)
  const y = x.subarray(40 - d, N + 40 - d);
  const c = coherence(a, y, DT, 1024), lo = c.msc.slice(2, 400);
  assert.ok(mean(lo) > 0.95, `delayed copy ${mean(lo)}`);
  const k = 100, want = -2 * Math.PI * c.f[k] * d * DT; // y lags x: the phase of conj(X) Y is -2 pi f d
  const wrapped = ((want + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  assert.ok(near(c.phase[k], wrapped, 0.1), `phase ${c.phase[k]} want ${wrapped}`);
  const indep = coherence(a, gaussian(N, 22), DT, 1024), im = mean(indep.msc.slice(2, 400));
  assert.ok(im < 0.08, `independent ${im}`);
  // red: the independent pair fails the "is coherent" assertion, the copy fails the "is independent" one
  assert.equal(im > 0.95, false);
  assert.equal(mean(lo) < 0.08, false);
});

test('xcorrLag: finds the delay and its sign', () => {
  const x = gaussian(4000, 31), y = new Float64Array(4000);
  for (let i = 12; i < 4000; i++) y[i] = x[i - 12];
  const r = xcorrLag(x, y, DT, 3);
  assert.ok(near(r.lag, 1.2, 1e-9) && r.r > 0.99);
  assert.equal(near(xcorrLag(x, gaussian(4000, 32), DT, 3).lag, 1.2, 1e-9), false);
});

test('gustStats: regular pulses give their rate, duration, no gap spread and the longest calm', () => {
  const n = 12000, u = new Float64Array(n); // 1200 s at 10 Hz
  for (let p = 0; p < 120; p++) for (let i = 0; i < 10; i++) u[p * 100 + 50 + i] = 1; // 1 s every 10 s
  const g = gustStats(u, DT, { k: 1 });
  assert.ok(near(g.eventsPerMin, 6, 0.1), `events/min ${g.eventsPerMin}`);
  assert.ok(near(g.eventMeanDur, 1, 1e-9));
  assert.ok(near(g.eventGapCV, 0, 1e-9));
  assert.ok(near(g.calmLongest, 9, 1e-9), `calm ${g.calmLongest}`);
  assert.ok(near(g.calmFraction, 0.9, 1e-9));
  assert.ok(g.gustFactor > 1.05, `peak over mean ${g.gustFactor}`);
  // red: a steady wind has no events and a factor of exactly 1; Poisson timing has a gap spread near 1, not 0
  const flat = gustStats(new Float64Array(n).fill(2), DT, { base: 2 });
  assert.equal(flat.eventsPerMin, 0);
  assert.ok(near(flat.gustFactor, 1, 1e-9));
  const r = rng(5), pois = new Float64Array(n);
  for (let t = 0; t < n;) { t += Math.ceil(-Math.log(1 - r()) * 100); for (let i = 0; i < 10 && t + i < n; i++) pois[t + i] = 1; t += 10; }
  assert.equal(near(gustStats(pois, DT).eventGapCV, 0, 0.1), false);
  assert.ok(near(gustStats(pois, DT).eventGapCV, 1, 0.3));
});

test('runs: finds the stretches, including one that runs to the end', () => {
  assert.deepEqual(runs([0, 1, 1, 0, 1], v => v > 0), [{ start: 1, len: 2 }, { start: 4, len: 1 }]);
});

test('realSpectrum: von Karman falls as -5/3 above its corner and holds sigma^2 in total', () => {
  const S = realSpectrum('karman'), fs = [], ps = [];
  for (let f = 0.1; f < 3; f *= 1.2) { fs.push(f); ps.push(S(f)); }
  assert.ok(near(fitLine(fs, ps).slope, -5 / 3, 0.05));
  let tot = 0; const df = 1e-4; for (let f = df / 2; f < 200; f += df) tot += S(f) * df;
  assert.ok(near(tot, 0.85 ** 2, 0.03 * 0.85 ** 2), `variance ${tot}`);
  assert.equal(near(fitLine(fs, ps).slope, -1, 0.05), false);
});
