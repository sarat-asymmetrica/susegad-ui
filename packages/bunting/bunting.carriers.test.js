// Bunting as carriers on the library's wind: the owner's scrunch (capped against uncapped), the kit's gauges green in the dwell
// with red controls, and the contract. The lab's own tests are in bunting.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeScene, poseOf, makeRig, phaseOf, pennantFrame, bannerFrame, carriersOf, bannerCarrier, planPeriod, LULL_K, PEN_LULL_K, SP, PLACES } from './bunting.js';
import { fakeKit, captionsOf } from './kit.js';
import { Tally, verdict, LIMITS, checkCarrier } from '../engine/index.js';
import { shearX } from '../engine/src/carrier-controls.js';

const kit = fakeKit();
const posesAt = (scene, t, still = false) => [poseOf(scene, 0, t, { still }), poseOf(scene, 1, t, { still })];
/** A phase held in the free state (no lull), at any time: the banner as the wind alone would have it. */
const freePhase = rig => ({ phase: 'hold', index: 0, next: 0, lull: 0, u: 0.5, cycle: 0, entry: { ...rig.plan[0], enterAt: -1e5, t0: -1e5, t1: 1e5 } });
const frameAtT = (rig, sc, t, ph) => (rig.mode === 'banner' ? bannerFrame(rig, sc, posesAt(sc, t), t, { phase: ph }) : pennantFrame(rig, sc, posesAt(sc, t), t, { phase: ph }));

/**
 * How narrow the banner's downwind (right-hand) end gets: the screen distance between the column at 85% of the width and the
 * last column, row by row, over what a calm sheet would have (15% of its width); the least over the rows. 1 is calm; the lab's
 * scrunch was the cloth bunching up at that end. (A median calm banner reads 0.91 here.)
 */
const endWidth = fr => {
  const { cols, rows, X, Y, Z, w } = fr.mesh, N1 = cols + 1, i0 = Math.round(cols * 0.85);
  let m = Infinity;
  for (let j = 0; j <= rows; j++) {
    const a = j * N1 + i0, b = j * N1 + cols;
    m = Math.min(m, Math.hypot(X[b] - X[a], Y[b] + SP * Z[b] - Y[a] - SP * Z[a]) / (0.15 * w));
  }
  return m;
};
const SCRUNCH = 0.65;

test('instrument: endWidth reads 1 on a flat sheet and drops when the downwind end is bunched', () => {
  const sc = makeScene({ seed: 2 }), rb = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit });
  const f = bannerFrame(rb, sc, posesAt(sc, 0, true), 0, { still: true });
  assert.ok(endWidth(f) > 0.95, `rest ${endWidth(f).toFixed(3)}`);
  const { cols, rows, X } = f.mesh, N1 = cols + 1, i0 = Math.round(cols * 0.85), bunched = { ...f, mesh: { ...f.mesh, X: Float32Array.from(X) } };
  for (let j = 0; j <= rows; j++) for (let i = i0; i <= cols; i++) bunched.mesh.X[j * N1 + i] = X[j * N1 + i0] + (X[j * N1 + i] - X[j * N1 + i0]) * 0.4;
  assert.ok(endWidth(bunched) < SCRUNCH, `bunched ${endWidth(bunched).toFixed(3)}`);
});

test('the owner\'s scrunch: in the strongest gusts the banner\'s downwind end bunches up uncapped, and does not under the engine\'s gust cap', () => {
  // The cloth answers a gust like an oscillator of about 0.55 Hz, so the bunching comes 0 to 3 s after the speed peaks. For each
  // seed take the three strongest raw peaks (cap off) at the middle of the span and watch the free banner (no lull: the worst
  // case) for 3.5 s from each: the same seed and the same instants, capped and uncapped.
  const xm = (PLACES[0].x + PLACES[1].x) / 2, worst = { true: [], false: [] };
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const raw = makeScene({ seed, wind: 1.3, cap: false }), S = [];
    for (let t = 20; t < 620; t += 1 / 30) S.push([t, raw.field.at(xm, 0, t).speed]);
    const pk = [];
    for (let k = 2; k < S.length - 2; k++) if (S[k][1] > S[k - 1][1] && S[k][1] >= S[k + 1][1]) pk.push(S[k]);
    pk.sort((a, b) => b[1] - a[1]);
    const picked = [];
    for (const p of pk) { if (picked.every(q => Math.abs(q[0] - p[0]) > 8)) picked.push(p); if (picked.length === 3) break; }
    assert.ok(picked[0][1] > 1.95, `seed ${seed}: the raw peak is well above the cap (1.89) (${picked[0][1].toFixed(2)})`);
    for (const cap of [true, false]) {
      const sc = makeScene({ seed, wind: 1.3, cap }), rig = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit }), free = freePhase(rig);
      assert.equal(!!sc.field.cap, cap, 'the cap is what differs');
      for (const [t0] of picked) {
        let w = Infinity;
        for (let d = 0; d <= 3.5; d += 1 / 15) w = Math.min(w, endWidth(frameAtT(rig, sc, t0 + d, free)));
        worst[cap].push(w);
      }
    }
  }
  const fmt = a => a.map(x => x.toFixed(2)).join(' '), capped = worst.true, uncapped = worst.false;
  assert.ok(Math.min(...capped) >= SCRUNCH, `capped: narrowest end ${Math.min(...capped).toFixed(3)} (limit ${SCRUNCH}); ${fmt(capped)}`);
  const bunched = uncapped.filter(w => w < SCRUNCH).length;
  assert.ok(bunched >= 4, `uncapped, the red control: ${bunched} of ${uncapped.length} peaks bunch the end below ${SCRUNCH}; ${fmt(uncapped)}`);
  assert.ok(Math.min(...uncapped) < Math.min(...capped) - 0.08, `uncapped narrowest ${Math.min(...uncapped).toFixed(3)} against capped ${Math.min(...capped).toFixed(3)}`);
  if (process.env.SHOW) console.log(`scrunch: capped min ${Math.min(...capped).toFixed(3)} mean ${(capped.reduce((a, b) => a + b) / capped.length).toFixed(3)} | uncapped min ${Math.min(...uncapped).toFixed(3)} mean ${(uncapped.reduce((a, b) => a + b) / uncapped.length).toFixed(3)} | under ${SCRUNCH}: capped 0, uncapped ${bunched} of ${uncapped.length}`);
});

