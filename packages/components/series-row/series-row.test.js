import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { dateOf, safeHref, rowModel, rowParts, rowHtml, toHtml, NO_PUBLIC_LINE } from './series-row.core.js';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, 'series-row.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const diesel = {
  label: 'Diesel', value: 198.58, unit: 'ppl', change: -1.2, since: '2026-10-05',
  source: 'DESNZ weekly road fuel prices', sourceHref: 'https://www.gov.uk/government/statistics/weekly-road-fuel-prices', retrieved: '2026-11-08',
  follows: 'DESNZ diesel', followsHref: 'https://www.gov.uk/government/statistics/weekly-road-fuel-prices',
};
const text = n => (typeof n === 'string' ? n : n.kids.map(text).join(''));
const shape = n => (Array.isArray(n) ? n.map(shape).join("|") : typeof n === "string" ? "·" : `${n.tag}${JSON.stringify(n.attrs)}(${n.kids.map(shape).join(",")})`);

test('dateOf and safeHref', () => {
  assert.equal(dateOf('2026-10-05').text, '5 Oct 2026');
  assert.equal(dateOf('2026-02-29'), null);
  for (const ok of ['https://a.example/x?y=1', 'http://a.example', '/series/diesel', '#diesel', './x', 'mailto:a@b.example']) assert.equal(safeHref(ok), ok);
  for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', 'vbscript:x', 'java\nscript:x', '', null, undefined, 'a b']) assert.equal(safeHref(bad), '', String(bad));
});

test('a row has its label, value with unit, change with arrow, sign and words, and a date for the change', () => {
  const m = rowModel(diesel);
  assert.equal(m.ok, true);
  assert.equal(m.label, 'Diesel');
  assert.equal(m.value.text, '198.58p/l');
  assert.deepEqual(m.change, { arrow: '▼', sign: '−', text: '−1.2p/l', words: 'down 1.2 pence a litre', flat: false });
  assert.equal(m.since.text, '5 Oct 2026');
  assert.deepEqual(m.source, { name: 'DESNZ weekly road fuel prices', href: diesel.sourceHref, retrieved: { iso: '2026-11-08', text: '8 Nov 2026' } });
  assert.deepEqual(m.follows, { name: 'DESNZ diesel', href: diesel.followsHref });
  assert.deepEqual(m.issues, []);
});

