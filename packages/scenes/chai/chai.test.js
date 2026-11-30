import test from 'node:test';
import assert from 'node:assert/strict';
import chai from './index.js';
import { model, curl, streamline, wispWindow, wispsAt, vineGeometry, vineGrowth, flameState, VINE_GEO, LOOKS, STEAM, STILL_TIME, GLASS, DIYA, SPOUT, FLAME, VINE, W, H, leafShape, place } from './model.js';
import { meta } from './meta.js';
import { paramsFromAttributes } from '../../core/define-scene.js';

test('curl noise has no divergence: what flows in flows out', () => {
  for (const [x, y] of [[200, 200], [600, 100], [900, 300]]) {
    const e = 0.5, t = 3, z = 0.4;
    const dvx = (curl(x + e, y, t, z)[0] - curl(x - e, y, t, z)[0]) / (2 * e);
    const dvy = (curl(x, y + e, t, z)[1] - curl(x, y - e, t, z)[1]) / (2 * e);
    const scale = Math.hypot(...curl(x, y, t, z)) || 1;
    assert.ok(Math.abs(dvx + dvy) / scale < 0.05, `${x},${y}: ${dvx + dvy}`);
  }
});

test('steam rises: every streamline climbs', () => {
  const pts = streamline(GLASS.cx, GLASS.level - 4, 2, 0.37);
  assert.ok(pts.at(-1)[1] < pts[0][1] - 150);
  for (let i = 1; i < pts.length; i++) assert.ok(pts[i][1] < pts[i - 1][1] + 1e-9);
});

test('a wisp is a window that slides up its streamline and fades', () => {
  const pts = streamline(GLASS.cx, GLASS.level, 1, 0.1);
  const early = wispWindow(pts, 0.5, STEAM.life), late = wispWindow(pts, 3, STEAM.life);
  assert.ok(late.at(-1)[1] < early.at(-1)[1]);
  const w = wispsAt(10);
  assert.ok(w.length >= 4 && w.length <= 7, `${w.length} wisps`);
  for (const { age, alpha } of w) { assert.ok(age >= 0 && age <= STEAM.life); assert.ok(alpha >= 0 && alpha <= 0.62); }
});

test('the creeper grows along its rule in order and is grown by 3.4 s', () => {
  const g = vineGeometry();
  assert.deepEqual(g.leaves, VINE_GEO.leaves);
  assert.ok(g.stem.length > VINE.x1 - VINE.x0);
  for (let i = 1; i < g.leaves.length; i++) assert.ok(g.leaves[i].d >= g.leaves[i - 1].d);
  assert.ok(Math.abs(vineGrowth(0)) < 1e-12); assert.ok(Math.abs(vineGrowth(3.4) - 1) < 1e-12);
  assert.ok(vineGrowth(1) < vineGrowth(2));
});

test('lit is the lamp’s state; every register’s still is the plate’s moment', () => {
  assert.equal(model({ params: { lit: false } }).lit, false);
  assert.equal(model({ params: {} }).lit, true);
  assert.equal(paramsFromAttributes(chai.params, n => (n === 'lit' ? 'false' : null)).lit, false);
  for (const r of ['quiet', 'warm', 'playful']) assert.equal(model({ time: STILL_TIME, register: r }).t, STILL_TIME);
  assert.ok(LOOKS.warm.pace < LOOKS.playful.pace && !LOOKS.warm.hand && LOOKS.playful.hand);
});

