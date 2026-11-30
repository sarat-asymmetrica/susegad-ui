import test from 'node:test';
import assert from 'node:assert/strict';
import { makeScene, scene, swellAt, palmSway, palmPose, visibleBirds, birdX, model, LOOKS, W } from './model.js';

test('makeScene: the same seed always gives the same evening (pure, deterministic)', () => {
  const a = makeScene(3), b = makeScene(3);
  assert.deepEqual(a, b);
});

test('makeScene: a different seed gives a different evening', () => {
  const a = makeScene(1), b = makeScene(2);
  assert.notEqual(a.sun.x, b.sun.x);
});

test('makeScene: two or three palms, each inside the frame at the crown', () => {
  for (const seed of [1, 2, 3, 7, 42]) {
    const S = makeScene(seed);
    assert.ok(S.palms.length === 2 || S.palms.length === 3);
    for (const p of S.palms) {
      const crownX = p.x + p.lean * p.h;
      assert.ok(crownX > 0 && crownX < W, `palm crown stays inside the frame: ${crownX}`);
    }
  }
});

test('scene(): memoised, so repeated calls with the same seed return the identical object', () => {
  assert.equal(scene(9), scene(9));
  assert.notEqual(scene(9), scene(10));
});

test('palmSway: zero wind (quiet) means zero sway, whatever the time', () => {
  const S = makeScene(1);
  for (const t of [0, 1, 5, 20]) assert.equal(palmSway(S.palms[0], t, S, 0), 0);
});

test('palmSway: with wind, it varies over time but stays small (a lean, not a fall)', () => {
  const S = makeScene(1);
  const values = [0, 1, 2, 3, 4].map(t => palmSway(S.palms[0], t, S, 1));
  assert.ok(new Set(values).size > 1, 'sway actually changes over time');
  for (const v of values) assert.ok(Math.abs(v) < 0.2, `a lean, not a fall: ${v}`);
});

test('visibleBirds: the register\'s bird factor scales how many are on screen', () => {
  const S = makeScene(1);
  assert.equal(visibleBirds(S, 0).length, 0, 'quiet: no birds in flight');
  assert.ok(visibleBirds(S, 1).length === S.birdsAll.length, 'playful: the full flock');
  assert.ok(visibleBirds(S, 0.6).length <= S.birdsAll.length);
});

test('birdX: wraps smoothly, always inside a band around the frame', () => {
  const bird = { x0: 500, v: 40 };
  for (let t = 0; t < 60; t += 3) {
    const x = birdX(bird, t);
    assert.ok(x >= -100 && x <= W + 100, `bird stays in its band: ${x} at t=${t}`);
  }
});

test('model(): quiet has no boil and no wind and no birds; playful has all three', () => {
  const quiet = model({ time: 1, seed: 1, register: 'quiet' });
  assert.equal(quiet.look.fps, 0);
  assert.equal(quiet.look.wind, 0);
  assert.equal(quiet.birds.length, 0);
  const playful = model({ time: 1, seed: 1, register: 'playful' });
  assert.ok(playful.look.fps > 0 && playful.look.wind > 0);
});

test('model(): an unknown register falls back to warm, not a crash', () => {
  const m = model({ time: 0, seed: 1, register: 'loud' });
  assert.deepEqual(m.look, LOOKS.warm);
});

test('model(): the same seed and time always give the same data (deterministic for tests and the visual-diff tool)', () => {
  const a = model({ time: 2, seed: 5, register: 'playful' });
  const b = model({ time: 2, seed: 5, register: 'playful' });
  assert.deepEqual(a, b);
});

test('swellAt: deterministic and calm (all zero) when wind is 0', () => {
  assert.deepEqual(swellAt(640, 3.2, 3, 1), swellAt(640, 3.2, 3, 1));
  for (const t of [0, 1.5, 7, 19]) {
    assert.deepEqual(swellAt(640, t, 3, 0), { heave: 0, slope: 0, pitch: 0, foam: 0 });
  }
});

