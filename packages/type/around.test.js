// Words round moving obstacles (layout.around.js), in Node through the fake oracle.
// The claim that matters: lines laid into the envelope of a window never meet the obstacle
// at any moment of it. It is proved by a randomized property over seeds and motions, sampled
// on a clock denser than (and not aligned with) the one the envelope used, and every red case
// below (envelope off, one frame, steps too coarse) must be caught colliding, or the
// property could not have failed.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLayout, rect, ellipse, polygon, shapeOf, crossing } from './layout.core.js';
import { createFakeOracle } from './oracle.fake.js';
import { obstacleOfShape, envelopeOf, slotsOf, layAround, linesTouching, dwellPlan, planAt, planPeriod, wordCount } from './layout.around.js';

const oracle = createFakeOracle();
const block = (text, px = 20, lead = 1.5) => ({ prepared: oracle.prepare(text, `400 ${px}px X`), lineHeight: px * lead });
const words = s => s.split(/\s+/).filter(Boolean);
const EN = 'The sea breeze keeps every door open, so come early, sit down with a cold drink, and let the morning begin slowly while the palms nod over the water and nobody hurries anywhere at all today.';
const KOK = 'पयलें सत्र दसा वरांनी दर्याकाठच्या सभागृहांत. वेळार येयात; दर्याचो वारो दारां उगडीं दवरता. सुशेगाद: घाय नाशिल्ल्या कामाची गोंयकार कला.';
const rng = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ── slots, flow, reading order ──

test('slotsOf: an obstacle splits a band in two, small slots are dropped', () => {
  const box = rect(0, 0, 1000, 600), trunk = () => [{ l: 480, r: 520 }];
  assert.deepEqual(slotsOf(box, [trunk], 0, 30, { minSlot: 100 }), [{ x: 0, w: 480 }, { x: 520, w: 480 }]);
  assert.deepEqual(slotsOf(box, [() => [{ l: 60, r: 520 }]], 0, 30, { minSlot: 100 }), [{ x: 520, w: 480 }], 'the 60-wide stub is not a slot');
  assert.deepEqual(slotsOf(box, [() => null], 0, 30), [{ x: 0, w: 1000 }]);
  assert.deepEqual(slotsOf(box, [() => ({ l: -5, r: 2000 })], 0, 30), []);
  assert.deepEqual(slotsOf(box, [], 700, 730), [], 'outside the container');
  assert.deepEqual(slotsOf(box, [() => [{ l: 700, r: 800 }, { l: 100, r: 300 }, { l: 250, r: 400 }]], 0, 30), [{ x: 0, w: 100 }, { x: 400, w: 300 }, { x: 800, w: 200 }], 'unsorted and overlapping intervals merge');
});

