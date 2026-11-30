import { test } from 'node:test';
import assert from 'node:assert/strict';
import { model, layout, shoreWind, isBaked, CALM, LEAVE, LOOKS, W, H, HORIZON, SAND_Y, palmBox, STILL_TIME } from './model.js';
import { posePalm, palmWind } from '../../palm/palm.js';
import { meta } from './meta.js';

test('layout: the same seed stands the same palms; another seed stands others', () => {
  assert.deepEqual(layout(3).palms.map(p => [p.x, p.h, p.base]), layout(3).palms.map(p => [p.x, p.h, p.base]));
  assert.notDeepEqual(layout(3).palms.map(p => p.h), layout(4).palms.map(p => p.h));
  assert.equal(layout(5), layout(5), 'memoised');
});

test('layout: four or five palms, each inside the frame, on the sand, ordered far to near', () => {
  for (const seed of [1, 2, 3, 7, 42, 'dusk']) {
    const L = layout(seed);
    assert.ok(L.palms.length === 4 || L.palms.length === 5);
    for (const p of L.palms) {
      assert.ok(p.x > 40 && p.x < W - 40, `palm at ${p.x}`);
      assert.ok(p.base > SAND_Y && p.base < H, `foot at ${p.base} is on the sand`);
      assert.ok(p.base - p.h > 0, 'the spear stays inside the frame');
    }
    const bases = L.order.map(k => L.palms[k].base);
    assert.deepEqual(bases, [...bases].sort((a, b) => a - b));
    assert.ok(L.horizon === HORIZON && L.sandY === SAND_Y);
  }
});

test('model: quiet has no wind at all; warm and playful have one wind for every palm', () => {
  const q = model({ time: 5, seed: 1, register: 'quiet' });
  assert.equal(q.winds, null);
  assert.equal(q.settled, true);
  for (const reg of ['warm', 'playful']) {
    const m = model({ time: 5, seed: 1, register: reg });
    assert.equal(m.winds.length, m.L.palms.length);
    assert.equal(m.settled, false);
    for (const w of m.winds) assert.ok(Number.isFinite(w.speed) && w.gmax >= 0);
  }
});

test('model: wind 0 is a still shore in any register; an unknown register falls back to warm', () => {
  assert.equal(model({ time: 5, seed: 1, register: 'playful', params: { wind: 0 } }).winds, null);
  assert.deepEqual(model({ register: 'loud' }).look, LOOKS.warm);
});

test('model: deterministic for a seed, register and time', () => {
  const a = model({ time: 12.5, seed: 3, register: 'playful' }), b = model({ time: 12.5, seed: 3, register: 'playful' });
  assert.deepEqual(a.winds, b.winds);
});

test('the one wind is the engine\'s: the sea spectrum, the cap on, shared by every palm', () => {
  const f = shoreWind(1, 1);
  assert.equal(f.beta, 5 / 3);
  assert.ok(f.cap && f.cap.max > f.cap.knee);
  assert.equal(shoreWind(1, 1), f, 'memoised per seed and strength');
  assert.ok(shoreWind(1, 2).cap.max > f.cap.max, 'a stiffer breeze lifts the cap with it');
});

test('a gust reaches the palms in order along the wind', () => {
  // the wind blows left to right (dirDeg 0), so a gust meets the palm on the left first
  const L = layout(2), f = shoreWind(2, 1.5), ps = f.puffs(0, 240);
  assert.ok(ps.length >= 4, 'there are gusts to watch');
  const p = ps.find(q => q.strength > 0.5) ?? ps[0];
  const first = L.palms[0], last = L.palms[L.palms.length - 1];
  const dx = last.x - first.x;
  assert.ok(Math.abs((f.arrival(p, last.x) - f.arrival(p, first.x)) - dx / p.speed) < 0.2);
});

