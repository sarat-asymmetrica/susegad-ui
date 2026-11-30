import test from 'node:test';
import assert from 'node:assert/strict';
import themb from './index.js';
import { createLeaf, leafAt, leafR, leafSd, leafHeight, areaOf, LOOKS, STILL_TIME, STEP, LC, TIPA, leafTime, model, clearMemo, inCalm } from './model.js';
import { meta } from './meta.js';
import { paramsFromAttributes } from '../../core/define-scene.js';

const run = (seed, secs, look = LOOKS.playful, each = null) => {
  const s = createLeaf(seed, look);
  for (let t = 0; t < secs; t += STEP) { s.step(STEP, null); each?.(s); }
  return s;
};
const snap = s => s.beads.map(b => [b.x, b.y, b.r].map(v => +v.toFixed(6)));

test('the leaf: a heart with a pointed tip, the cup lowest at the join', () => {
  assert.ok(leafR(0) > leafR(Math.PI / 2), 'the tip reaches further than the sides');
  assert.ok(leafR(Math.PI) < leafR(Math.PI / 2) * 0.4, 'the notch where the stalk joins');
  assert.ok(leafSd(LC[0], LC[1]) < 0 && leafSd(5, 5) > 0);
  const tip = [LC[0] + Math.cos(TIPA) * 300, LC[1] + Math.sin(TIPA) * 300];
  assert.ok(leafHeight(LC[0] + 1, LC[1], [0, 0]) < leafHeight(LC[0] + 120, LC[1] - 120, [0, 0]), 'the cup');
  assert.ok(leafHeight(...tip, [0, 0]) < leafHeight(LC[0] - 200, LC[1] - 80, [0, 0]), 'the droop toward the tip');
});

test('same seed, same water; different seeds differ', () => {
  assert.deepEqual(snap(run(3, 8)), snap(run(3, 8)));
  assert.notDeepEqual(snap(run(3, 8)), snap(run(4, 8)));
});

test('merging keeps the total area: water only arrives by rain and leaves over the edge', () => {
  const s = createLeaf(2);
  let merges = 0;
  for (let t = 0; t < 14; t += STEP) {
    const before = areaOf(s.beads), m0 = s.merged, landing = s.incoming.filter(d => s.t + STEP >= d.at).reduce((a, d) => a + d.r * d.r, 0);
    const falling = new Set(s.beads.filter(b => b.fall >= 0));
    s.step(STEP, null);
    const fell = s.beads.filter(b => b.fall >= 0 && !falling.has(b)).reduce((a, b) => a + b.r * b.r, 0);
    if (s.merged > m0) merges += s.merged - m0;
    assert.ok(Math.abs(areaOf(s.beads) - (before + landing - fell)) < 1e-6 * Math.max(1, before), `t=${s.t.toFixed(3)}`);
  }
  assert.ok(merges > 3, `${merges} merges seen`);
});

test('the pour empties the cup: after a dip the water on the leaf is far less', () => {
  const s = run(1, 12);
  const full = areaOf(s.beads);
  s.pour();
  for (let t = 0; t < 8; t += STEP) s.step(STEP, null);
  assert.ok(full > 800, `water before ${full.toFixed(0)}`);
  assert.ok(areaOf(s.beads) < full * 0.5, `${full.toFixed(0)} before, ${areaOf(s.beads).toFixed(0)} after`);
});

test('a tilt rolls the water toward the low side', () => {
  const a = run(5, 10), b = createLeaf(5);
  for (let t = 0; t < 10; t += STEP) b.step(STEP, t > 5 ? [0.17, 0] : null);
  const cx = s => { const live = s.beads.filter(x => x.fall < 0); return live.reduce((m, x) => m + x.x * x.r * x.r, 0) / Math.max(1, areaOf(s.beads)); };
  assert.ok(cx(b) > cx(a) + 20, `centre of water ${cx(a).toFixed(0)} flat, ${cx(b).toFixed(0)} tilted`);
});

test('the calm zone: no drop lands under the words, and beads are pushed out', () => {
  const box = { x: 380, y: 280, w: 360, h: 200 };
  const s = createLeaf(1); s.calm = [box];
  for (let t = 0; t < 16; t += STEP) {
    s.step(STEP, null);
    for (const d of s.incoming) assert.ok(!inCalm(d.x, d.y, [box], 20), `drop at ${d.x | 0},${d.y | 0}`);
  }
  const under = s.beads.filter(b => b.fall < 0 && inCalm(b.x, b.y, [box]));
  assert.ok(under.length === 0, `${under.length} beads under the words`);
});

test('leafAt: memoised and deterministic; inputs replay exactly; going back steps again from zero', () => {
  clearMemo();
  const inputs = [{ t: 16, tilt: [0.1, 0.05] }, { t: 17, act: 'pour' }];
  const a = snap(leafAt({ seed: 2, register: 'playful', time: 18, inputs }));
  const later = leafAt({ seed: 2, register: 'playful', time: 20, inputs });
  assert.ok(later.t > 19.9);
  clearMemo();
  assert.deepEqual(snap(leafAt({ seed: 2, register: 'playful', time: 18, inputs })), a);
  assert.deepEqual(snap(leafAt({ seed: 2, register: 'playful', time: 18, inputs: [] })), snap(leafAt({ seed: 2, register: 'playful', time: 18, inputs: [] })));
  assert.notDeepEqual(snap(leafAt({ seed: 2, register: 'playful', time: 18, inputs: [] })), a, 'the hands changed the water');
});