test('a rise and a fall are written the same way: only the arrow, the sign and the word differ, and no hook for a colour is left', () => {
  const up = rowModel({ ...diesel, change: 1.2 }), down = rowModel(diesel);
  assert.equal(up.change.arrow, '▲'); assert.equal(up.change.sign, '+'); assert.match(up.change.words, /^up /);
  assert.equal(down.change.arrow, '▼'); assert.equal(down.change.sign, '−'); assert.match(down.change.words, /^down /);
  assert.equal(shape(rowParts(up)), shape(rowParts(down))); // same tags, same attributes, same nesting
  const attrs = n => (typeof n === 'string' ? [] : [...Object.entries(n.attrs).flat(), ...n.kids.flatMap(attrs)]);
  const hooks = [...rowParts(up), ...rowParts(down)].flatMap(attrs).join(' ');
  assert.ok(!/(dir|direction|rise|fall|up|down|positive|negative|good|bad)/i.test(hooks), 'a direction hook in the attributes: ' + hooks);
  assert.ok(!/\[data-(dir|direction|rise|fall|up|down)|\.(up|down|rise|fall)/.test(css), 'the stylesheet singles out a direction');
});

test('no change is "no change", with no arrow and no sign', () => {
  const m = rowModel({ ...diesel, change: 0 });
  assert.equal(m.change.flat, true);
  assert.equal(m.change.words, 'no change');
  assert.equal(m.change.arrow, '');
  const html = toHtml(rowParts(m));
  assert.ok(html.includes('<span data-part="change">no change</span>'));
  assert.ok(!/[▲▼]/.test(html));
  assert.equal(rowModel({ ...diesel, change: 0.001, dp: 2 }).change.flat, true); // rounds to nothing at the decimals shown
});

test('a change in another unit than the value keeps its own unit (pct points on a pct series)', () => {
  const m = rowModel({ label: 'New SME loans', value: 6.63, unit: 'pct', change: 0.4, changeUnit: 'pt', since: '2026-05-01' });
  assert.equal(m.change.text, '+0.4 pt');
  assert.equal(m.change.words, 'up 0.4 points');
});

test('a change with no date is withheld, and the row says why', () => {
  const m = rowModel({ ...diesel, since: undefined });
  assert.equal(m.ok, true);
  assert.equal(m.change, null);
  assert.deepEqual(m.issues.filter(i => i.includes('since')), ['change-needs-since']);
  assert.ok(!/1\.2/.test(toHtml(rowParts(m))), 'the undated change was printed');
  assert.deepEqual(rowModel({ ...diesel, since: 'last month' }).issues.slice(0, 2), ['bad-since', 'change-needs-since']);
  const lone = rowModel({ ...diesel, change: undefined });
  assert.equal(lone.since, null); assert.ok(lone.issues.includes('since-needs-change'));
});

test('the source is a name and a retrieval date; missing parts are said, not invented', () => {
  assert.ok(rowModel({ ...diesel, source: '' }).issues.includes('unsourced'));
  assert.ok(rowModel({ ...diesel, retrieved: undefined }).issues.includes('no-retrieved'));
  assert.ok(rowModel({ ...diesel, retrieved: '8/11/26' }).issues.includes('bad-retrieved'));
  const bare = rowModel({ ...diesel, source: undefined, retrieved: undefined, follows: undefined });
  assert.equal(bare.source, null);
  assert.ok(!toHtml(rowParts(bare)).includes('Source'));
  assert.match(text(rowParts(rowModel({ ...diesel, source: undefined })).find(n => n.attrs?.['data-part'] === 'source')), /^Retrieved 8 Nov 2026$/);
  assert.match(text(rowParts(rowModel({ ...diesel, retrieved: undefined })).find(n => n.attrs?.['data-part'] === 'source')), /^Source: DESNZ weekly road fuel prices$/);
});

test('follows is a link, or the honest absence, or nothing', () => {
  const f = rowParts(rowModel(diesel)).find(n => n.attrs?.['data-part'] === 'follows');
  assert.equal(toHtml(f), '<span data-part="follows">follows: <a href="https://www.gov.uk/government/statistics/weekly-road-fuel-prices">DESNZ diesel</a></span>');
  const none = rowParts(rowModel({ ...diesel, follows: undefined, followsHref: undefined, noPublicLine: true })).find(n => n.attrs?.['data-part'] === 'follows');
  assert.equal(text(none), NO_PUBLIC_LINE);
  assert.equal(NO_PUBLIC_LINE, 'No public source yet');
  assert.equal(rowParts(rowModel({ ...diesel, follows: undefined })).find(n => n.attrs?.['data-part'] === 'follows'), undefined);
  const both = rowModel({ ...diesel, noPublicLine: true });
  assert.equal(both.follows.name, 'DESNZ diesel');
  assert.ok(both.issues.includes('follows-and-none'));
  const named = rowParts(rowModel({ ...diesel, followsHref: undefined })).find(n => n.attrs?.['data-part'] === 'follows');
  assert.ok(!toHtml(named).includes('<a')); // a name with no link is text
});

test('a link that is not safe to follow is not written', () => {
  const html = toHtml(rowParts(rowModel({ ...diesel, sourceHref: 'javascript:alert(1)', followsHref: 'data:text/html,x' })));
  assert.ok(!html.includes('javascript:') && !html.includes('data:') && !html.includes('<a'));
  assert.ok(html.includes('DESNZ weekly road fuel prices') && html.includes('DESNZ diesel'));
});

test('the value may carry a hand, and only a real one', () => {
  assert.ok(toHtml(rowParts(rowModel({ ...diesel, valueHand: 'printed' }))).includes('<span data-part="value" hand="printed">'));
  assert.ok(toHtml(rowParts(rowModel({ ...diesel, valueHand: 'bold' }))).includes('<span data-part="value">'));
});

test('a unit whose symbol reads badly is read as words; a pound or a percentage is read as it stands', () => {
  const ppl = toHtml(rowParts(rowModel(diesel)));
  assert.ok(ppl.includes('<span aria-hidden="true">198.58p/l</span><span data-vh>198.58 pence a litre</span>'));
  assert.ok(toHtml(rowParts(rowModel({ label: 'x', value: 1250, unit: 'gbp' }))).includes('<span data-part="value">£1,250</span>'));
});

test('bad input is refused with a reason, never printed as NaN or undefined', () => {
  assert.equal(rowModel({ ...diesel, unit: 'usd' }).reason, 'bad-unit');
  assert.equal(rowModel({ ...diesel, label: ' ' }).reason, 'no-label');
  for (const v of [undefined, null, '', 'abc', NaN]) assert.equal(rowModel({ ...diesel, value: v }).reason, 'bad-value');
  assert.equal(rowModel({ ...diesel, change: 'lots' }).reason, 'bad-change');
  assert.equal(rowModel().ok, false);
  for (const d of [diesel, { ...diesel, change: 0 }, { ...diesel, since: undefined }, { ...diesel, follows: undefined, noPublicLine: true }]) {
    assert.ok(!/NaN|undefined|null/.test(toHtml(rowParts(rowModel(d)))));
  }
});

test('the markup a server writes carries the attributes and the text a browser without script will read; text is escaped', () => {
  const html = rowHtml({ ...diesel, label: 'Diesel <i>&</i>', id: 'r1' });
  assert.match(html, /^<sg-series-row label="Diesel &lt;i&gt;&amp;&lt;\/i&gt;" value="198.58" unit="ppl" change="-1.2" since="2026-10-05" source="DESNZ weekly road fuel prices"/);
  assert.match(html, / id="r1">/);
  assert.ok(html.includes('<span data-part="label">Diesel &lt;i&gt;&amp;&lt;/i&gt;</span>'));
  assert.ok(!html.includes('<i>'));
  assert.ok(rowHtml({ label: 'x', value: 5, unit: 'gbp', noPublicLine: true }).includes(' no-public-line'));
  assert.equal(rowHtml({ label: '', value: 5, unit: 'gbp' }), '<sg-series-row value="5" unit="gbp"></sg-series-row>');
});

test('the stylesheet sets tabular numerals and gives a rise and a fall one colour and one size', () => {
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
  assert.ok(/\[data-part="change"\]/.test(css));
  assert.ok(!/\[data-part="arrow"\][^{]*\{[^}]*(color|font-size)/.test(css), 'the arrow has its own colour or size');
});