test('carriers: the banner and each pennant keep the kit\'s contract, and the banner\'s tautness is the lull\'s own damping', () => {
  const sc = makeScene({ seed: 5, wind: 1.2 });
  for (const mode of ['banner', 'pennant']) {
    const rig = makeRig(sc, { mode, captions: captionsOf(), measure: kit }), t = rig.plan[1].t0 + 2, fr = frameAtT(rig, sc, t, phaseOf(rig, t));
    const list = carriersOf(rig, fr);
    assert.ok(list.length >= 1);
    for (const { carrier, glyphs } of list) {
      assert.deepEqual(checkCarrier(carrier), [], `${mode}: ${carrier.name}`);
      assert.ok(glyphs.length > 0);
    }
  }
  const rb = makeRig(sc, { mode: 'banner', captions: captionsOf(), measure: kit }), t = rb.plan[0].t0 + 2, fb = frameAtT(rb, sc, t, phaseOf(rb, t));
  const c = bannerCarrier(rb, fb), N1 = rb.banner.cols + 1, i = 14, j = 10, m = 1 / (1 + LULL_K * fb.lull * rb.tables.rho[j * N1 + i]);
  assert.ok(Math.abs(c.tautness(i / rb.banner.cols, j / rb.banner.rows) - (1 - m)) < 1e-9, 'tautness = 1 - the damping factor m');
  assert.equal(PEN_LULL_K, 3);
});

/** The kit's gauges over a stretch of dwell frames: seeds x readings, wobble from the frame a 30th of a second on. */
function dwellTally(mode, { wind = 1.3, seeds = [3, 7, 11], step = 0.5, lull = null, wrap = null } = {}) {
  const tal = new Tally();
  for (const seed of seeds) {
    const sc = makeScene({ seed, wind }), rig = makeRig(sc, { mode, captions: captionsOf(), measure: kit }), per = planPeriod(rig.plan);
    for (let t = 0; t < 3 * per; t += step) {
      let ph = phaseOf(rig, t);
      if (ph.phase !== 'hold') continue;
      if (lull != null) ph = { ...ph, lull };
      const A = carriersOf(rig, frameAtT(rig, sc, t, ph)), B = carriersOf(rig, frameAtT(rig, sc, t + 1 / 30, ph));
      A.forEach((a, k) => tal.add(wrap ? wrap(a.carrier) : a.carrier, a.glyphs, { next: wrap ? wrap(B[k].carrier) : B[k].carrier }));
    }
  }
  return tal;
}

test('the kit\'s gauges are green on the banner in the dwell (LIMITS.dwell), on the capped sea wind', () => {
  const s = dwellTally('banner').summary(), v = verdict(s, LIMITS.dwell);
  if (process.env.SHOW) console.log('banner dwell', JSON.stringify(s));
  assert.ok(s.frames > 300 && s.glyphSamples > 5000, `${s.frames} frames, ${s.glyphSamples} glyphs`);
  assert.ok(v.pass, `banner dwell failed ${v.failed.join(', ')}: ${JSON.stringify(s)}`);
  assert.ok(s.wobbleMax !== null && s.outsideFrac === 0 && s.away === 0, 'wobble was measured; nothing outside or facing away');
});

test('the kit\'s gauges are green on the pennants in the dwell (LIMITS.dwell), koel visits included', () => {
  const s = dwellTally('pennant', { step: 0.8 }).summary(), v = verdict(s, LIMITS.dwell);
  if (process.env.SHOW) console.log('pennant dwell', JSON.stringify(s));
  assert.ok(s.frames > 1000, `${s.frames} pennant frames`);
  assert.ok(v.pass, `pennant dwell failed ${v.failed.join(', ')}: ${JSON.stringify(s)}`);
});

test('red controls: with no lull, or with the picture sheared, the same gauges go red', () => {
  const noLullBanner = verdict(dwellTally('banner', { seeds: [3], step: 0.8, lull: 0 }).summary(), LIMITS.dwell);
  assert.ok(!noLullBanner.pass && noLullBanner.failed.includes('glyph wobble px (max)'), `banner without the lull failed: ${noLullBanner.failed.join(', ') || 'nothing'}`);
  const noLullPen = verdict(dwellTally('pennant', { seeds: [3], step: 1.2, lull: 0 }).summary(), LIMITS.dwell);
  assert.ok(!noLullPen.pass, `pennants without the lull failed: ${noLullPen.failed.join(', ') || 'nothing'}`);
  const sheared = verdict(dwellTally('banner', { seeds: [3], step: 1.5, wrap: c => shearX(c, 1.2) }).summary(), LIMITS.dwell);
  assert.ok(!sheared.pass && sheared.failed.includes('max shear (cond)'), `sheared banner failed: ${sheared.failed.join(', ') || 'nothing'}`);
});
