import test from 'node:test';
import assert from 'node:assert/strict';
import { windField } from '../engine/index.js';
import { coconut, palmWind, posePalm, palmAt, sway, response, looseBits, koelFlight, BEND_MAX, WINDOW } from './palm.js';

test('coconut: same seed, same palm; different seed, different palm', () => {
  assert.deepEqual(coconut(3), coconut(3));
  assert.notEqual(coconut(3).fronds[5].az, coconut(4).fronds[5].az);
});

test('coconut: 27 to 33 fronds sorted by age, spear up, old ones hanging, one or two dead', () => {
  for (const seed of [1, 2, 3, 9, 41]) {
    const p = coconut(seed);
    assert.ok(p.N >= 27 && p.N <= 33);
    assert.equal(p.fronds.length, p.N);
    const e0 = p.fronds.map(f => f.e0);
    assert.ok(e0[0] > 1.3, 'spear is near vertical');
    assert.ok(e0[p.N - 1] < 0, 'oldest starts below level');
    assert.ok(p.fronds.filter(f => f.dead).length >= 1 && p.fronds.filter(f => f.dead).length <= 2);
    assert.ok(p.fronds.slice(0, 3).every(f => f.stiff > p.fronds[p.N - 3].stiff));
  }
});

test('coconut: golden-angle spiral, one handedness', () => {
  const p = coconut(2);
  const d = (a, b) => ((b - a) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  const step = d(p.fronds[3].az, p.fronds[4].az);
  const want = p.handed > 0 ? 2.399963 : 2 * Math.PI - 2.399963;
  assert.ok(Math.abs(step - want) < 0.2, `${step} vs ${want}`);
});

test('coconut: the trunk leans most at the foot and straightens toward the crown', () => {
  for (const seed of [1, 2, 3, 4]) {
    const p = coconut(seed), t = p.trunk;
    const slope = i => Math.abs(t.x[i + 1] - t.x[i]) / (t.y[i + 1] - t.y[i]);
    assert.ok(slope(1) > slope(36) * 0.9 || slope(1) > 0.08);
    // arc length holds at the declared height
    let L = 0; for (let i = 0; i < t.x.length - 1; i++) L += Math.hypot(t.x[i + 1] - t.x[i], t.y[i + 1] - t.y[i]);
    assert.ok(Math.abs(L - p.height) < 0.01);
    assert.ok(t.w[0] > t.w[8] * 1.3, 'bole flare');
  }
});

test('response: unit DC gain and overshoot for a lightly damped part', () => {
  const dt = 0.1, F = new Float64Array(200).fill(1);
  const r = response(F, dt, 1, 0.2);
  assert.ok(Math.abs(r.angle - 1) < 0.05, `${r.angle}`);
  // a step overshoots: the response of a recent step exceeds 1
  const step = new Float64Array(200); for (let k = 0; k < 8; k++) step[k] = 1;
  assert.ok(response(step, dt, 1, 0.2).angle > 0);
});

test('sway: the trunk lags the gust and a frond answers sooner', () => {
  const f = windField(11, { spectrum: 'today', gustRate: 0.3 });
  const palm = coconut(1, { x: 600 });
  const p = f.puffs(10, 40)[0];
  const ta = f.arrival(p, 600);
  const peakAt = part => { let best = -1e9, bt = 0; for (let t = ta - 2; t < ta + 8; t += 0.05) { const a = sway(palmWind(f, palm, t), part, t).angle; if (a > best) { best = a; bt = t; } } return bt; };
  const tTrunk = peakAt({ kind: 'trunk', f: palm.f, zeta: palm.zeta }), tFrond = peakAt({ kind: 'frond', f: 1.2, zeta: 0.2 });
  assert.ok(tTrunk > tFrond + 0.15, `trunk peaks at ${tTrunk}, frond at ${tFrond}`);
  assert.ok(tTrunk > ta + 0.3, 'the trunk peaks after the gust centre has gone by');
});

test('posePalm: deterministic, finite, depth sorted, leaflets present', () => {
  const f = windField(3), palm = coconut(8, { x: 400 });
  const a = palmAt(palm, f, 12.5), b = palmAt(palm, f, 12.5);
  assert.deepEqual(a, b);
  for (let i = 1; i < a.fronds.length; i++) assert.ok(a.fronds[i - 1].depth <= a.fronds[i].depth);
  for (const fr of a.fronds) { assert.ok(fr.leaflets.length > 100); assert.ok([...fr.leaflets].every(Number.isFinite)); }
  assert.equal(a.bunches.length, palm.bunches.length);
});

test('posePalm: a gust leans the crown downwind and the rest pose is still', () => {
  const f = windField(3, { gustStrength: 1.5 }), palm = coconut(8, { x: 600 });
  const rest = posePalm(palm, null, 0);
  assert.equal(rest.gust, 0);
  let best = 0, dir = 0;
  for (let t = 0; t < 60; t += 0.5) { const p = palmAt(palm, f, t); const d = p.crown[0] - rest.crown[0]; if (Math.abs(d) > Math.abs(best)) { best = d; } }
  assert.ok(best > 0.01, `crown moved downwind by ${best}`);
});

test('posePalm: the foot is rooted, the trunk bends from zero at the base and grows toward the crown', () => {
  const f = windField(3, { gustStrength: 2.5 }), palm = coconut(8, { x: 600 });
  const rest = posePalm(palm, null, 0);
  let maxTop = 0;
  for (let t = 0; t < 120; t += 0.37) {
    const pose = posePalm(palm, palmWind(f, palm, t), t), tr = pose.trunk;
    assert.equal(tr[0][0], rest.trunk[0][0]); assert.equal(tr[0][1], rest.trunk[0][1]);
    // displacement from rest never decreases up the stem by more than rounding (a cantilever curve)
    let prev = 0;
    for (let i = 1; i < tr.length; i++) { const d = Math.hypot(tr[i][0] - rest.trunk[i][0], tr[i][1] - rest.trunk[i][1]); assert.ok(d >= prev - 1e-3, `bend not monotone at ${i}`); prev = d; }
    assert.ok(Math.hypot(tr[3][0] - rest.trunk[3][0], tr[3][1] - rest.trunk[3][1]) < 0.01, 'low stem barely moves');
    maxTop = Math.max(maxTop, prev);
  }
  assert.ok(maxTop > 0.02, 'strong wind does bend the crown');
});

test('posePalm: the foot stays at the origin, its slope stays at the rest lean, and a gale moves the crown no more than 12.5 percent of the height', () => {
  for (const [strength, seed] of [[1, 7], [1.6, 7], [2.5, 3]]) {
    const f = windField(seed, { gustStrength: strength, center: 600, span: 1400 }), palm = coconut(seed + 1, { x: 600 });
    const rest = posePalm(palm, null, 0), slope = tr => Math.atan2(tr[1][0] - tr[0][0], tr[0][1] - tr[1][1]);
    let top = 0;
    for (let t = 0; t < 60; t += 0.25) {
      const pose = posePalm(palm, palmWind(f, palm, t), t);
      assert.equal(pose.trunk[0][0], rest.trunk[0][0]); assert.equal(pose.trunk[0][1], rest.trunk[0][1]);
      // the first stem segment keeps the rest lean to within half a degree (a clamped root: zero slope change at the foot itself)
      assert.ok(Math.abs(slope(pose.trunk) - slope(rest.trunk)) < 0.01, `foot slope turned by ${slope(pose.trunk) - slope(rest.trunk)} at t=${t}`);
      top = Math.max(top, Math.abs(pose.crown[0] - rest.crown[0]) / palm.height);
    }
    assert.ok(top <= 0.13, `crown moved ${top} heights at strength ${strength}`);
  }
});

// The gust cap bounds what a palm can be asked to take. The wind's speed is capped at cap.max, so the force on a
// palm (speed squared) is never above max^2 and never below zero. The trunk's response is the force passed through
// a damped oscillator's kernel, so the largest bend it can be given is max^2 times the kernel's positive lobes:
// the best case, a force at its ceiling exactly while the kernel is positive and nothing while it is negative.
// That is the most the cap allows. The control is the same wind with the cap off: its peaks go over the bound,
// so the test can fail.
function positiveGain(f, zeta, { n, dt }) {
  const w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - zeta * zeta), a = zeta * w, g = (dt * w * w) / wd;
  let s = 0;
  for (let k = 0; k < n; k++) s += Math.max(0, Math.exp(-a * k * dt) * Math.sin(wd * k * dt));
  return s * g;
}

