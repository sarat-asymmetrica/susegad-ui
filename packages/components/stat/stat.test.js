import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { dateOf, statModel, statParts, statHtml, toHtml, lintPairText, pairModel, pairProblem, statTexts, UNITS } from './stat.core.js';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, 'stat.css'), 'utf8');

// ── dates ──
test('dateOf writes a real calendar day as day, month, year, and refuses the rest', () => {
  assert.deepEqual(dateOf('2026-11-08'), { iso: '2026-11-08', text: '8 Nov 2026' });
  assert.equal(dateOf('2028-02-29').text, '29 Feb 2028');
  for (const bad of ['2026-02-30', '2026-13-01', '8 Nov 2026', '2026-1-8', '', null, undefined, 20261108]) assert.equal(dateOf(bad), null, String(bad));
});

// ── one stat ──
test('a stat is its figure, its label and its date, in the unit it was given', () => {
  const m = statModel({ value: 384, unit: 'gbp', label: 'Cost of a working day', asAt: '2026-11-08' });
  assert.equal(m.ok, true);
  assert.equal(m.value.text, '£384');
  assert.equal(m.label, 'Cost of a working day');
  assert.deepEqual(m.asAt, { iso: '2026-11-08', text: '8 Nov 2026' });
  assert.equal(m.undated, false);
  assert.equal(m.value.asWords, false);
});
test('units whose symbol reads badly aloud are read as words (pence a litre, points)', () => {
  const a = statModel({ value: '198.58', unit: 'ppl', label: 'Diesel', asAt: '2026-11-02' });
  assert.equal(a.value.text, '198.58p/l');
  assert.equal(a.value.spoken, '198.58 pence a litre');
  assert.equal(a.value.asWords, true);
  assert.equal(statModel({ value: 0.4, unit: 'pt', label: 'x' }).value.asWords, true);
  for (const u of ['gbp', 'pence', 'pct', 'index']) assert.equal(statModel({ value: 5, unit: u, label: 'x' }).value.asWords, false, u);
});
test('dp fixes the decimals so two stats line up', () => {
  assert.equal(statModel({ value: 6.6, unit: 'pct', dp: 2, label: 'x' }).value.text, '6.60%');
  assert.equal(statModel({ value: 6.6, unit: 'pct', dp: '1', label: 'x' }).value.text, '6.6%');
});
test('a stat with no date is still a stat, and says it is undated', () => {
  const m = statModel({ value: 5, unit: 'index', label: 'x' });
  assert.equal(m.ok, true);
  assert.equal(m.undated, true);
  assert.equal(m.asAt, null);
});
test('bad input is refused with a reason, never printed as NaN', () => {
  const ok = { value: 5, unit: 'gbp', label: 'x' };
  assert.equal(statModel({ ...ok, unit: 'usd' }).reason, 'bad-unit');
  assert.equal(statModel({ ...ok, unit: undefined }).reason, 'bad-unit');
  for (const v of [undefined, null, '', 'abc', NaN]) assert.equal(statModel({ ...ok, value: v }).reason, 'bad-value', String(v));
  assert.equal(statModel({ ...ok, label: '   ' }).reason, 'no-label');
  assert.equal(statModel({ ...ok, asAt: '8 Nov' }).reason, 'bad-date');
  assert.equal(statModel().ok, false);
});

// ── markup ──
test('the markup a server writes is what the element writes, and it is escaped', () => {
  const d = { value: 198.58, unit: 'ppl', label: 'Diesel <b>&</b>', asAt: '2026-11-02', id: 'diesel' };
  const html = statHtml(d);
  assert.match(html, /^<sg-stat label="Diesel &lt;b&gt;&amp;&lt;\/b&gt;" value="198.58" unit="ppl" as-at="2026-11-02" id="diesel">/);
  assert.match(html, /<span data-part="value"><span aria-hidden="true">198.58p\/l<\/span><span data-vh>198.58 pence a litre<\/span><\/span>/);
  assert.match(html, /<span data-part="as-at">as at <time datetime="2026-11-02">2 Nov 2026<\/time><\/span>/);
  assert.ok(!html.includes('<b>'));
  assert.equal(statHtml({ value: 'x', unit: 'gbp', label: 'y' }), '<sg-stat label="y" value="x" unit="gbp"></sg-stat>'); // refused: the host only, no invented text
  assert.equal(toHtml(statParts(statModel(d))), html.replace(/^<sg-stat[^>]*>/, '').replace(/<\/sg-stat>$/, ''));
});

