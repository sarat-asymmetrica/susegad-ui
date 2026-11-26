import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MAX, MONTHS, cellText, gridModel, gridMarkup } from './month-grid.core.js';

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = JSON.parse(readFileSync(join(here, 'fixtures/grids.json'), 'utf8'));
const studio = () => structuredClone(fixtures.studio);

// ── what a grid may show: the input's own numbers, and nothing computed from them ──
//
// audit() reads finished markup the way the browser check reads the page: every table cell, by its place. It finds a number that
// is not one of the input's (a total, an average, a difference), a row or column the input did not have, a footer, a graphic,
// and any text in the body of the table other than the year, a number or a blank. The tests below run it on the real markup
// (it must find nothing) and on markup with a fault planted in it (it must find each fault: a check that cannot fail proves nothing).
const cells = (html, tag) => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'g'))].map(m => m[1].replace(/<[^>]*>/g, '').trim());
const NUMBER = /^-?[\d,]+(\.\d+)?$/;
function audit(html, input) {
  const bad = [];
  const rows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(m => m[1]);
  const body = html.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? '';
  const bodyRows = [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(m => m[1]);
  if (/<tfoot/.test(html)) bad.push('a footer row');
  if (/<(svg|canvas|img|polyline|path|meter|progress)\b/.test(html)) bad.push('a graphic');
  if (rows.length !== input.years.length + 1) bad.push(`${rows.length - 1} body rows for ${input.years.length} years`);
  const head = rows[0] ? cells(rows[0], 'th') : [];
  if (head.length !== 13) bad.push(`${head.length} header cells, not 13`);
  const want = [], got = [];
  input.years.forEach((y, i) => {
    for (let m = 0; m < 12; m++) if (y.months[m] !== null && y.months[m] !== undefined) want.push(cellText(y.months[m]));
    const r = bodyRows[i] ?? '';
    const th = cells(r, 'th'), td = cells(r, 'td');
    if (th.length !== 1 || th[0] !== String(y.year)) bad.push(`row ${i}: row header ${JSON.stringify(th)}`);
    if (td.length !== 12) bad.push(`row ${i}: ${td.length} cells, not 12`);
    for (const t of td) if (!NUMBER.test(t) && t !== 'No figure') bad.push(`row ${i}: text "${t}" in a cell`);
    got.push(...td.filter(t => NUMBER.test(t)));
  });
  const a = [...want].sort().join('|'), b = [...got].sort().join('|');
  if (a !== b) bad.push(`numbers shown (${[...got].sort().join(' ')}) are not the input's (${[...want].sort().join(' ')})`);
  return bad;
}

test('audit reads real markup and finds nothing computed', () => {
  for (const [name, input] of Object.entries(fixtures)) {
    const m = gridModel(input);
    assert.ok(m.ok, name);
    assert.deepEqual(audit(gridMarkup(m), input), [], name);
  }
});

test('no computed value is rendered: no total, average, difference, footer or graphic, in the markup the model writes', () => {
  const input = studio();
  const html = gridMarkup(gridModel(input));
  const sums = input.years.map(y => y.months.reduce((s, v) => s + (v ?? 0), 0));
  const all = input.years.flatMap(y => y.months.filter(v => v !== null));
  const known = new Set(all.map(String));
  // the derived figures that would be new on this page: each row's total, the grand total, the mean, the range
  const derived = [...sums, sums.reduce((a, b) => a + b, 0), all.reduce((a, b) => a + b, 0) / all.length, Math.max(...all) - Math.min(...all)];
  const fresh = derived.map(v => String(Math.round(v * 10) / 10)).filter(v => !known.has(v));
  assert.ok(fresh.length >= 3, 'the fixture is chosen so that its sums are not already cells: ' + fresh);
  const text = cells(html, 'td').join(' ');
  for (const v of fresh) assert.ok(!new RegExp(`(^|\\s)${v.replace('.', '\\.')}(\\s|$)`).test(text), `derived value ${v} appears`);
  assert.deepEqual(audit(html, input), []);
  assert.ok(!/<tfoot|<svg|<canvas/.test(html), 'no footer or graphic');
});

test('audit can fail: a planted total, average, footer, extra column or note is each found', () => {
  const input = studio();
  const html = gridMarkup(gridModel(input));
  const plants = {
    'a total cell on each row': html.replace(/<\/tr>/g, (m, off) => (off > html.indexOf('<tbody>') ? '<td>99</td></tr>' : m)),
    'a total row': html.replace('</tbody>', '<tr><th scope="row">Total</th>' + '<td>6</td>'.repeat(12) + '</tr></tbody>'),
    'a footer': html.replace('</tbody>', '</tbody><tfoot><tr><td>Total</td></tr></tfoot>'),
    'an average in the text': html.replace('<td>1</td>', '<td>1 (avg 3.4)</td>'),
    'a trend line': html.replace('</table>', '<svg><polyline points="0,0 1,1"/></svg></table>'),
    'a changed figure': html.replace('<td>8</td>', '<td>9</td>'),
  };
  for (const [what, bad] of Object.entries(plants)) {
    assert.notEqual(bad, html, what + ': the plant changed nothing');
    assert.ok(audit(bad, input).length > 0, what + ' went unseen');
  }
});

// ── the model ──
test('a grid of years and months is checked and written as a real table with row and column headers', () => {
  const m = gridModel(studio());
  assert.equal(m.ok, true);
  assert.equal(m.rows.length, 3);
  assert.equal(m.rows[2].cells[10], null);
  const html = gridMarkup(m);
  assert.equal((html.match(/<th scope="col"/g) ?? []).length, 13);
  assert.equal((html.match(/<th scope="row">/g) ?? []).length, 3);
  assert.equal((html.match(/<td/g) ?? []).length, 36);
});

test('each month header is the full name for assistive technology and the short forms marked aria-hidden, never abbr or aria-label', () => {
  const html = gridMarkup(gridModel(studio()));
  for (const [i, name] of MONTHS.entries()) {
    assert.ok(html.includes(`<th scope="col"><span class="sg-vh">${name}</span><span aria-hidden="true" class="sg-mg-3">${name.slice(0, 3)}</span><span aria-hidden="true" class="sg-mg-1">${name[0]}</span></th>`), `${i}: ${name}`);
  }
  assert.ok(!/<abbr|aria-label|title=/.test(html));
  assert.equal(MONTHS.map(n => n[0]).join(''), 'JFMAMJJASOND');
});

test('a null is a blank cell that says so to a screen reader and shows nothing; a zero is a zero', () => {
  const html = gridMarkup(gridModel(fixtures.bakery));
  assert.equal((html.match(/class="sg-mg-blank"><span class="sg-vh">No figure<\/span><\/td>/g) ?? []).length, 7);
  assert.ok(html.includes('<td>0</td>'));
});

test('numbers are written the Indian way', () => {
  assert.equal(cellText(1250), '1,250');
  assert.equal(cellText(12500), '12,500');
  assert.equal(cellText(1234567), '12,34,567');
  assert.equal(cellText(0), '0');
});

test('there is no default caption: a label gives a visually hidden caption, no label gives none', () => {
  assert.ok(!/<caption/.test(gridMarkup(gridModel(fixtures.bakery))));
  const html = gridMarkup(gridModel(studio()));
  assert.ok(html.startsWith('<table><caption class="sg-vh">Studio bookings by month, 2024 to 2026</caption>'));
});

test('a short year fills out with blanks; the words in the data are escaped', () => {
  const m = gridModel({ label: '<b>x</b>', years: [{ year: 2026, months: [1, 2, 3] }] });
  assert.equal(m.ok, true);
  assert.equal(m.rows[0].cells.length, 12);
  assert.equal(m.rows[0].cells[3], null);
  assert.ok(!/<b>/.test(gridMarkup(m)));
});

test('the consumer may name the months, the blank and the year column', () => {
  const names = ['Januar', 'Februar', 'Marts', 'April', 'Maj', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'December'];
  const html = gridMarkup(gridModel({ years: [{ year: 2026, months: [1, null] }], names, yearLabel: 'År', blank: 'Ingen' }));
  assert.ok(html.includes('<span class="sg-vh">Marts</span><span aria-hidden="true" class="sg-mg-3">Mar</span><span aria-hidden="true" class="sg-mg-1">M</span>'));
  assert.ok(html.includes('<span class="sg-vh">År</span>'));
  assert.ok(html.includes('<span class="sg-vh">Ingen</span>'));
});

test('refused: no years, too many, a bad year, a month list too long, a cell that is not a number, a repeated year, a long label, odd names', () => {
  const r = d => gridModel(d).reason;
  assert.equal(r(null), 'no-years');
  assert.equal(r({ years: [] }), 'no-years');
  assert.equal(r({ years: Array.from({ length: MAX.years + 1 }, (_, i) => ({ year: 2000 + i, months: [] })) }), 'too-many-years');
  assert.equal(r({ years: [{ year: 'soon', months: [] }] }), 'bad-year');
  assert.equal(r({ years: [{ year: 2026, months: new Array(13).fill(1) }] }), 'bad-months');
  assert.equal(r({ years: [{ year: 2026, months: ['3'] }] }), 'bad-cell');
  assert.equal(r({ years: [{ year: 2026, months: [NaN] }] }), 'bad-cell');
  assert.equal(r({ years: [{ year: 2026, months: [Infinity] }] }), 'bad-cell');
  assert.equal(r({ years: [{ year: 2026, months: [1] }, { year: 2026, months: [2] }] }), 'bad-year');
  assert.equal(r({ years: [{ year: 2026, months: [1] }], label: 'x'.repeat(MAX.label + 1) }), 'too-long');
  assert.equal(r({ years: [{ year: 2026, months: [1] }], names: ['a'] }), 'bad-names');
  assert.equal(gridMarkup(gridModel(null)), '');
});

test('the demo page holds the markup the model writes, so it reads the same with scripts off', () => {
  const demo = readFileSync(join(here, 'demo.html'), 'utf8');
  for (const [name, input] of Object.entries(fixtures)) {
    const html = gridMarkup(gridModel(input));
    assert.ok(demo.includes(`<!--grid:${name}-->${html}<!--/grid:${name}-->`), `demo.html is out of date for ${name}: run node packages/components/month-grid/fixtures/render-demo.mjs`);
  }
});