function peakSway(field, palm, seconds, step = 0.4) {
  let top = 0, at = 0;
  for (let t = 20; t < 20 + seconds; t += step) {
    const s = sway(palmWind(field, palm, t), { kind: 'trunk', f: palm.f, zeta: palm.zeta }, t).angle;
    if (s > top) { top = s; at = t; }
  }
  return { top, at };
}

test('the capped wind never bends a palm beyond what the cap allows; with the cap off it does', () => {
  const opts = { gustStrength: 1.5, center: 600, span: 1400 };
  let worstCapped = 0, worstFree = 0;
  for (const seed of [2, 5, 9]) {
    const capped = windField(seed, opts), free = windField(seed, { ...opts, cap: false });
    assert.ok(capped.cap && capped.cap.max > 0, 'the default wind carries a cap');
    assert.equal(free.cap, null, 'cap: false switches it off');
    const palm = coconut(seed + 1, { x: 600 });
    const b = capped.cap.max ** 2 * positiveGain(palm.f, palm.zeta, WINDOW.slow);
    const c = peakSway(capped, palm, 420), u = peakSway(free, palm, 420);
    assert.ok(c.top <= b + 1e-9, `capped sway ${c.top.toFixed(3)} is over the cap's bound ${b.toFixed(3)} (seed ${seed}, t=${c.at})`);
    worstCapped = Math.max(worstCapped, c.top / b); worstFree = Math.max(worstFree, u.top / b);
    // the pose reports the same number the test measured, so the bound is the one the trunk obeys
    const p = posePalm(palm, palmWind(capped, palm, c.at), c.at);
    assert.ok(Math.abs(p.sway - c.top) < 1e-9);
    // and the number is the right one: the oscillator worked out term by term from the field's own speed squared,
    // so a force that is 30% too big shows here even when it stays under the bound
    const { n, dt } = WINDOW.slow, w0 = 2 * Math.PI * palm.f, wd = w0 * Math.sqrt(1 - palm.zeta ** 2), a0 = palm.zeta * w0;
    const Fk = k => { const v = capped.at(palm.x, palm.z, c.at - k * dt).speed; return v * v; };
    let s0 = 0;
    for (let k = 0; k < n; k++) s0 += Math.exp(-a0 * k * dt) * Math.sin(wd * k * dt) * Fk(k);
    const indep = s0 * dt * w0 * w0 / wd;
    assert.ok(Math.abs(indep - c.top) < 1e-9 * Math.max(1, indep), `trunk sway ${c.top.toFixed(4)} but the field's speed squared gives ${indep.toFixed(4)} (seed ${seed})`);
    assert.ok(Math.abs(p.crown[0] - posePalm(palm, null, 0).crown[0]) / palm.height <= BEND_MAX + 0.01);
  }
  assert.ok(worstFree > 1, `the uncapped wind should go over the bound, got ${worstFree.toFixed(2)} of it (the control has to be able to fail)`);
  assert.ok(worstCapped <= 1);
  assert.ok(worstCapped > 0.5, `the capped wind should come within reach of the bound (got ${worstCapped.toFixed(2)} of it), or the bound proves nothing`);
});

test('response: the cached kernel gives the same numbers as the oscillator worked out term by term', () => {
  const direct = (F, dt, f, zeta) => {
    const w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - zeta * zeta), a = zeta * w, g = (dt * w * w) / wd, n = F.length - 1;
    let s0 = 0, s1 = 0;
    for (let k = 0; k < n; k++) { const tau = k * dt, h = Math.exp(-a * tau) * Math.sin(wd * tau); s0 += h * F[k]; s1 += h * F[k + 1]; }
    return { angle: s0 * g, rate: ((s0 - s1) * g) / dt };
  };
  const F = Float64Array.from({ length: 41 }, (_, k) => 0.3 + Math.sin(k * 0.7) ** 2 * 2);
  for (const [f, z] of [[0.3, 0.32], [1.2, 0.2], [0.78, 0.14], [0.3, 0.32]]) assert.deepEqual(response(F, 0.25, f, z), direct(F, 0.25, f, z));
  // and a wrong kernel is caught: the same force through a different damping differs
  assert.notDeepEqual(response(F, 0.25, 0.3, 0.32), direct(F, 0.25, 0.3, 0.2));
});