test('every register’s still is the plate’s moment, and warm rains more gently', () => {
  for (const r of ['quiet', 'warm', 'playful']) assert.equal(leafTime(STILL_TIME, r), STILL_TIME, r);
  assert.ok(LOOKS.warm.pace < LOOKS.playful.pace && LOOKS.warm.rain < LOOKS.playful.rain);
  assert.ok(!LOOKS.warm.touch && LOOKS.playful.touch);
  assert.deepEqual(model({ register: 'nope' }).look, LOOKS.warm);
});

test('the renderer attribute is a closed list', () => {
  assert.equal(paramsFromAttributes(themb.params, a => (a === 'renderer' ? '2d' : null)).renderer, '2d');
  assert.equal(paramsFromAttributes(themb.params, a => (a === 'renderer' ? 'gpu' : null)).renderer, 'auto');
});

test('coalescence excites quadrupole wobble along the collision axis and rings down while conserving area', () => {
  const dry = { pace: 1, rain: 0, touch: true };
  const s = createLeaf(1, dry);
  const r1 = 14, r2 = 14, p1 = [LC[0] - 11, LC[1] - 5], p2 = [LC[0] + 11, LC[1] + 5];
  assert.ok(s.dropAt(...p1, r1) && s.dropAt(...p2, r2));
  const expectedAxis = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
  let mergedWob = 0, mergedWax = 0;
  for (let i = 0; i < 240 && s.merged === 0; i++) {
    s.step(STEP, null);
    if (s.merged > 0) { mergedWob = s.beads[0].wob; mergedWax = s.beads[0].wax; }
  }
  assert.equal(s.merged, 1);
  assert.equal(s.beads.length, 1);
  assert.ok(Math.abs(areaOf(s.beads) - (r1 * r1 + r2 * r2)) < 1e-6, 'total area conserved');
  assert.ok(mergedWob > 0.25, `expected strong equal-mass wobble impulse, got ${mergedWob}`);
  assert.ok(Math.abs(Math.sin(mergedWax - expectedAxis)) < 0.15, `wobble axis aligned with collision (${mergedWax.toFixed(3)} vs ${expectedAxis.toFixed(3)})`);

  // Unequal pair has smaller reduced-mass impulse than equal pair
  const s2 = createLeaf(1, dry);
  s2.dropAt(LC[0] - 10, LC[1], 20); s2.dropAt(LC[0] + 10, LC[1], 5);
  for (let i = 0; i < 240 && s2.merged === 0; i++) s2.step(STEP, null);
  assert.equal(s2.merged, 1);
  assert.ok(s2.beads[0].wob < mergedWob * 0.6, `unequal wobble ${s2.beads[0].wob.toFixed(3)} < equal ${mergedWob.toFixed(3)}`);

  // Ring-down: monotonic amplitude decay and sign reversal over time
  let prevWob = s.beads[0].wob, minDef = Infinity, maxDef = -Infinity;
  for (let i = 0; i < 180; i++) {
    s.step(STEP, null);
    const b = s.beads[0];
    assert.ok(b.wob < prevWob, 'wobble amplitude decays monotonically');
    prevWob = b.wob;
    const def = b.wob * Math.sin(b.wph);
    minDef = Math.min(minDef, def);
    maxDef = Math.max(maxDef, def);
  }
  assert.ok(minDef < -0.02 && maxDef > 0.02, `oscillates cleanly [${minDef.toFixed(3)}, ${maxDef.toFixed(3)}]`);
  assert.ok(s.beads[0].wob < 0.03, `rings down gently (${s.beads[0].wob.toFixed(4)})`);
});

test('capillary dispersion: smaller beads oscillate faster than larger beads', () => {
  const s = createLeaf(2, { pace: 1, rain: 0, touch: true });
  s.dropAt(LC[0] - 150, LC[1], 5);
  s.dropAt(LC[0] + 150, LC[1], 22);
  for (let i = 0; i < 30; i++) s.step(STEP, null);
  assert.equal(s.beads.length, 2);
  const small = s.beads.find(b => b.r < 10), large = s.beads.find(b => b.r > 15);
  const phS0 = small.wph, phL0 = large.wph;
  for (let i = 0; i < 30; i++) s.step(STEP, null);
  const dSmall = small.wph - phS0, dLarge = large.wph - phL0;
  assert.ok(dSmall > dLarge * 3, `small dPhase=${dSmall.toFixed(2)} should be > 3x large dPhase=${dLarge.toFixed(2)}`);
});

test('elastic stalk recoil: pouring triggers damped overshoot past rest and settles; zero in quiet', () => {
  const q = run(1, 20, LOOKS.quiet);
  assert.equal(q.recoil, 0);
  assert.equal(q.recoilVel, 0);

  const s = run(1, 12, LOOKS.playful);
  s.pour();
  let enteredRest = false, minRecoil = 0, bounceAfterMin = -Infinity;
  for (let i = 0; i < 16 * 120; i++) {
    s.step(STEP, null);
    if (s.phase === 'rest') enteredRest = true;
    if (enteredRest) {
      if (s.recoil < minRecoil) { minRecoil = s.recoil; bounceAfterMin = -Infinity; }
      else bounceAfterMin = Math.max(bounceAfterMin, s.recoil);
    }
  }
  assert.ok(enteredRest, 'pour completed into rest');
  assert.ok(minRecoil < -0.02, `expected elastic overshoot past rest, got ${minRecoil.toFixed(4)}`);
  assert.ok(bounceAfterMin > 0.002, `expected damped rebound after peak overshoot, got ${bounceAfterMin.toFixed(4)}`);
  assert.ok(Math.abs(s.recoil) < 0.005 && Math.abs(s.recoilVel) < 0.01, `settled gently (${s.recoil.toFixed(5)}, ${s.recoilVel.toFixed(5)})`);
});