// ── the pair's text ──
test('text that sets one figure against the other is found', () => {
  for (const s of ['▲ 23', '▼ £4', '£23 more', 'less than', 'a difference of', 'the gap', 'delta', '+£23', '+ 6%', '(+3)', 'up 6 per cent', 'Down', 'Cost versus income', 'vs last year', 'higher', '↑', '→ £23', '±5', 'covers 2.3 days', 'a shortfall', 'percentage']) {
    assert.equal(lintPairText([s]).length, 1, s);
  }
});
test('plain labels, values and dates are clean, including the Review\'s two figures', () => {
  for (const s of ['Takings per working day', 'Cost of a working day', '£384', '£361', 'as at 8 Nov 2026', '198.58p/l', '198.58 pence a litre', '6.63%', '0.4 pt', '−£40', 'Diesel (DESNZ), week of 2 Nov', 'upholstery', 'download', 'Sunday', 'house', 'shorthand', 'lowering', 'fallow']) {
    assert.deepEqual(lintPairText([s]), [], s);
  }
});
test('the lint can fail: a planted delta in the label turns the whole pair red', () => {
  const ok = { value: 384, unit: 'gbp', label: 'Took in per day', asAt: '2026-11-08' };
  assert.equal(pairModel(ok, { ...ok, value: 361, label: 'Cost of a day' }).ok, true);
  const planted = pairModel(ok, { ...ok, value: 361, label: 'Cost of a day, £23 less' });
  assert.equal(planted.ok, false);
  assert.equal(planted.reason, 'compares');
  assert.equal(planted.offences[0].found, 'less');
  assert.equal(pairModel(ok, { ...ok, value: 361, label: '▲ 23' }).ok, false);
});

// ── the pair computes nothing ──
// What a pair may hold: the strings its two stats hold, and the keys of a pair model.
const PAIR_KEYS = ['offences', 'ok', 'reason', 'stats'];
function leaves(x, out = []) {
  if (x && typeof x === 'object') for (const v of Object.values(x)) leaves(v, out); else out.push(x);
  return out;
}
/** Throws unless the pair's output holds only what the two stats hold. */
export function holdsOnlyTheTwo(out, a, b) {
  assert.deepEqual(Object.keys(out).sort(), PAIR_KEYS, 'the pair has keys beyond ok, reason, stats, offences');
  assert.equal(out.stats.length, 2);
  const allowed = new Set([...leaves([statModel(a), statModel(b)])]);
  for (const v of leaves(out.stats)) assert.ok(allowed.has(v), `the pair holds ${JSON.stringify(v)}, which neither stat holds`);
  assert.deepEqual(out.stats, [statModel(a), statModel(b)], 'the stats were changed on the way through');
}
// a small seeded generator, so a failure names its seed
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; }; }

