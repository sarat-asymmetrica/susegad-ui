// The carrier kit: contract, text in UV, the legibility gauges, and a red control for every gauge.
// Graduated from the lab's carrier-kit (20 tests). The two wind tests went with the wind (slice 1a). The seven that read
// bunting's own meshes and rigs (kept in the lab, where bunting lives) are rewritten here on a synthetic cloth carrier and on
// analytic maps whose gauge readings are known in closed form; the lab proved the kit's figures identical to bunting's own
// over 74 numbers, and that result stands there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFakeOracle } from '../../type/oracle.fake.js';
import { defineCarrier, checkCarrier, jacobianAt, svd2, outlineFromAt } from '../src/carrier.js';
import { layText, readingRect, clustersOf, layInRect, glyphBoxes } from '../src/carrier-text.js';
import { glyphMetrics, edgeOnDeg, outsideOf, glyphAffines, wobbleOf, bendOf, Tally, verdict, LIMITS } from '../src/legibility.js';
import { flatCarrier, pullInOutline, shiftGlyphs, squash, squashX, rotate, shearX, leanZ, waveY, bowY } from '../src/carrier-controls.js';
import * as engine from '../index.js';

// The measuring kit a scene injects: { oracle, fontOf, width }. Here the fake oracle (every grapheme half the font size).
const kit = { oracle: createFakeOracle(), fontOf: px => `400 ${px}px serif`, width: (text, px) => clustersOf(text).length * px * 0.5 };

// A cloth-like banner, synthetic: a travelling ripple along it in z (toward the viewer), seen under the oblique camera
// (screen y = y + sp z), flattened by a lull the way bunting's damping 1 / (1 + K lull) does.
const LULL_K = 7;
const cloth = ({ amp = 60, lull = 0, t = 0, x = 100, y = 100, w = 800, h = 160, waves = 1.5, speed = 4 } = {}) => {
  const m = 1 / (1 + LULL_K * lull), A = amp * m;
  const z = a => A * Math.sin(2 * Math.PI * waves * a - speed * t);
  const world = (a, b, out = [0, 0, 0]) => { out[0] = x + a * w; out[1] = y + b * h; out[2] = z(a); return out; };
  return defineCarrier({
    name: 'cloth', dims: { w, h }, t, world,
    at: (a, b, out) => { out[0] = x + a * w; out[1] = y + b * h + 0.2 * z(a); return out; },
    tautness: () => 1 - m,
  });
};

// ── the contract ──