test('swellAt: produces coupled heave + slope + pitch and two-component wave propagation', () => {
  const eps = 0.01;
  const samples = [0, 1.1, 2.3, 4.7, 8.2].map(t => swellAt(700, t, 2, 1));
  assert.ok(new Set(samples.map(s => s.heave)).size > 2, 'heave varies across time');
  assert.ok(new Set(samples.map(s => s.pitch)).size > 2, 'pitch varies across time');
  for (const t of [0.5, 2.1, 5.4]) {
    const c = swellAt(680, t, 2, 1);
    const numSlope = (swellAt(680 + eps, t, 2, 1).heave - swellAt(680 - eps, t, 2, 1).heave) / (2 * eps);
    assert.ok(Math.abs(c.slope - numSlope) < 1e-4, `slope matches d(heave)/dx: ${c.slope} vs ${numSlope}`);
    assert.ok(Math.abs(c.pitch - (-Math.atan(c.slope * 0.85))) < 1e-9, 'pitch couples to surface slope');
    assert.ok(Math.abs(c.pitch) < 0.15, `pitch stays physically bounded: ${c.pitch}`);
    assert.ok(c.foam >= 0 && c.foam <= 1, `foam stays in [0, 1]: ${c.foam}`);
  }
  const atX1 = swellAt(300, 3, 2, 1), atX2 = swellAt(780, 3, 2, 1);
  assert.notEqual(atX1.heave, atX2.heave, 'swell varies spatially across x');
});

test('palmSway: travelling wind creates measurable spatial phase lag between separated palm x positions', () => {
  const S = makeScene(3);
  const pBase = { ...S.palms[0], id: 101, k: 0.9 };
  const dist = 220;
  const pUp = { ...pBase, x: S.windDir > 0 ? 180 : 980 };
  const pDown = { ...pBase, x: pUp.x + S.windDir * dist };

  // At a fixed instant, separated x positions see different phases of the travelling gust.
  const diffs = [2, 6, 10, 14, 18].filter(t => Math.abs(palmSway(pUp, t, S, 1) - palmSway(pDown, t, S, 1)) > 1e-4);
  assert.ok(diffs.length >= 3, 'separated palms sway out of phase under travelling wind');

  // Lagged cross-covariance: downwind palm follows upwind palm after ~dist / 145 s (~1.5 s).
  const corrAtLag = lagSec => {
    let num = 0, n1 = 0, n2 = 0;
    const uVals = [], dVals = [];
    for (let t = 5; t <= 45; t += 0.25) {
      uVals.push(palmSway(pUp, t, S, 1));
      dVals.push(palmSway(pDown, t + lagSec, S, 1));
    }
    const uMean = uVals.reduce((a, b) => a + b, 0) / uVals.length;
    const dMean = dVals.reduce((a, b) => a + b, 0) / dVals.length;
    for (let i = 0; i < uVals.length; i++) {
      const du = uVals[i] - uMean, dd = dVals[i] - dMean;
      num += du * dd; n1 += du * du; n2 += dd * dd;
    }
    return num / Math.sqrt(n1 * n2 || 1);
  };
  const travelLag = dist / 145;
  const cPos = corrAtLag(travelLag);
  const cNeg = corrAtLag(-travelLag);
  assert.ok(cPos > cNeg + 0.1, `positive downwind lag (${cPos.toFixed(3)}) exceeds negative lag (${cNeg.toFixed(3)})`);
});

test('palmPose: zero wind gives rest pose; with wind, exposes per-frond dynamic droop and whip', () => {
  const S = makeScene(4);
  const P = S.palms[0];
  const rest = palmPose(P, 3, S, 0);
  assert.equal(rest.sway, 0);
  assert.equal(rest.gust, 0);
  for (let i = 0; i < P.fronds.length; i++) {
    assert.equal(rest.fronds[i].angle, P.fronds[i].a);
    assert.equal(rest.fronds[i].droop, P.fronds[i].droop);
    assert.equal(rest.fronds[i].bendW, 0);
    assert.equal(rest.fronds[i].whip, 0);
    assert.equal(rest.fronds[i].flutter, 0);
  }

  const live = palmPose(P, 3.4, S, 1);
  assert.equal(live.sway, palmSway(P, 3.4, S, 1));
  const droopDeltas = live.fronds.map((fp, i) => fp.droop - P.fronds[i].droop);
  const whips = live.fronds.map(fp => fp.whip);
  assert.ok(new Set(droopDeltas).size > 2, 'fronds have per-frond dynamic droop');
  assert.ok(new Set(whips).size > 2, 'fronds have per-frond dynamic whip');
});