test('a pair of two values holds those two values and nothing computed from them', () => {
  const a = { value: 384, unit: 'gbp', label: 'Took in per working day', asAt: '2026-11-08' };
  const b = { value: 361, unit: 'gbp', label: 'Cost of a working day', asAt: '2026-11-08' };
  const out = pairModel(a, b);
  assert.equal(out.ok, true);
  holdsOnlyTheTwo(out, a, b);
  const all = JSON.stringify(out);
  for (const bad of ['23', '1.06', '6.4', '0.94', '745', '-23', '−23', '£23']) assert.ok(!all.includes(bad), `found ${bad}`);
});
test('2,000 seeded pairs: the output never holds anything the two stats do not, and order is kept', () => {
  const r = rng(20261108), pick = xs => xs[Math.floor(r() * xs.length)];
  for (let i = 0; i < 2000; i++) {
    const mk = n => ({ value: Math.round(r() * 1e5) / 100, unit: pick(UNITS), dp: pick([undefined, 0, 1, 2]), label: 'Figure ' + n, asAt: pick([undefined, '2026-11-08', '2025-01-31']) });
    const a = mk('a'), b = mk('b'), out = pairModel(a, b);
    try { holdsOnlyTheTwo(out, a, b); } catch (e) { e.message = `pair ${i} (seed 20261108): ${e.message}`; throw e; }
    assert.equal(out.stats[0].label, 'Figure a');
    assert.equal(out.stats[1].label, 'Figure b');
  }
});
test('the holding check can fail: a planted delta, total or reorder makes it throw', () => {
  const a = { value: 384, unit: 'gbp', label: 'A', asAt: '2026-11-08' };
  const b = { value: 361, unit: 'gbp', label: 'B', asAt: '2026-11-08' };
  const good = pairModel(a, b);
  holdsOnlyTheTwo(good, a, b); // control: the honest output passes
  assert.throws(() => holdsOnlyTheTwo({ ...good, delta: 23 }, a, b), /beyond/);
  assert.throws(() => holdsOnlyTheTwo({ ...good, stats: [...good.stats, { total: 745 }] }, a, b));
  const bent = structuredClone(good); bent.stats[0].value.text = '£23';
  assert.throws(() => holdsOnlyTheTwo(bent, a, b), /neither stat holds/);
  assert.throws(() => holdsOnlyTheTwo({ ...good, stats: [good.stats[1], good.stats[0]] }, a, b), /changed on the way/);
  const noted = structuredClone(good); noted.stats[1].asAt = { iso: '2026-11-08', text: '8 Nov 2026, 23 more' };
  assert.throws(() => holdsOnlyTheTwo(noted, a, b));
});
test('a pair with a refused stat is refused, and says which', () => {
  const a = { value: 384, unit: 'gbp', label: 'A' };
  assert.equal(pairModel(a, { ...a, value: '' }).reason, 'stat-bad-value');
  assert.equal(pairModel({ ...a, label: '' }, a).ok, false);
});

// ── the pair's shape ──
test('a pair is exactly two stats; whitespace and comments do not count, anything else does', () => {
  assert.equal(pairProblem(['space', 'stat', 'space', 'stat', 'space'], ['a', 'b']), null);
  assert.equal(pairProblem(['stat', 'comment', 'stat'], ['a', 'b']), null);
  assert.equal(pairProblem(['stat', 'stat', 'stat'], []), 'not-two-stats');
  assert.equal(pairProblem(['stat'], []), 'not-two-stats');
  assert.equal(pairProblem(['stat', 'other', 'stat'], []), 'not-two-stats'); // an element between them
  assert.equal(pairProblem(['stat', 'text', 'stat'], []), 'not-two-stats'); // words between them
  assert.equal(pairProblem(['stat', 'stat'], ['A day', 'less than that']), 'compares');
});
test('statTexts gives what a reader gets, and nothing for a refused stat', () => {
  assert.deepEqual(statTexts(statModel({ value: 5, unit: 'gbp', label: 'L', asAt: '2026-11-08' })), ['L', '£5', 'five pounds', '8 Nov 2026']);
  assert.deepEqual(statTexts({ ok: false }), []);
});

// ── the stylesheet cannot make the two differ ──
test('the stylesheet has no rule that picks one stat of a pair over the other', () => {
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+(?=\{)/g).join('\n');
  assert.ok(!/:(first|last|nth|only)-(child|of-type)|:nth-|\+\s*sg-stat|~\s*sg-stat|:has\(/.test(selectors), 'a selector singles out a position');
  assert.ok(!/sg-stat-pair[^{]*::?(before|after)/.test(selectors), 'the pair draws something between its stats');
});
test('the stylesheet draws no rule, separator or border between the two stats', () => {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = /sg-stat-pair\s*\{[^}]*\}/.exec(body)?.[0] ?? '';
  assert.ok(rule && !/border|outline|box-shadow|column-rule|background/.test(rule), rule);
});