test('streamline with pointer wake smoothly deflects nearby wisps, leaves far ones untouched, and stays deterministic', () => {
  const wake = { x: GLASS.cx + 4, y: GLASS.level - 70, vx: 1.6, vy: -0.1, strength: 1 };
  const base = streamline(GLASS.cx, GLASS.level - 4, 2.5, 0.37);
  const w1 = streamline(GLASS.cx, GLASS.level - 4, 2.5, 0.37, 90, 2.2, 0.55, wake);
  const w2 = streamline(GLASS.cx, GLASS.level - 4, 2.5, 0.37, 90, 2.2, 0.55, wake);
  assert.deepEqual(w1, w2);

  // Near the wake, wisps deflect smoothly and never flip downward
  let maxDx = 0;
  for (let i = 1; i < w1.length; i++) {
    assert.ok(w1[i][1] < w1[i - 1][1] + 1e-9, `step ${i} must keep rising`);
    maxDx = Math.max(maxDx, Math.abs(w1[i][0] - base[i][0]));
  }
  assert.ok(maxDx > 4 && maxDx < 45, `expected gentle deflection, got maxDx=${maxDx}`);

  // Smoothness: adjacent segments along the disturbed streamline never snap
  for (let i = 1; i < w1.length; i++) {
    const seg = Math.hypot(w1[i][0] - w1[i - 1][0], w1[i][1] - w1[i - 1][1]);
    assert.ok(seg > 1.5 && seg < 3.2, `unexpected step length ${seg}`);
  }

  // Far-away streamlines (e.g. over the diya) are completely unaffected by a glass wake
  const farBase = streamline(FLAME.x, FLAME.y - 4, 2.5, 9.1);
  const farWithWake = streamline(FLAME.x, FLAME.y - 4, 2.5, 9.1, 90, 2.2, 0.55, wake);
  assert.deepEqual(farWithWake, farBase);
});

test('flameState is deterministic, responds smoothly to lean, and stays calm and bounded', () => {
  const a = flameState(4.2, 6, 1);
  const b = flameState(4.2, 6, 1);
  assert.deepEqual(a, b);

  // Out state
  const out = flameState(4.2, 6, false);
  assert.equal(out.lit, 0);
  assert.equal(out.h, 0);
  assert.equal(out.haloAlpha, 0);

  // Smooth monotonic response to lean
  const left = flameState(STILL_TIME, -10, 1);
  const mid = flameState(STILL_TIME, 0, 1);
  const right = flameState(STILL_TIME, 10, 1);
  assert.ok(left.tipX < mid.tipX && mid.tipX < right.tipX);
  assert.ok(mid.h >= left.h && mid.h >= right.h, 'leaning flame dips slightly as it bends');

  // Extreme lean saturates smoothly without blowing up
  const huge = flameState(STILL_TIME, 500, 1);
  assert.ok(Math.abs(huge.lean) <= 24);

  // Bounded & smooth over time (no sudden jumps or strobing)
  let prev = flameState(0, 2, 1);
  for (let k = 1; k <= 500; k++) {
    const t = k * 0.02;
    const cur = flameState(t, 2, 1);
    assert.ok(cur.flicker >= 0.85 && cur.flicker <= 1.15, `flicker out of bounds: ${cur.flicker}`);
    assert.ok(cur.h >= 40 && cur.h <= 66, `h out of bounds: ${cur.h}`);
    assert.ok(cur.haloAlpha >= 0.2 && cur.haloAlpha <= 0.35, `haloAlpha out of bounds: ${cur.haloAlpha}`);
    assert.ok(Math.abs(cur.h - prev.h) < 3.5, `sudden height jump at t=${t}: ${Math.abs(cur.h - prev.h)}`);
    assert.ok(Math.abs(cur.tipX - prev.tipX) < 3.0, `sudden tip jump at t=${t}: ${Math.abs(cur.tipX - prev.tipX)}`);
    assert.ok(Math.abs(cur.haloAlpha - prev.haloAlpha) < 0.02, `halo strobe at t=${t}`);
    prev = cur;
  }
});

test('all expected model exports remain backward-compatible', () => {
  assert.equal(typeof W, 'number');
  assert.equal(typeof H, 'number');
  assert.ok(DIYA.cx > 0 && SPOUT.length === 2 && FLAME.x > 0);
  assert.equal(typeof leafShape, 'function');
  assert.equal(typeof place, 'function');
});
