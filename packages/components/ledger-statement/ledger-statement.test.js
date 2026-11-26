import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { RULE, MAX, figureText, statementModel, statementMarkup, ruleGeometry, joinParts } from './ledger-statement.core.js';
import { palettes, roleHex, contrast, themes, toRgb } from '../../tokens/tokens.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = f => readFileSync(join(here, f), 'utf8');
const css = read('ledger-statement.css');
const live = css.replace(/\/\*[\s\S]*?\*\//g, '');
const fixtures = JSON.parse(read('fixtures/statements.json'));
const one = () => ({ before: 'This month the bakery took in', figure: { value: 184250, currency: '₹' }, after: 'across 412 orders.' });

// ── the figure's words, through core's intl ──
test('a number is written the Indian way with the rupee, and a count without a symbol', () => {
  assert.equal(figureText({ value: 184250, currency: '₹' }), '₹1,84,250');
  assert.equal(figureText({ value: 12345678, currency: '₹' }), '₹1,23,45,678');
  assert.equal(figureText({ value: 1250 }), '1,250');
  assert.equal(figureText({ value: 1234567 }), '12,34,567');
  assert.equal(figureText({ value: 99 }), '99');
});
test('a number in another currency groups in thousands, and a paise amount keeps its paise', () => {
  assert.equal(figureText({ value: 48250, currency: '$' }), '$48,250');
  assert.equal(figureText({ value: 1234.5, currency: '₹' }), '₹1,234.50');
  assert.equal(figureText({ value: -2000, currency: '₹' }), '-₹2,000');
});
test('finished text is the consumer\'s own and passes through trimmed', () => {
  assert.equal(figureText('£384'), '£384');
  assert.equal(figureText('  £384 \n'), '£384');
  assert.equal(figureText('1,84,250'), '1,84,250', 'a string is text, never reformatted');
});
test('a figure that is not a number or any text is nothing', () => {
  for (const bad of [NaN, Infinity, '', '   ', null, undefined, {}, { value: 'x' }, { value: NaN }, { value: Infinity, currency: '₹' }, [], true]) {
    assert.equal(figureText(bad), '', JSON.stringify(bad) ?? String(bad));
  }
});

// ── lines ──
test('words join with one space, and punctuation sits against the figure', () => {
  assert.equal(joinParts('took in', '₹5', 'across 4 orders.'), 'took in ₹5 across 4 orders.');
  assert.equal(joinParts('rent is', '£384', ', as at 8 Nov.'), 'rent is £384, as at 8 Nov.');
  assert.equal(joinParts('rent is', '£384', '. Then more.'), 'rent is £384. Then more.');
  assert.equal(joinParts('', '£384', 'a week.'), '£384 a week.');
  assert.equal(joinParts('rent is', '£384', ''), 'rent is £384');
});
test('a statement is its sentences, with one figure on one of them', () => {
  const m = statementModel(fixtures.bakery);
  assert.equal(m.ok, true);
  assert.equal(m.figure, '₹1,84,250');
  assert.equal(m.lines.length, 3);
  assert.equal(m.lines[0].text, 'This month the bakery took in ₹1,84,250 across 412 orders.');
  assert.equal(m.lines[1].text, 'That is a little more than the month before.');
  assert.equal(m.lines[0].figure, '₹1,84,250');
  assert.equal(m.lines[1].figure, null);
});
test('every fixture is a good statement', () => {
  for (const [k, v] of Object.entries(fixtures)) assert.equal(statementModel(v).ok, true, k);
});
test('no figure, two figures, no lines and a bad figure are each refused with a reason', () => {
  assert.deepEqual(statementModel({ lines: ['Just words.'] }), { ok: false, reason: 'no-figure' });
  assert.equal(statementModel({ lines: [one(), one()] }).reason, 'two-figures');
  assert.equal(statementModel({ lines: [] }).reason, 'no-lines');
  assert.equal(statementModel({}).reason, 'no-lines');
  assert.equal(statementModel(null).reason, 'no-lines');
  assert.equal(statementModel({ lines: [{ before: 'a', figure: { value: NaN }, after: 'b' }] }).reason, 'bad-figure');
  assert.equal(statementModel({ lines: [{ before: 'a', figure: '', after: 'b' }] }).reason, 'bad-figure');
});
test('too long is refused, never cut: a long line, a long figure, too many lines', () => {
  assert.equal(statementModel({ lines: [{ before: 'x'.repeat(MAX.line + 1), figure: '£1', after: '' }] }).reason, 'too-long');
  assert.equal(statementModel({ lines: [{ before: 'a', figure: '1'.repeat(MAX.figure + 1), after: '' }] }).reason, 'too-long');
  assert.equal(statementModel({ lines: [one(), ...Array(MAX.lines).fill('Another line.')] }).reason, 'too-many-lines');
  assert.equal(statementModel({ lines: [{ before: 'a', figure: '1'.repeat(MAX.figure), after: '' }] }).ok, true, 'the longest allowed figure is drawn');
});
test('a line that is not text is refused, and control characters never reach the page', () => {
  assert.equal(statementModel({ lines: [one(), 42] }).reason, 'bad-line');
  const m = statementModel({ lines: [{ before: 'a\u0000b‮', figure: '£1', after: 'c' }] });
  assert.equal(m.lines[0].text, 'ab £1 c');
});

// ── the markup: the same string from a server and from the element ──
test('the markup is plain paragraphs with the figure in its slot, no table, no role, no aria', () => {
  const html = statementMarkup(statementModel(fixtures.bakery));
  assert.equal(html, '<p>This month the bakery took in <span slot="figure">₹1,84,250</span> across 412 orders.</p><p>That is a little more than the month before.</p><p>Orders paid in cash are included.</p>');
  assert.doesNotMatch(html, /role=|aria-|<table|<figure|<td|<img|<svg/);
});
test('the markup escapes what it is given', () => {
  const html = statementMarkup(statementModel({ lines: [{ before: '<b>a</b> & "q"', figure: '<i>1</i>', after: 'z' }] }));
  assert.doesNotMatch(html, /<b>|<i>/);
  assert.match(html, /&lt;b&gt;a&lt;\/b&gt; &amp; &quot;q&quot;/);
});
test('a refused statement writes no markup at all', () => {
  assert.equal(statementMarkup(statementModel({ lines: ['x'] })), '');
});
test('the figure text is in the markup exactly once: nothing is read twice', () => {
  const html = statementMarkup(statementModel(fixtures.bakery));
  assert.equal(html.split('₹1,84,250').length - 1, 1);
});

// ── the double rule's geometry, in em ──
test('the rules are in em, so they grow with the text: 200% text doubles them', () => {
  const a = ruleGeometry(32), b = ruleGeometry(64);
  for (const k of ['thickness', 'gap', 'span']) {
    assert.ok(b.px[k] >= a.px[k] * 1.5 && b.px[k] <= a.px[k] * 2.6, `${k}: ${a.px[k]} px at 32 px, ${b.px[k]} px at 64 px`);
  }
  assert.equal(a.px.span, a.px.thickness * 2 + a.px.gap);
});
test('the rules are whole pixels, never fainter than one, and never touching', () => {
  for (const px of [12, 16, 17.1, 24, 32, 33.6, 48, 64, 96]) {
    const g = ruleGeometry(px).px;
    assert.ok(Number.isInteger(g.thickness) && g.thickness >= 1, `${px}: thickness ${g.thickness}`);
    assert.ok(Number.isInteger(g.gap) && g.gap >= 1, `${px}: gap ${g.gap}`);
    assert.ok(g.gap >= g.thickness, `${px}: the gap is at least a rule, so the pair reads as two`);
  }
});
test('the double rule sits clear of the digits and its lower rule lands on the ruled line, at every size', () => {
  for (const f of [30.4, 33.6, 48, 67.2]) {
    const g = ruleGeometry(f).px;
    assert.ok(Math.abs(g.below + g.span - g.lineBelow) <= 2, `${f}: the lower rule ends ${g.below + g.span} px under the baseline, the ruled line is ${g.lineBelow} px under it`);
    assert.ok(g.below >= 0.25 * f, `${f}: ${g.below} px between the baseline and the first rule leaves room for a comma's tail`);
  }
});
test('the stylesheet declares the numbers the core computes with', () => {
  for (const k of ['thickness', 'gap', 'tail', 'pitch', 'figure']) {
    assert.ok(css.includes(`--ledger-${k}: ${RULE[k]}em`), `ledger-statement.css should declare --ledger-${k}: ${RULE[k]}em`);
  }
});

// ── the stylesheet: a paper object ──
test('the stylesheet gives no radius, shadow, filter, transition or animation, and draws no border double', () => {
  assert.doesNotMatch(live, /border-radius:\s*[^0\s]/);
  assert.doesNotMatch(live, /box-shadow:\s*[^n\s]/);
  assert.doesNotMatch(live, /filter:\s*[^n\s]/);
  assert.doesNotMatch(live, /\bdouble\b/, 'the double rule is drawn, not a border or a text decoration');
  assert.doesNotMatch(live, /text-decoration[^;]*underline/);
  assert.doesNotMatch(live, /@keyframes|transition:\s*[^n\s]/);
});
test('the rules are gradients in em, and no text has a fixed pixel height', () => {
  assert.match(live, /linear-gradient/);
  assert.doesNotMatch(live, /(?:^|[^-\w])(?:height|block-size|line-height):\s*\d+px/);
});
test('ink and the rules are AA and 3:1 on paper and on dark, in every palette', () => {
  assert.match(live, /var\(--sg-text\)/, 'the double rule is drawn in the text ink');
  let n = 0;
  for (const p of Object.keys(palettes)) for (const t of themes) {
    const roles = roleHex(p, t);
    for (const s of ['surface', 'surface-raised']) {
      n++;
      assert.ok(contrast(toRgb(roles.text), toRgb(roles[s])) >= 4.5, `${p} ${t} ${s}: text`);
      assert.ok(contrast(toRgb(roles['rule-strong']), toRgb(roles[s])) >= 3, `${p} ${t} ${s}: ruled line`);
    }
  }
  assert.ok(n >= 16, `only ${n} cases were read`);
});

// ── the demo is the statements, finished, so it reads the same with scripts off ──
test('demo.html holds each fixture\'s finished markup: run fixtures/render-demo.mjs when it drifts', () => {
  const demo = read('demo.html');
  for (const [k, v] of Object.entries(fixtures)) assert.ok(demo.includes(statementMarkup(statementModel(v))), `${k} drifted from statementMarkup()`);
});