test('contract: defineCarrier fills defaults; a bad spec is refused', () => {
  const c = flatCarrier({});
  assert.equal(c.print, 1); assert.equal(c.tautness(0.3, 0.3), 1); assert.equal(c.outline().length, 4);
  assert.throws(() => defineCarrier({ dims: { w: 0, h: 5 }, at() {} }), /dims/);
  assert.throws(() => defineCarrier({ dims: { w: 5, h: 5 } }), /at\(/);
  const d = defineCarrier({ dims: { w: 100, h: 50 }, at: (a, b, o) => { o[0] = a * 100; o[1] = b * 50; } });
  assert.equal(d.outline().length, 64); // the default outline is the edge sampled through at()
  assert.equal(outlineFromAt(d.at, 4).length, 16);
});
test('contract: an honest cloth keeps it; a broken carrier does not (red control)', () => {
  for (const c of [flatCarrier({}), cloth({ amp: 40 }), cloth({ amp: 40, lull: 1, t: 2 })]) assert.deepEqual(checkCarrier(c), [], c.name);
  const broken = defineCarrier({ dims: { w: 100, h: 50 }, at: (a, b, o) => { o[0] = a > 0.5 ? NaN : a; o[1] = b; }, tautness: () => 2 });
  assert.ok(checkCarrier(broken).length >= 2);
  const collapsed = defineCarrier({ dims: { w: 100, h: 50 }, at: (a, b, o) => { o[0] = a * 100; o[1] = 7; } });
  assert.ok(checkCarrier(collapsed).some(s => /degenerate/.test(s)));
  const bad = defineCarrier({ dims: { w: 100, h: 50 }, at: (a, b, o) => { o[0] = a * 100; o[1] = b * 50; }, world: (a, b, o) => { o[0] = a * 100; o[1] = b * 50; o[2] = 9; }, print: 3 });
  const found = checkCarrier(bad); assert.ok(found.some(s => /world/.test(s)) && found.some(s => /print/.test(s)), found.join('; '));
});
test('contract: world agrees with at() through sp, and the cloth is the same point in both', () => {
  const c = cloth({ amp: 50, t: 1.3 }), p = [0, 0], q = [0, 0, 0];
  for (const [a, b] of [[0, 0], [1, 1], [0.3, 0.8], [0.77, 0.12]]) { c.at(a, b, p); c.world(a, b, q); assert.ok(Math.abs(q[1] + c.sp * q[2] - p[1]) < 1e-9); assert.equal(q[0], p[0]); }
});
test('contract: tautness is the lull. 0 with the lull off, and the damping factor with it on', () => {
  assert.equal(cloth({ lull: 0 }).tautness(0.5, 0.5), 0);
  const held = cloth({ lull: 1 }); assert.ok(Math.abs(held.tautness(0.5, 0.5) - 7 / 8) < 1e-12);
});
test('contract: the Jacobian is the analytic one when given, the secant when not, and both agree on an affine map', () => {
  const A = [1.5, 0.25, -0.5, 0.75]; // columns: d/du = (1.5, 0.25), d/dv = (-0.5, 0.75), in UV px
  const at = (a, b, o) => { const u = a * 400, v = b * 100; o[0] = 10 + A[0] * u + A[2] * v; o[1] = 20 + A[1] * u + A[3] * v; return o; };
  const sec = defineCarrier({ dims: { w: 400, h: 100 }, at }), ana = defineCarrier({ dims: { w: 400, h: 100 }, at, jac: () => A });
  const s = jacobianAt(sec, 200, 50, 6, 6), a = jacobianAt(ana, 200, 50, 6, 6), want = svd2(...A);
  for (const k of ['smin', 'smax', 'cond', 'tilt', 'sx', 'sy', 'det']) { assert.ok(Math.abs(s[k] - want[k]) < 1e-9, k); assert.ok(Math.abs(a[k] - want[k]) < 1e-12, k); }
  assert.ok(Math.abs(want.det - (1.5 * 0.75 + 0.5 * 0.25)) < 1e-12);
});

// ── text in UV ──

test('text: layText on a flat identity carrier equals a plain row layout', () => {
  const c = flatCarrier({ w: 800, h: 160, x: 100, y: 50 }), phrase = 'Hi there', reading = { x: 0, y: 0, w: 800, h: 160 };
  const lay = layText(kit, phrase, { ...c.dims, reading });
  assert.equal(lay.size, 50); assert.equal(lay.lines.length, 1); assert.equal(lay.fits, true);
  // the plain row, by hand: the fake oracle's cell is size/2; the line (8 graphemes with the space) is centred, and sits mid-height
  const cell = 25, lineW = 8 * cell, lh = 60, x0 = (800 - lineW) / 2, y0 = (160 - lh) / 2, p = [0, 0];
  const want = [...phrase].map((ch, i) => ({ ch, i })).filter(g => g.ch !== ' ');
  assert.equal(lay.glyphs.length, want.length);
  lay.glyphs.forEach((g, k) => {
    const i = want[k].i;
    assert.equal(g.ch, want[k].ch);
    assert.ok(Math.abs(g.x0 - (x0 + i * cell)) < 1e-9 && Math.abs(g.x1 - (x0 + (i + 1) * cell)) < 1e-9 && Math.abs(g.y0 - y0) < 1e-9 && Math.abs(g.y1 - (y0 + lh)) < 1e-9, JSON.stringify(g));
    // and through the carrier the screen point is the UV point shifted by the sign's origin: nothing else moves
    c.at(g.x0 / 800, g.y0 / 160, p);
    assert.ok(Math.abs(p[0] - (100 + g.x0)) < 1e-9 && Math.abs(p[1] - (50 + g.y0)) < 1e-9);
  });
  // red: a different size lays differently, so the comparison could fail
  assert.notEqual(layInRect(kit, phrase, reading, { sizes: [30] }).glyphs[1].x0, lay.glyphs[1].x0);
});
test('text: Devanagari conjuncts and vowel signs stay whole clusters; Romi is plain', () => {
  const kok = 'स्वागत आहे'; // "welcome": a virama conjunct and vowel signs
  const cl = clustersOf(kok);
  assert.ok(cl.length < [...kok].length, 'fewer clusters than code points');
  assert.ok(cl.every(c => !/^[ा-्ँ-ः]/u.test(c)), 'no cluster begins with a dependent vowel sign or virama');
  assert.equal(glyphBoxes(kit, kok, 30, 0, 0, 36).length, cl.filter(c => !/^\s+$/u.test(c)).length, 'one box per cluster');
  const r = layText(kit, 'Rejistrasan bādām rukhachea sābar', { w: 900, h: 200, hMax: 280 });
  assert.ok(r.fits && r.glyphs.length > 20);
});
test('text: layText with no reading rect grows the carrier to the phrase and keeps its padding (all three scripts)', () => {
  for (const text of ['Registration is under the almond tree, by the well.', 'नोंदणी बदामाच्या झाडाखाली आसा', 'Nondonni bādāmachea zādākhali āsa']) {
    const o = { w: 1100, h: 176, hMax: 264, sizes: [50, 46, 42, 38, 34, 30, 26, 22] }, a = layText(kit, text, o);
    assert.ok(a.h >= 176 && a.h <= 264 && (a.h - 176) % 8 === 0, `${a.h}`);
    assert.equal(a.rect.x, 30); assert.equal(a.rect.w, 1040);
    for (const g of a.glyphs) assert.ok(g.x0 >= 30 - 1e-6 && g.x1 <= 1070 + 1e-6 && g.y0 >= 30 - 1e-6 && g.y1 <= a.h - 30 + 1e-6, JSON.stringify(g));
  }
});
test('text: readingRect finds the taut middle; all-taut gives everything; nowhere taut gives null (red)', () => {
  const dims = { w: 1000, h: 200 };
  const full = readingRect(() => 1, dims); assert.deepEqual([full.x, full.y, full.w, full.h], [0, 0, 1000, 200]);
  assert.equal(readingRect(() => 0.1, dims), null);
  const mid = readingRect((a, b) => 1 - 2 * Math.abs(a - 0.5) * 0.8 - 0 * b, dims, { level: 0.7 }); // taut within |a - .5| < .19
  assert.ok(mid.x > 250 && mid.x + mid.w < 750 && Math.abs(mid.x + mid.w / 2 - 500) < 40, JSON.stringify(mid));
  const taut = a => 1 - 0.5 * Math.abs(2 * a - 1) ** 2; // 1 in the middle, 0.5 at the free ends
  const r = readingRect(taut, dims, { level: 0.8 });
  assert.ok(r && r.w > 0.4 * dims.w && r.w < dims.w && r.h === dims.h, JSON.stringify(r));
});
test('text: layText into a reading rect keeps every glyph inside it', () => {
  const m = layText(kit, 'Registration is under the almond tree.', { w: 1100, h: 176, reading: { x: 90, y: 20, w: 920, h: 140 } });
  for (const g of m.glyphs) assert.ok(g.x0 >= 90 - 1e-6 && g.x1 <= 1010 + 1e-6 && g.y0 >= 20 - 1e-6 && g.y1 <= 160 + 1e-6, JSON.stringify(g));
  const r = layInRect(kit, 'Hi', { x: 0, y: 0, w: 400, h: 100 }); assert.equal(r.rect.w, 400);
});

// ── gauges agree with the maths ──

test('gauges: glyphMetrics reads the singular values of a known map, glyph for glyph', () => {
  const A = [1.5, 0.25, -0.5, 0.75], w = 800, h = 160;
  const c = defineCarrier({ dims: { w, h }, at: (a, b, o) => { const u = a * w, v = b * h; o[0] = 10 + A[0] * u + A[2] * v; o[1] = 20 + A[1] * u + A[3] * v; return o; } });
  const g = layText(kit, 'Susegad: good ideas', { w, h }).glyphs, want = svd2(...A), J = glyphMetrics(c, g);
  assert.equal(J.length, g.length);
  for (const j of J) for (const k of ['smin', 'smax', 'cond', 'tilt', 'sx', 'sy']) assert.ok(Math.abs(j[k] - want[k]) < 1e-9, k);
});
test('gauges: glyphAffines places a glyph where the carrier maps it (det and points), and a mirror reads negative', () => {
  const g = layText(kit, 'Susegad', { w: 800, h: 160 }).glyphs, c = sign(), maps = glyphAffines(c, g);
  g.forEach((b, i) => {
    assert.ok(maps[i].det > 0);
    const [x, y] = maps[i].pt(0, 0), [x1, y1] = maps[i].pt(1, 1);
    assert.ok(Math.abs(x - (100 + b.x0)) < 1e-9 && Math.abs(y - (100 + b.y0)) < 1e-9);
    assert.ok(Math.abs(x1 - (100 + b.x1)) < 1e-9 && Math.abs(y1 - (100 + b.y1)) < 1e-9);
  });
  const mirror = defineCarrier({ dims: { w: 800, h: 160 }, at: (a, b, o) => { o[0] = 900 - a * 800; o[1] = 100 + b * 160; } });
  assert.ok(glyphAffines(mirror, g).every(m => m.det < 0));
});

// ── gauges and their red controls ──

function sign() { return flatCarrier({ w: 800, h: 160, x: 100, y: 100 }); }
const words = () => layText(kit, 'Susegad: good ideas arrive on foot.', { w: 800, h: 160 }).glyphs;

test('gauge min scale: green on a rigid sign, red when it is squashed to 0.4', () => {
  const g = words(), ok = new Tally(); ok.add(sign(), g);
  assert.ok(Math.abs(ok.summary().scaleMin - 1) < 1e-9 && verdict(ok.summary()).pass);
  const bad = new Tally(); bad.add(squash(sign(), 0.4), g);
  assert.ok(Math.abs(bad.summary().scaleMin - 0.4) < 1e-6);
  assert.ok(verdict(bad.summary()).failed.includes('min scale'));
});
test('gauge max shear: green on a sign (cond 1), red when sheared by 1.2', () => {
  const g = words(), ok = new Tally(); ok.add(sign(), g); assert.ok(Math.abs(ok.summary().condMax - 1) < 1e-9);
  const bad = new Tally(); bad.add(shearX(sign(), 1.2), g);
  assert.ok(bad.summary().condMax > 2.5, `cond ${bad.summary().condMax}`);
  assert.ok(verdict(bad.summary()).failed.includes('max shear (cond)'));
});
test('gauge edge-on: zero on a flat sign; leaned 60 degrees it reads 60 and fails while min scale still passes (the oblique camera hides it)', () => {
  const g = words(), ok = edgeOnDeg(sign(), g); assert.ok(Math.max(...ok) < 1e-9);
  const lean = leanZ(sign(), 60), e = edgeOnDeg(lean, g);
  assert.ok(Math.abs(Math.max(...e) - 60) < 0.5, `edge-on ${Math.max(...e)}`);
  const t = new Tally(); t.add(lean, g); const s = t.summary();
  assert.ok(s.scaleMin > 0.6 && s.condMax < 2, `the scale and shear gauges alone would pass: ${s.scaleMin}, ${s.condMax}`);
  assert.ok(verdict(s).failed.includes('edge-on slope deg'));
  // a mild lean (30 degrees) passes
  const mild = new Tally(); mild.add(leanZ(sign(), 30), g); assert.ok(verdict(mild.summary()).pass);
});
test('gauge outside area: zero on a sign, red when the edge is pulled in or the words slide off the sign; away counts a flipped map', () => {
  const g = words();
  assert.equal(outsideOf(sign(), g).outside, 0);
  assert.ok(outsideOf(pullInOutline(sign(), 45), g).frac > 0, 'outline pulled in');
  const off = outsideOf(sign(), shiftGlyphs(g, 700)); assert.ok(off.frac > 0.3, `shifted off: ${off.frac}`);
  const flipped = defineCarrier({ dims: { w: 800, h: 160 }, at: (a, b, o) => { o[0] = 900 - a * 800; o[1] = 100 + b * 160; }, outline: [[100, 100], [900, 100], [900, 260], [100, 260]] });
  assert.equal(outsideOf(flipped, g).away, g.length);
  assert.equal(outsideOf(defineCarrier({ ...sign(), dims: sign().dims, at: sign().at, print: 0 }), shiftGlyphs(g, 700)).outside, 0, 'a folded-away print has nothing outside');
});
test('gauge glyph wobble: zero when the sign moves as one piece, red when a ripple runs along the line', () => {
  const g = words(), A = flatCarrier({ x: 100, y: 100, t: 0 }), B = flatCarrier({ x: 107, y: 96, s: 1.01, t: 1 / 30 });
  assert.ok(wobbleOf(A, B, g).max < 1e-6, 'a shift and a scale are not wobble');
  const w = wobbleOf(waveY(A, 6, 30, 30), waveY(B, 6, 30, 30), g);
  assert.ok(w.max > LIMITS.dwell.wobbleMax, `wobble ${w.max}`);
  const t = new Tally(); t.add(waveY(A, 6, 30, 30), g, { next: waveY(B, 6, 30, 30) });
  assert.ok(verdict(t.summary(), LIMITS.dwell).failed.includes('glyph wobble px (max)'));
  const calm = new Tally(); calm.add(A, g, { next: B }); assert.ok(verdict(calm.summary(), LIMITS.dwell).pass, 'the honest sign passes the dwell limits');
});
test('gauge line bend: straight on a sign, red when the line is bowed 30 px', () => {
  const g = words();
  assert.ok(bendOf(sign(), g) < 1e-6);
  assert.ok(bendOf(bowY(sign(), 30), g) > LIMITS.all.bendMax, `bend ${bendOf(bowY(sign(), 30), g)}`);
});
test('gauge verdict: n/a (null) is never a pass, and a run that measured nothing is not a pass either', () => {
  const t = new Tally(); t.add(sign(), words()); // no next: wobble is not measured
  const v = verdict(t.summary(), LIMITS.dwell); assert.equal(v.rows.find(r => r.gauge.startsWith('glyph wobble')).pass, null); assert.ok(v.pass);
  assert.equal(v.measured, true);
  // red: a failing row alongside an n/a still fails the verdict
  const bad = new Tally(); bad.add(squash(sign(), 0.3), words()); assert.ok(!verdict(bad.summary(), LIMITS.dwell).pass);
  // nothing measured: no frames, or a carrier and zero glyphs (text that failed to lay). Every row is n/a, and that is not a pass.
  for (const [name, sum] of [['no frames', new Tally().summary()], ['hand-made', { frames: 0, glyphSamples: 0 }], ['zero glyphs', (() => { const z = new Tally(); z.add(sign(), []); return z.summary(); })()]]) {
    for (const lim of [LIMITS.all, LIMITS.dwell]) {
      const vz = verdict(sum, lim);
      assert.equal(vz.rows.every(r => r.pass === null), true, name);
      assert.equal(vz.pass, false, `${name}: an unmeasured run must not pass`);
      assert.equal(vz.measured, false, name);
    }
  }
});
// One red control per row of the verdict, through Tally and verdict (the path a scene uses). The honest sign stays green on each.
test('verdict rows: outside area, facing away, min width and baseline tilt each go red through Tally and verdict, and the honest sign passes them', () => {
  const g = words(), run = (c, lim) => { const t = new Tally(); t.add(c, g); return { sum: t.summary(), v: verdict(t.summary(), lim) }; };
  const honest = run(sign(), LIMITS.dwell); assert.ok(honest.v.pass, JSON.stringify(honest.v.failed));
  // outside area: the drawn edge taken in
  const out = run(pullInOutline(sign(), 45), LIMITS.all);
  assert.ok(out.sum.outsideFrac > 0 && out.v.failed.includes('outside area'), JSON.stringify(out.v.failed));
  // facing away: a mirrored map (its outline mirrored too, so nothing is outside)
  const mirror = defineCarrier({ dims: { w: 800, h: 160 }, at: (a, b, o) => { o[0] = 900 - a * 800; o[1] = 100 + b * 160; }, outline: [[100, 100], [900, 100], [900, 260], [100, 260]] });
  const away = run(mirror, LIMITS.all);
  assert.equal(away.sum.away, g.length); assert.equal(away.sum.outsideFrac, 0);
  assert.deepEqual(away.v.failed.filter(n => n === 'facing away' || n === 'outside area'), ['facing away']);
  // min width: squeezed on x only, so the height scale and the shear are what they were
  const narrow = run(squashX(sign(), 0.5), LIMITS.dwell);
  assert.ok(Math.abs(narrow.sum.widthMin - 0.5) < 1e-6 && narrow.v.failed.includes('min width'), JSON.stringify(narrow.v.failed));
  // baseline tilt: the whole picture turned 25 degrees; scale, shear and outside stay green so only this row can say so
  const tilted = run(rotate(sign(), 25), LIMITS.dwell);
  assert.ok(Math.abs(tilted.sum.tiltMax - 25) < 0.05, `tilt ${tilted.sum.tiltMax}`);
  assert.deepEqual(tilted.v.failed, ['baseline tilt deg']);
  assert.ok(run(rotate(sign(), 10), LIMITS.dwell).v.pass, 'a 10 degree turn is within the dwell limit of 15');
});
test('svd2: tilt is the turn of the first column, in closed form (the baseline tilt gauge reads it)', () => {
  const a = 0.4, c = Math.cos(a), s = Math.sin(a);
  assert.ok(Math.abs(svd2(2 * c, 2 * s, -2 * s, 2 * c).tilt - a) < 1e-12);
  assert.equal(svd2(1, 0, 0, 1).tilt, 0); // red: the identity does not turn
});
test('layText: an empty sizes list is a RangeError, not a crash on null', () => {
  assert.throws(() => layText(kit, 'Hi', { w: 800, h: 160, sizes: [] }), RangeError);
  assert.throws(() => layText(kit, 'Hi', { w: 800, h: 160, reading: { x: 0, y: 0, w: 800, h: 160 }, sizes: [] }), RangeError);
  assert.throws(() => layInRect(kit, 'Hi', { x: 0, y: 0, w: 400, h: 100 }, { sizes: [] }), RangeError);
  assert.equal(layText(kit, 'Hi', { w: 800, h: 160, sizes: [30] }).size, 30); // one size is fine
});
test('gauges: a cloth in its dwell passes the dwell limits with the lull on, and fails them with the lull off (the whole-kit control)', () => {
  const run = (lull, amp) => {
    const t = new Tally();
    for (let tt = 0; tt < 6; tt += 0.2) {
      const c = cloth({ amp, lull, t: tt }), r = readingRect(c.tautness, c.dims, { level: lull ? 0.8 : 0.1 });
      const lay = layText(kit, 'Registration is under the almond tree.', { ...c.dims, reading: r ?? { x: 0, y: 0, w: c.dims.w, h: c.dims.h } });
      t.add(c, lay.glyphs, { next: cloth({ amp, lull, t: tt + 1 / 30 }) });
    }
    return t.summary();
  };
  const held = run(1, 120), v = verdict(held, LIMITS.dwell);
  assert.ok(v.pass, `${JSON.stringify(v.failed)} ${JSON.stringify(held)}`);
  const free = run(0, 120), vf = verdict(free, LIMITS.dwell);
  assert.ok(!vf.pass, JSON.stringify(free));
  assert.ok(vf.failed.includes('edge-on slope deg'), JSON.stringify(vf.failed));
  assert.ok(free.edgeOnMax > 2 * held.edgeOnMax);
});

// ── the limits and the exports ──

test("limits: bunting's measured figures are carried, and the provisional three are as the README marks them", () => {
  assert.deepEqual([LIMITS.all.scaleMin, LIMITS.all.condMax, LIMITS.all.outside, LIMITS.all.away], [0.6, 2, 0, 0]);
  assert.deepEqual([LIMITS.dwell.scaleMin, LIMITS.dwell.widthMin, LIMITS.dwell.condMax, LIMITS.dwell.tiltMax, LIMITS.dwell.outside], [0.7, 0.7, 1.5, 15, 0]);
  assert.deepEqual([LIMITS.dwell.edgeOnMax, LIMITS.dwell.wobbleMax, LIMITS.dwell.bendMax], [45, 2.5, 10]); // provisional
});
test('exports: the engine index carries the kit, and the kit did not displace an older name', () => {
  for (const n of ['defineCarrier', 'checkCarrier', 'layText', 'readingRect', 'glyphMetrics', 'edgeOnDeg', 'outsideOf', 'wobbleOf', 'bendOf', 'Tally', 'verdict', 'LIMITS']) assert.ok(n in engine, n);
  // the red controls are a test aid: a scene that imports the barrel must not fetch deliberately broken carriers
  for (const n of ['flatCarrier', 'pullInOutline', 'shiftGlyphs', 'squash', 'squashX', 'rotate', 'shearX', 'leanZ', 'waveY', 'bowY']) assert.ok(!(n in engine), `${n} is not in the barrel`);
  assert.equal(typeof engine.measure, 'function'); // geom.js measure (arc length) is still the engine's
});