test('obstacleOfShape: a library ellipse blocks where it stands; the tight pad for a convex shape covers every point of it', () => {
  const cx = 500, cy = 200, rx = 100, ry = 50, slices = 16, shape = ellipse(cx, cy, rx, ry);
  const bare = obstacleOfShape(shape, { slices }), mid = bare(190, 210);
  assert.ok(mid[0].l < 420 && mid[0].r > 580, 'wide across the middle');
  assert.equal(bare(300, 330), null, 'nothing below it');
  // random bands and random points inside the true ellipse. The widest band tried is 100 tall, so the gap is 100 / 16 and the
  // stated bound for a convex shape (only the gap holding the widest row can under-cover) is rx * (gap / (2 ry)) ** 2 / 2
  const gap = 100 / slices, tight = rx * (gap / (2 * ry)) ** 2 / 2;
  assert.ok(tight > 0.19 && tight < 0.2, `the bound the docstring states is about 0.2 px (${tight.toFixed(3)})`);
  const padded = obstacleOfShape(shape, { slices, pad: tight }), coarse = obstacleOfShape(shape, { slices: 2 }); // control: too few lines, no pad
  const R = rng(3);
  let missedCoarse = 0, missedPadded = 0, n = 0;
  for (let k = 0; k < 4000; k++) {
    const px = cx + (R() * 2 - 1) * rx, py = cy + (R() * 2 - 1) * ry;
    if (((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 > 1) continue;
    const top = py - R() * 50, bottom = py + R() * 50 + 0.5, cover = ob => (ob(top, bottom) ?? []).some(iv => iv.l <= px && px <= iv.r);
    n++; missedCoarse += !cover(coarse); missedPadded += !cover(padded);
  }
  assert.ok(n > 2000);
  assert.ok(missedCoarse > 0, `control: two lines and no pad under-cover (${missedCoarse}/${n})`);
  assert.equal(missedPadded, 0);
  assert.deepEqual(obstacleOfShape(rect(100, 0, 50, 100))(10, 20), [{ l: 100, r: 150 }], 'a rect is exact');
  // a convex shape widest at a band edge needs the edge line (a funnel: 0 wide at y=0, 100 wide at y=100)
  const funnel = (top, bottom) => ({ x: 200 - top, w: 2 * top });
  assert.deepEqual(obstacleOfShape(funnel)(0, 100), [{ l: 100, r: 300 }], 'the bottom edge of the band is one of the lines');
});

test('obstacleOfShape: pad covers an edge that moves between the lines (a zigzag the slices alone miss)', () => {
  // a thin strip (6 wide) whose position zigzags 20 px over every 4 px of y (slope 5): not convex, so the slices miss it
  const tri = y => Math.abs(((y / 4) % 2 + 2) % 2 - 1), left = y => 100 + 20 * tri(y);
  const zig = (top, bottom) => (Math.abs(top - bottom) < 1e-9 ? { x: left(top), w: 6 } : null);
  const slices = 16, R = rng(11), gapMax = 100 / slices, need = gapMax * 5; // the docstring's bound: gap * steepest slope
  const bare = obstacleOfShape(zig, { slices }), padded = obstacleOfShape(zig, { slices, pad: need }), half = obstacleOfShape(zig, { slices, pad: need / 12 });
  let missedBare = 0, missedHalf = 0, missedPadded = 0;
  for (let k = 0; k < 3000; k++) {
    const top = R() * 200, bottom = top + 10 + R() * 90, py = top + R() * (bottom - top), px = left(py) + R() * 6;
    const cover = ob => (ob(top, bottom) ?? []).some(iv => iv.l <= px && px <= iv.r);
    missedBare += !cover(bare); missedHalf += !cover(half); missedPadded += !cover(padded);
  }
  assert.ok(missedBare > 0 && missedHalf > 0, `control: without enough pad the slices miss (${missedBare}, ${missedHalf} of 3000)`);
  assert.equal(missedPadded, 0, 'gap * slope is enough');
});

test('obstacleOfShape: a polygon is read from its outline, so every stretch of a notched shape blocks', () => {
  // the review's cup: two prongs and a floor. The library polygon answers one stretch per row, which dropped the right prong.
  const cup = [[0, 0], [10, 0], [10, 80], [90, 80], [90, 0], [100, 0], [100, 100], [0, 100]];
  const ob = obstacleOfShape(polygon(cup));
  assert.deepEqual(ob(20, 40), [{ l: 0, r: 10 }, { l: 90, r: 100 }], 'both prongs');
  assert.deepEqual(ob(70, 90), [{ l: 0, r: 100 }], 'across the floor it is one block');
  assert.deepEqual(obstacleOfShape(shapeOf({ kind: 'polygon', points: cup }))(20, 40), [{ l: 0, r: 10 }, { l: 90, r: 100 }], 'a descriptor too');
  assert.deepEqual(obstacleOfShape(polygon(cup), { pad: 2 })(20, 40), [{ l: -2, r: 12 }, { l: 88, r: 102 }], 'pad widens each stretch');
  assert.equal(obstacleOfShape(polygon(cup))(200, 220), null, 'below it');
  // the one-row-per-chord library answer, which the outline replaces: the right prong is lost
  assert.deepEqual(polygon(cup)(20, 40), { x: 0, w: 10 }, 'control: the library polygon answers one stretch');
  // a leaning sliver: its two rows are far apart, the stretch between them is the hull
  const sliver = [[0, 0], [5, 0], [60, 100], [55, 100]];
  const lean = obstacleOfShape(polygon(sliver))(0, 100);
  assert.ok(lean.length === 1 && Math.abs(lean[0].l) < 1e-9 && Math.abs(lean[0].r - 60) < 1e-9, 'rows joined along the lean, to the edge of the band: ' + JSON.stringify(lean));
  // every interior point of each is covered, in random bands; the shape-only answer under-covers
  const R = rng(5), strip = polygon => (t, b) => polygon(t, b); // drops .points: the old answer
  for (const [name, pts, W, H] of [['cup', cup, 100, 100], ['sliver', sliver, 60, 100]]) {
    const exact = obstacleOfShape(polygon(pts)), old = obstacleOfShape(strip(polygon(pts)));
    let missed = 0, missedOld = 0, n = 0;
    for (let k = 0; k < 4000; k++) {
      const px = R() * W, py = 0.01 + R() * (H - 0.02);
      if (!crossing(pts, py).some(([l, r]) => l <= px && px <= r)) continue;
      const top = py - R() * 40, bottom = py + R() * 40 + 0.5, cover = o => (o(top, bottom) ?? []).some(iv => iv.l <= px && px <= iv.r);
      n++; missed += !cover(exact); missedOld += !cover(old);
    }
    assert.ok(n > 100, name);
    assert.equal(missed, 0, `${name}: every interior point blocked`);
    assert.ok(missedOld > 0, `${name} control: the one-stretch answer missed ${missedOld}/${n}`);
  }
});

test('layAround: no obstacle gives exactly the plain flow (mutant control)', () => {
  const blocks = [block(EN)], box = rect(0, 0, 600, 400);
  const mine = layAround(oracle, blocks, { container: box, obstacles: [], top: 0, bottom: 400, mode: 'column' });
  const plain = createLayout(oracle).layIntoShape(blocks, box, { top: 0, bottom: 400 });
  assert.deepEqual(mine.lines.map(l => [l.text, l.x, l.y]), plain.lines.map(l => [l.text, l.x, l.y]));
  assert.ok(mine.fits && plain.fits);
});

test('layAround: words part round a post, both sides used, in reading order, none lost', () => {
  const blocks = [block(EN)], box = rect(0, 0, 640, 300), post = () => [{ l: 300, r: 340 }];
  for (const mode of ['column', 'row']) {
    const r = layAround(oracle, blocks, { container: box, obstacles: [post], top: 0, bottom: 300, minSlot: 120, mode, balance: true });
    assert.ok(r.fits, mode);
    assert.deepEqual(words(r.lines.map(l => l.text).join(' ')), words(EN), `${mode}: every word, once, in order`);
    for (const l of r.lines) assert.ok(l.x + l.w <= 300 + 1e-6 || l.x >= 340 - 1e-6, `${mode}: line clear of the post`);
    assert.ok(r.lines.some(l => l.x >= 340) && r.lines.some(l => l.x + l.w <= 300), `${mode}: both sides used`);
    if (mode === 'column') {
      const left = r.lines.filter(l => l.x < 300), right = r.lines.filter(l => l.x >= 340);
      assert.ok(Math.max(...left.map(l => l.slot)) < Math.min(...right.map(l => l.slot)), 'left column is read before the right');
      assert.ok(Math.abs(left.length - right.length) <= 1, `balanced columns: ${left.length} / ${right.length}`);
    }
  }
});

test('layAround: a canopy over a post: the left column continues, the right starts a new chain', () => {
  const blocks = [block(EN + ' ' + EN, 18)], box = rect(0, 0, 700, 400);
  const canopy = (t, b) => (b > 100 && t < 160 ? [{ l: 220, r: 480 }] : []), post = (t, b) => (b > 100 ? [{ l: 340, r: 360 }] : []);
  const r = layAround(oracle, blocks, { container: box, obstacles: [canopy, post], top: 0, bottom: 400, minSlot: 100, mode: 'column', balance: true });
  assert.ok(r.fits);
  const top = r.lines.filter(l => l.y + l.h <= 100);
  assert.ok(top.every(l => l.chain === top[0].chain), 'the lines over the canopy are one chain');
  assert.ok(new Set(r.lines.map(l => l.chain)).size >= 2);
  assert.deepEqual(words(r.lines.map(l => l.text).join(' ')), words(EN + ' ' + EN));
});

test('layAround: a word that cannot fit a slot is skipped, never cut; Devanagari stays whole; out of room is not fitting', () => {
  const r = layAround(oracle, [block(KOK, 24)], { container: rect(0, 0, 640, 500), obstacles: [() => [{ l: 300, r: 340 }]], top: 0, bottom: 500, minSlot: 60 });
  assert.ok(r.fits);
  assert.deepEqual(words(r.lines.map(l => l.text).join(' ')), words(KOK), 'no word was cut or lost');
  // the first slot (40 wide, 4 letters at 20 px) is too narrow for the word; a later one (440 wide) holds it whole
  const LONG = 'supercalifragilistic word', whole = new Set(words(LONG));
  const narrow = layAround(oracle, [block(LONG, 20)], { container: rect(0, 0, 500, 100), obstacles: [() => [{ l: 40, r: 60 }]], top: 0, bottom: 100, minSlot: 30 });
  assert.ok(narrow.fits);
  const got = narrow.lines.flatMap(l => words(l.text));
  assert.ok(got.every(w => whole.has(w)), 'every word on every line is a whole word of the input: ' + JSON.stringify(narrow.lines.map(l => l.text)));
  assert.deepEqual(got, words(LONG));
  assert.ok(narrow.lines.every(l => l.x >= 60), 'the word skipped the 40-wide stub and went into the wide slot');
  const wholeKok = new Set(words(KOK));
  for (const l of r.lines) assert.ok(words(l.text).every(w => wholeKok.has(w)), 'Devanagari: whole words only');
  assert.equal(layAround(oracle, [block(EN, 40)], { container: rect(0, 0, 300, 120), obstacles: [], top: 0, bottom: 120 }).fits, false);
});

// ── the time problem ──

// A random scene: a few obstacles, each a span that sways sideways and bobs a little up and down,
// plus one that stands still. All in a 1200 x 700 container. `speed` is the most any edge moves, per second.
function scene(seed) {
  const R = rng(seed), n = 1 + Math.floor(R() * 3);
  const things = Array.from({ length: n }, () => ({
    c: 200 + R() * 800, hw: 20 + R() * 70, y0: 40 + R() * 300, h: 150 + R() * 300,
    A: 15 + R() * 70, w: 0.4 + R() * 1.6, ph: R() * 6.28, Ay: R() * 20, wy: 0.3 + R() * 1.2,
  }));
  things.push({ c: 100 + R() * 1000, hw: 10 + R() * 15, y0: 0, h: 700, A: 0, w: 0, ph: 0, Ay: 0, wy: 0 });
  const speed = Math.max(...things.map(k => k.A * k.w + k.Ay * k.wy));
  const obstacleAt = t => (top, bottom) => things.flatMap(k => {
    const dy = k.Ay * Math.sin(k.wy * t), y0 = k.y0 + dy, y1 = y0 + k.h, cx = k.c + k.A * Math.sin(k.w * t + k.ph);
    return bottom > y0 && top < y1 ? [{ l: cx - k.hw, r: cx + k.hw }] : [];
  });
  return { obstacleAt, speed };
}
const BOX = rect(0, 0, 1200, 700);
const lay = (ob, px = 26) => layAround(oracle, [block(EN + ' ' + EN + ' ' + EN, px, 1.4)], { container: BOX, obstacles: [ob], top: 20, bottom: 680, minSlot: px * 5, mode: 'column', maxSlot: 700 });

test('property: lines laid into the envelope never meet the obstacle at any moment of the window (24 seeds)', () => {
  const T0 = 3, T1 = 17, STEP = 0.25;
  let laid = 0, lines = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const { obstacleAt, speed } = scene(seed);
    // the padding the sampling needs: no moment is more than STEP / 2 from a sample, so the obstacle is at most
    // speed * STEP / 2 beyond them; the vertical bob moves the band edge by the same bound, so one pad covers x and y
    const env = envelopeOf(obstacleAt, T0, T1, { step: STEP, maxSpeed: speed }); // pad = speed * STEP / 2, no slack
    const r = lay(env);
    if (!r.lines.length) continue;
    laid++; lines += r.lines.length;
    // proof on a clock denser than the envelope's and offset from it
    const hit = linesTouching(r.lines, obstacleAt, T0 + 0.031, T1 - 0.017, { step: 0.07 });
    assert.equal(hit.length, 0, `seed ${seed}: ${hit.length} line(s) met an obstacle, first at t=${hit[0]?.t.toFixed(2)}`);
  }
  assert.ok(laid >= 20 && lines > 300, `the property saw real layouts: ${laid} seeds, ${lines} lines`);
});

test('red cases: the same property fails with the envelope off, on one frame, or with steps too coarse', () => {
  const T0 = 3, T1 = 17;
  const tally = { off: 0, oneFrame: 0, coarse: 0, noPad: 0, ok: 0 };
  for (let seed = 1; seed <= 24; seed++) {
    const { obstacleAt, speed } = scene(seed);
    const sampled = env => { const r = lay(env); return linesTouching(r.lines, obstacleAt, T0 + 0.031, T1 - 0.017, { step: 0.07 }).length; };
    tally.off += sampled(obstacleAt(T0)) > 0;
    tally.oneFrame += sampled(envelopeOf(obstacleAt, T0, T1, { samples: 1 })) > 0;
    tally.coarse += sampled(envelopeOf(obstacleAt, T0, T1, { step: 7 })) > 0;
    tally.ok += sampled(envelopeOf(obstacleAt, T0, T1, { step: 0.25, maxSpeed: speed })) > 0;
    tally.noPad += sampled(envelopeOf(obstacleAt, T0, T1, { step: 0.25 })) > 0;
  }
  assert.ok(tally.off >= 18, `envelope off collided in ${tally.off}/24 seeds`);
  assert.ok(tally.oneFrame >= 18, `one frame collided in ${tally.oneFrame}/24 seeds`);
  assert.ok(tally.coarse >= 8, `steps of 7 s collided in ${tally.coarse}/24 seeds`);
  assert.ok(tally.noPad >= 6, `samples at 0.25 s with no pad at all collided in ${tally.noPad}/24 seeds`);
  assert.equal(tally.ok, 0, 'the real envelope never did');
});

test('envelopeOf: monotone (a longer window never gives more room), and a still obstacle gives its own room', () => {
  const { obstacleAt } = scene(5);
  const room = ob => { let w = 0; for (let y = 20; y < 680; y += 30) w += slotsOf(BOX, [ob], y, y + 30).reduce((s, q) => s + q.w, 0); return w; };
  const long = envelopeOf(obstacleAt, 0, 20, { step: 0.25 }), short = envelopeOf(obstacleAt, 0, 5, { step: 0.25 });
  assert.ok(room(long) <= room(short) + 1e-6 && room(short) <= room(obstacleAt(0)) + 1e-6);
  assert.ok(room(long) < room(obstacleAt(0)) - 1, 'and the sway really did cost room');
  const still = () => [{ l: 400, r: 450 }];
  assert.deepEqual(envelopeOf(() => still, 0, 10)(0, 30), [{ l: 400, r: 450 }]);
  assert.equal(envelopeOf(obstacleAt, 0, 4, { step: 0.5 }).samples, 9);
  assert.deepEqual(envelopeOf(() => still, 0, 10, { pad: 5 })(0, 30), [{ l: 395, r: 455 }]);
});

test('linesTouching can fail: a line through a still obstacle is found, one beside it is not', () => {
  const ob = () => () => [{ l: 100, r: 200 }];
  const through = { x: 150, y: 0, w: 100, h: 20 }, beside = { x: 200, y: 0, w: 100, h: 20 }, below = { x: 100, y: 500, w: 100, h: 20 };
  const moving = t => (top, bottom) => [{ l: 100 + 50 * t, r: 150 + 50 * t }];
  assert.equal(linesTouching([through, beside], ob, 0, 1).length, 1);
  assert.equal(linesTouching([below], t => (top, bottom) => (bottom > 400 ? [] : [{ l: 0, r: 999 }]), 0, 1).length, 0);
  assert.equal(linesTouching([{ x: 400, y: 0, w: 50, h: 20 }], moving, 0, 10).length, 1, 'met only late in the window, at t > 5');
});

test('characterization (not a regression test; goes red the day the gap is closed): words in transit are not planned round obstacles, but the instrument sees the crossing', () => {
  // A caption sliding in along a straight path crosses a stationary trunk: layAround places lines at rest only,
  // and says nothing about the route there. The lab's third weak point stays open; this measures it.
  const trunk = () => [{ l: 580, r: 620 }];
  const rest = layAround(oracle, [block(EN, 24)], { container: rect(0, 0, 1200, 300), obstacles: [trunk], top: 0, bottom: 300, minSlot: 100, balance: true });
  const line = rest.lines.find(l => l.x >= 620);
  assert.ok(line, 'a line right of the trunk');
  const slid = t => ({ ...line, x: line.x - 900 * (1 - t) }); // arrives from the left
  const path = [0, 0.25, 0.5, 0.75, 1].map(slid);
  const crossed = path.filter(l => linesTouching([l], () => trunk, 0, 1).length);
  assert.ok(crossed.length > 0 && linesTouching([path[4]], () => trunk, 0, 1).length === 0, 'it ends clear but crosses on the way');
});

test('envelopeOf: maxSpeed derives the pad (speed * step / 2); an explicit pad only adds; the last sample is at t1', () => {
  const still = () => [{ l: 400, r: 450 }];
  assert.deepEqual(envelopeOf(() => still, 0, 10, { step: 1, maxSpeed: 10 })(0, 30), [{ l: 395, r: 455 }], 'half a step of 1 s at 10 per second');
  assert.deepEqual(envelopeOf(() => still, 0, 10, { step: 1, maxSpeed: 10, pad: 8 })(0, 30), [{ l: 392, r: 458 }], 'the larger of the two');
  assert.deepEqual(envelopeOf(() => still, 0, 10, { step: 1, maxSpeed: 10, pad: 2 })(0, 30), [{ l: 395, r: 455 }]);
  assert.deepEqual(envelopeOf(() => still, 0, 10, { samples: 5, maxSpeed: 4 })(0, 30), [{ l: 395, r: 455 }], 'samples 2.5 s apart: 4 * 2.5 / 2 = 5');
  assert.deepEqual(envelopeOf(() => still, 0, 10, { samples: 1, maxSpeed: 1 })(0, 30), [{ l: 390, r: 460 }], 'one sample: the whole window can lie between it and the end');
  // padY: the band grows too, so an obstacle just outside it still counts
  const lamp = () => (top, bottom) => (bottom > 100 && top < 120 ? [{ l: 5, r: 9 }] : []);
  assert.deepEqual(envelopeOf(lamp, 0, 1, { padY: 10 })(80, 95), [{ l: 5, r: 9 }], 'grown by 10 it meets the lamp');
  assert.deepEqual(envelopeOf(lamp, 0, 1)(80, 95), [], 'and not unpadded');
  assert.deepEqual(envelopeOf(lamp, 0, 1, { step: 0.5, maxSpeed: 40 })(80, 95), [{ l: -5, r: 19 }], 'maxSpeed grows the band as well: 40 * 0.25 = 10');
  // the fencepost: an obstacle that exists only at t0, or only at t1, with no pad at all, is in the envelope
  const onlyEnd = t => (t >= 10 ? () => [{ l: 1, r: 2 }] : () => []), onlyStart = t => (t <= 0 ? () => [{ l: 3, r: 4 }] : () => []);
  assert.deepEqual(envelopeOf(onlyEnd, 0, 10, { step: 2.5 })(0, 30), [{ l: 1, r: 2 }], 'the last sample is at t1');
  assert.deepEqual(envelopeOf(onlyStart, 0, 10, { step: 2.5 })(0, 30), [{ l: 3, r: 4 }], 'the first sample is at t0');
});

test('inputs at the edge: no blocks, samples 0, step 0, a zero-length window', () => {
  const box = rect(0, 0, 600, 300);
  const none = layAround(oracle, [], { container: box, obstacles: [], top: 10, bottom: 300 });
  assert.deepEqual([none.lines, none.fits, none.bottom], [[], true, 10], 'nothing to lay is laid, and fits');
  const still = () => [{ l: 400, r: 450 }];
  assert.equal(envelopeOf(() => still, 0, 10, { samples: 0 }).samples, 1, 'samples is at least 1');
  assert.deepEqual(envelopeOf(() => still, 0, 10, { samples: 0 })(0, 30), [{ l: 400, r: 450 }], 'and the one sample is real');
  assert.throws(() => envelopeOf(() => still, 0, 10, { step: 0 }), /step must be above zero/);
  assert.throws(() => envelopeOf(() => still, 0, 10, { step: -1 }), TypeError);
  assert.throws(() => envelopeOf(() => still, 0, 10, { step: NaN }), TypeError);
  assert.deepEqual(envelopeOf(() => still, 5, 5)(0, 30), [{ l: 400, r: 450 }], 'a zero-length window is one moment');
});

// ── the options that had no test that could fail ──

test('slotsOf: obstacles outside the container do not make a slot wider than the container', () => {
  const box = rect(0, 0, 1000, 600);
  assert.deepEqual(slotsOf(box, [() => ({ l: 1100, r: 1200 })], 0, 30), [{ x: 0, w: 1000 }], 'wholly right of the box');
  assert.deepEqual(slotsOf(box, [() => ({ l: -300, r: -100 })], 0, 30), [{ x: 0, w: 1000 }], 'wholly left of the box');
  assert.deepEqual(slotsOf(box, [() => ({ l: 1000, r: 1200 })], 0, 30), [{ x: 0, w: 1000 }], 'touching the right wall from outside');
  assert.deepEqual(slotsOf(box, [() => ({ l: 900, r: 1200 })], 0, 30), [{ x: 0, w: 900 }], 'overhanging the right wall');
});

test('layAround: scale (CSS px per logical unit) lays the same lines at half the size', () => {
  const blocks = [block(EN, 20)];
  const one = layAround(oracle, blocks, { container: rect(0, 0, 600, 600), obstacles: [], top: 0, bottom: 600 });
  const two = layAround(oracle, blocks, { container: rect(0, 0, 300, 300), obstacles: [], top: 0, bottom: 300, scale: 2 });
  assert.deepEqual(two.lines.map(l => l.text), one.lines.map(l => l.text), 'same breaks: widths are compared in CSS px');
  assert.equal(two.lines[0].h, one.lines[0].h / 2, 'lines are one band high in logical units');
  assert.ok(Math.abs(two.lines[0].w - one.lines[0].w / 2) < 1e-9 && two.fits && one.fits);
  assert.equal(two.lines.at(-1).y, one.lines.at(-1).y / 2);
});

test('layAround: maxSlot trims a wide slot to a measure, against the wall it touches, centred when it touches both or neither', () => {
  const lay = obstacles => layAround(oracle, [block(EN, 20)], { container: rect(0, 0, 1000, 120), obstacles, top: 0, bottom: 120, maxSlot: 300 }).slots;
  const open = lay([]);
  assert.deepEqual([open[0].x, open[0].w], [350, 300], 'both walls: centred');
  const post = lay([() => ({ l: 600, r: 640 })]);
  assert.deepEqual([post[0].x, post[0].w], [0, 300], 'left slot: against the left wall');
  const right = post.find(s => s.x > 639);
  assert.deepEqual([right.x, right.w], [700, 300], 'right slot: against the right wall');
  const mid = lay([() => [{ l: 200, r: 240 }, { l: 760, r: 800 }]]).find(s => s.x > 240 && s.x < 800);
  assert.deepEqual([mid.x, mid.w], [350, 300], 'between two obstacles: centred in its 520');
  const untrimmed = layAround(oracle, [block(EN, 20)], { container: rect(0, 0, 1000, 120), obstacles: [], top: 0, bottom: 120 }).slots;
  assert.equal(untrimmed[0].w, 1000);
});

test('layAround: minChain leaves a pocket shorter than it empty (column mode)', () => {
  // band 0 has a pocket 100..200 wide; below it that column is walled off, so the pocket is a chain of one line
  const walls = (t, b) => (t < 30 ? [{ l: 0, r: 100 }, { l: 200, r: 600 }] : [{ l: 0, r: 300 }]);
  const lay = minChain => layAround(oracle, [block(EN, 20)], { container: rect(0, 0, 600, 300), obstacles: [walls], top: 0, bottom: 300, minChain });
  const pocket = r => r.lines.filter(l => l.x < 300);
  assert.equal(pocket(lay(2)).length, 0, 'the one-line pocket stays empty');
  assert.equal(pocket(lay(1)).length, 1, 'control: with minChain 1 the words start in it');
  assert.ok(lay(2).fits);
});

test('layAround: minLast refuses a paragraph that ends alone in a far column', () => {
  const post = () => [{ l: 240, r: 260 }], box = rect(0, 0, 500, 150); // five 30 px bands each side
  const lay = (text, minLast) => layAround(oracle, [block(text, 20)], { container: box, obstacles: [post], top: 0, bottom: 150, minLast });
  let text = null; // find a text whose last line lands alone in the right column
  for (let n = 10; n <= words(EN).length && !text; n++) {
    const t = words(EN).slice(0, n).join(' '), r = lay(t, 0);
    if (r.fits && r.lines.filter(l => l.x >= 260).length === 1) text = t;
  }
  assert.ok(text, 'a paragraph with exactly one line in the second column exists');
  assert.equal(lay(text, 0).fits, true);
  assert.equal(lay(text, 1).fits, true, 'one line is enough for minLast 1');
  assert.equal(lay(text, 2).fits, false, 'minLast 2: an orphan is not a fit');
});

test('layAround: align center centres a short line in its slot, left leaves it at the slot start', () => {
  const lay = align => layAround(oracle, [{ ...block('Hello sea', 20), align }], { container: rect(0, 0, 600, 100), obstacles: [], top: 0, bottom: 100 }).lines[0];
  const c = lay('center'), l = lay('left');
  assert.equal(l.x, 0);
  assert.ok(c.w < 600 && Math.abs(c.x - (600 - c.w) / 2) < 1e-9 && c.x > 100, `centred: x ${c.x} for width ${c.w}`);
});

// ── reading time ──

test('dwellPlan: hold grows with the words, never under the minimum, and the plan loops', () => {
  const caps = [{ id: 'a', words: 2 }, { id: 'b', words: 20 }, { id: 'c', words: 4 }];
  const plan = dwellPlan(caps);
  assert.equal(plan[0].hold, 6, 'min');
  assert.equal(plan[1].hold, 23, 'base 3 + 20 words');
  for (let i = 1; i < plan.length; i++) assert.ok(plan[i].enterAt > plan[i - 1].leaveEnd, 'one leaves before the next arrives');
  const p = (id, ph, t) => { const r = planAt(plan, t); return r.index === caps.findIndex(c => c.id === id) && r.phase === ph; };
  assert.ok(p('a', 'enter', 0.4) && p('a', 'hold', 3) && p('b', 'hold', plan[1].t0 + 1) && p('b', 'leave', plan[1].t1 + 0.4));
  const L = planPeriod(plan), x = planAt(plan, 7.7), y = planAt(plan, 7.7 + 2 * L);
  assert.equal(x.index, y.index); assert.equal(x.phase, y.phase); assert.equal(y.cycle, x.cycle + 2);
  assert.ok(Math.abs(y.entry.t0 - x.entry.t0 - 2 * L) < 1e-9);
  assert.equal(wordCount(' the  sea\nbreeze '), 3);
  assert.equal(wordCount(KOK.split(' ').slice(0, 4).join(' ')), 4);
});

test('planPeriod: the loop seam is the plan\'s own gap, not a fixed half second', () => {
  const caps = [{ id: 'a', words: 2 }, { id: 'b', words: 5 }];
  for (const gap of [0, 0.5, 2]) {
    const plan = dwellPlan(caps, { gap }), L = planPeriod(plan);
    assert.equal(plan[1].enterAt - plan[0].leaveEnd, gap, `gap ${gap} between captions`);
    assert.ok(Math.abs(L - (plan[1].leaveEnd + gap - plan[0].enterAt)) < 1e-9, `gap ${gap} at the wrap`);
    const next = planAt(plan, plan[0].enterAt + L + 0.1);
    assert.deepEqual([next.index, next.phase, next.cycle], [0, 'enter', 1], `gap ${gap}: the second cycle opens on the first caption`);
    assert.ok(Math.abs(next.entry.enterAt - (plan[0].enterAt + L)) < 1e-9);
  }
  const hand = [{ id: 'x', enterAt: 0, t0: 1, t1: 5, leaveEnd: 6 }]; // a plan made by hand, with no gap, keeps the old half second
  assert.equal(planPeriod(hand), 6.5);
});