test('a palm\'s bitmap holds the whole palm, in the stillest air and in a gale (and a smaller box does not)', () => {
  // every point the pose draws, in palm heights from the foot: leaflet tips and bases, rachis points, trunk, nuts
  const extent = (pose) => {
    const e = { l: 0, r: 0, up: 0, down: 0 };
    const add = (x, y) => { e.l = Math.min(e.l, x); e.r = Math.max(e.r, x); e.up = Math.min(e.up, y); e.down = Math.max(e.down, y); };
    for (const f of pose.fronds) {
      for (const p of f.rachis) add(p[0], p[1]);
      for (let i = 0; i < f.leaflets.length; i += 7) { add(f.leaflets[i], f.leaflets[i + 1]); add(f.leaflets[i + 2], f.leaflets[i + 3]); add(f.leaflets[i + 4], f.leaflets[i + 5]); }
    }
    for (const p of pose.trunk) add(p[0], p[1]);
    for (const b of pose.bunches) for (const n of b.nuts) add(n.x, n.y);
    return e;
  };
  const worst = { l: 0, r: 0, up: 0, down: 0 };
  for (const seed of [1, 2, 3, 4]) {
    const L = layout(seed), f = shoreWind(seed, 2);
    for (const s of L.palms) {
      const poses = [posePalm(s.palm, null, 0)];
      for (let t = 10; t < 130; t += 3.1) poses.push(posePalm(s.palm, palmWind(f, s.palm, t), t));
      for (const pose of poses) {
        const e = extent(pose);
        worst.l = Math.min(worst.l, e.l); worst.r = Math.max(worst.r, e.r); worst.up = Math.min(worst.up, e.up); worst.down = Math.max(worst.down, e.down);
      }
    }
  }
  const { R, T, B } = palmBox(1);
  assert.ok(-worst.l < R && worst.r < R, `sideways reach ${worst.l.toFixed(2)}..${worst.r.toFixed(2)} of ${R}`);
  assert.ok(-worst.up < T, `height ${(-worst.up).toFixed(2)} of ${T}`);
  assert.ok(worst.down < B, `below the foot ${worst.down.toFixed(2)} of ${B}`);
  // the control: this check must be able to fail. A box two thirds as wide would clip the same palms.
  assert.ok(Math.max(-worst.l, worst.r) > R * 0.66, 'the widest palm reaches past two thirds of the box, so a smaller box would fail');
});

test('meta: the still is time zero, and the frame is the frame the model places palms in', () => {
  assert.equal(meta.stillTime, STILL_TIME);
  assert.equal(meta.W, W);
  assert.equal(meta.H, H);
  assert.equal(model({ time: STILL_TIME, seed: 1, register: 'quiet' }).time, 0);
});

// A palm baked to a picture and then live again, over and over, re-rolls its ink and shifts its flutter at every
// swap. Seed 1, warm, palm 4 sat on the old single line (gmax < 0.05) and crossed it 12 times in 1.6 s.
test('bake and live: a palm whose gust hovers at the line does not chatter, and the answer is the same on a seek', () => {
  const flips = (series) => series.reduce((n, v, i) => n + (i && v !== series[i - 1] ? 1 : 0), 0);
  const ts = Array.from({ length: 17 }, (_, i) => 104.6 + i * 0.1);
  const ms = ts.map(t => model({ time: t, seed: 1, register: 'warm' }));
  const old = flips(ms.map(m => m.winds[4].gmax < CALM)), now = flips(ms.map(m => m.baked[4]));
  assert.ok(old >= 8, `the single-line rule should chatter here (the control has to be able to fail), got ${old}`);
  assert.ok(now <= 2, `the baked state flipped ${now} times in 1.6 s`);
  // pure: asking for the same moment after wandering elsewhere gives the same answer
  const f = shoreWind(1, 1), p = layout(1).palms[4].palm;
  const here = ts.map(t => isBaked(f, p, t));
  isBaked(f, p, 900); isBaked(f, p, 3);
  assert.deepEqual(ts.map(t => isBaked(f, p, t)), here);
  // a baked palm is calm: the gust now is under the leave line, and the ten seconds' strongest is nowhere near a real gust
  // (the decision sits on a quarter-second grid, so the palm's own gmax can differ from it by a hair)
  for (const seed of [1, 2, 3]) for (let t = 20; t < 400; t += 1.7) {
    const m = model({ time: t, seed, register: 'warm' });
    m.baked.forEach((b, k) => { if (b) assert.ok(m.winds[k].gust <= LEAVE && m.winds[k].gmax <= LEAVE * 1.5, `seed ${seed} t ${t} palm ${k}: gmax ${m.winds[k].gmax}`); });
  }
  assert.equal(model({ time: 9, seed: 1, register: 'quiet' }).baked, null);
});
