import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, MAX_REVEAL_MS, MAX_TILES, kindOf, artOf, repeatPlan, revealPlan, createViewGate, stillMode } from './ornament.core.js';

// ── which kind ──
test('the three kinds, and rule for anything else', () => {
  assert.deepEqual(KINDS, ['rule', 'border', 'still']);
  for (const k of KINDS) assert.equal(kindOf(k), k);
  assert.equal(kindOf(' BORDER '), 'border');
  for (const bad of [null, undefined, '', 'frieze', 'still rule', 7]) assert.equal(kindOf(bad), 'rule', String(bad));
});

// ── the hairline fallback ──
test('with no slot art and no src the piece is a plain hairline', () => {
  assert.deepEqual(artOf({ slot: false, src: '' }), { mode: 'none', hairline: true });
  assert.deepEqual(artOf({ slot: false, src: '   ' }), { mode: 'none', hairline: true });
  assert.deepEqual(artOf({ slot: false, src: null }), { mode: 'none', hairline: true });
});
test('slot art wins over src; src alone is used; a src that failed to load is a hairline again', () => {
  assert.deepEqual(artOf({ slot: true, src: 'a.svg' }), { mode: 'slot', hairline: false });
  assert.deepEqual(artOf({ slot: false, src: 'a.svg' }), { mode: 'src', hairline: false });
  assert.deepEqual(artOf({ slot: false, src: 'a.svg', failed: true }), { mode: 'none', hairline: true });
});
test('src is http, https, relative or a data image; never a script address', () => {
  for (const bad of ['javascript:alert(1)', ' JavaScript:x', 'data:text/html,<b>', 'vbscript:x']) assert.equal(artOf({ slot: false, src: bad }).mode, 'none', bad);
  for (const ok of ['/a/b.svg', 'a.svg', 'https://x.test/a.svg', 'data:image/svg+xml,%3Csvg%3E']) assert.equal(artOf({ slot: false, src: ok }).mode, 'src', ok);
});

// ── the border repeat ──
test('a border ends on a whole tile at both edges, with the slack spread over the gaps', () => {
  const p = repeatPlan(390, 24, 12);
  assert.equal(p.count, 11); // floor((390 + 12) / 36)
  assert.ok(p.gap >= 12);
  assert.ok(Math.abs(p.count * 24 + (p.count - 1) * p.gap - 390) < 1e-9, 'first and last tile are flush to the edges');
});
test('the repeat count at a width, by example', () => {
  assert.equal(repeatPlan(1440, 24, 12).count, 40);
  assert.equal(repeatPlan(390, 24, 12).count, 11);
  assert.equal(repeatPlan(60, 24, 12).count, 2);
  assert.equal(repeatPlan(24, 24, 12).count, 1);
});
test('one tile is centred; a width narrower than a tile draws none (never a clipped half)', () => {
  assert.deepEqual(repeatPlan(30, 24, 12), { count: 1, gap: 0 });
  assert.equal(repeatPlan(23.9, 24, 12).count, 0);
  assert.equal(repeatPlan(0, 24, 12).count, 0);
});
test('a border never overflows or starves on odd input', () => {
  for (const [w, t] of [[NaN, 24], [100, 0], [100, -5], [-3, 24], [Infinity, 24], [100, NaN]]) assert.equal(repeatPlan(w, t, 12).count, 0, `${w} ${t}`);
  const huge = repeatPlan(1e6, 2, 1);
  assert.equal(huge.count, MAX_TILES);
  assert.ok(huge.gap >= 1);
});
test('the count never falls as the width grows, and the gap never drops under the minimum', () => {
  let last = 0;
  for (let w = 0; w <= 2000; w += 7) {
    const p = repeatPlan(w, 20, 10);
    assert.ok(p.count >= last, `w=${w}`);
    if (p.count > 1) assert.ok(p.gap >= 10 - 1e-9, `gap at ${w}`);
    last = p.count;
  }
});

// ── the reveal ──
test('the reveal fits 1.2 s however many strokes or however long the caller asks', () => {
  assert.equal(MAX_REVEAL_MS, 1200);
  for (const n of [1, 2, 5, 12, 60]) for (const total of [200, 900, 1200, 5000]) {
    const plan = revealPlan(n, { total });
    assert.equal(plan.length, n);
    const end = Math.max(...plan.map(s => s.delay + s.duration));
    assert.ok(end <= MAX_REVEAL_MS + 1e-6, `${n} strokes, ${total} ms ends at ${end}`);
    assert.ok(plan.every(s => s.duration > 0 && s.delay >= 0));
  }
});
test('strokes start in order, overlapping, the last one ending at the total', () => {
  const plan = revealPlan(4, { total: 1000 });
  for (let i = 1; i < plan.length; i++) assert.ok(plan[i].delay > plan[i - 1].delay);
  assert.ok(plan[1].delay < plan[0].delay + plan[0].duration, 'the next stroke starts before the last has finished');
  assert.ok(Math.abs(Math.max(...plan.map(s => s.delay + s.duration)) - 1000) < 1e-6);
});
test('no strokes, no plan; one stroke takes the whole time', () => {
  assert.deepEqual(revealPlan(0, { total: 900 }), []);
  assert.deepEqual(revealPlan(1, { total: 900 }), [{ delay: 0, duration: 900 }]);
  assert.deepEqual(revealPlan(1, {}), [{ delay: 0, duration: MAX_REVEAL_MS }]);
});

// ── one still per view ──
test('the first still in a view draws; a second is static; another view has its own', () => {
  const g = createViewGate(), a = {}, b = {}, v1 = {}, v2 = {};
  assert.equal(g.claim(v1, a), true);
  assert.equal(g.claim(v1, b), false);
  assert.equal(g.claim(v2, b), true);
  assert.equal(g.claim(v1, a), true, 'the owner asking again keeps it');
});
test('a still that leaves gives the view back, and only the owner can', () => {
  const g = createViewGate(), a = {}, b = {}, v = {};
  g.claim(v, a);
  g.release(v, b);
  assert.equal(g.claim(v, b), false, 'a static still releasing does not free the view');
  g.release(v, a);
  assert.equal(g.claim(v, b), true);
});

// ── what a still does ──
test('stillMode: static when it did not win the view, complete under reduced motion and in quiet, otherwise draw once visible', () => {
  const base = { claimed: true, motion: 'ambient', profile: { total: 1000 }, visible: true, drawn: false };
  assert.equal(stillMode({ ...base, claimed: false }), 'static');
  assert.equal(stillMode({ ...base, motion: 'still' }), 'complete');
  assert.equal(stillMode({ ...base, profile: null }), 'complete');
  assert.equal(stillMode({ ...base, visible: false }), 'wait');
  assert.equal(stillMode(base), 'draw');
  assert.equal(stillMode({ ...base, drawn: true }), 'complete');
  assert.equal(stillMode({ ...base, drawn: true, claimed: false }), 'static');
});
test('a view whose owner left in the same task (a swap) is taken by the next claim', () => {
  const g = createViewGate(), a = { gone: true }, b = {}, v = {};
  g.claim(v, a);
  assert.equal(g.claim(v, b), false, 'with no word on whether the owner is still there, it keeps the view');
  assert.equal(g.claim(v, b, o => !o.gone), true, 'the owner is gone: the new still draws');
  assert.equal(g.claim(v, a, o => !o.gone), false, 'and the old one cannot take it back');
});
