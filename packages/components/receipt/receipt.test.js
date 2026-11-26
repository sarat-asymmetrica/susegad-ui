import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MAX, WORDS, amountParts, dateText, isoOf, kindSlug, receiptMarkup, receiptModel, stampText, zoneLabel } from './receipt.core.js';
import { RECEIPTS } from './fixtures/render-demo.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = JSON.parse(readFileSync(join(here, 'fixtures/receipts.json'), 'utf8'));
const credits = () => structuredClone(fixtures.credits);
const deletion = () => structuredClone(fixtures.deletion);
const list = d => receiptMarkup(receiptModel(d));

// ── no colour, sign or class tells a gain from a spend: the word does ──
//
// audit() reads finished markup the way the browser check reads the page. Two entries that differ only in their kind must give
// markup that differs only in the kind word and its data-kind hook. It also refuses any inline style, any colour word or
// class that names a direction (credit, debit, positive, negative, gain, loss, in, out, up, down), and any sign in front of an amount.
// The tests run it on real markup (it must find nothing) and on markup with each fault planted (it must find each one).
const DIRECTION = /\b(credit|debit|positive|negative|gain|loss|green|red|up|down|plus|minus|add|spend)\b/i;
function audit(html) {
  const bad = [];
  if (/\sstyle=/.test(html)) bad.push('an inline style');
  if (/\scolou?r=|<font\b/i.test(html)) bad.push('a colour attribute');
  for (const m of html.matchAll(/\sclass="([^"]*)"/g)) if (DIRECTION.test(m[1])) bad.push(`a class that names a direction: ${m[1]}`);
  for (const m of html.matchAll(/<span class="sg-rc-n">([^<]*)<\/span>/g)) if (/^[+\-−–]/.test(m[1])) bad.push(`a sign before the amount: ${m[1]}`);
  if (/<(svg|img|canvas|i|b|em|strong)\b/.test(html)) bad.push('an icon or emphasis');
  return bad;
}
/** Two lines that differ only in their kind: the markup, with the kind's word and hook set to one value, must be the same. */
function sameButTheWord(a, b) {
  const row = k => list({ balance: 5, unit: 'credits', entries: [{ at: '2026-11-09T09:00:00', kind: k, amount: 3, note: 'Reading a message' }] })
    .replace(new RegExp(`data-kind="${kindSlug(k)}"`), 'data-kind="X"').replace(new RegExp(`>${k[0].toUpperCase()}${k.slice(1)}<`), '>X<');
  return row(a) === row(b);
}

test('the real markup has no colour, no sign and no class that tells one kind from another', () => {
  for (const key of ['credits', 'bakery']) assert.deepEqual(audit(list(fixtures[key])), []);
  assert.ok(sameButTheWord('granted', 'used'), 'a granted line and a used line differ in more than the word');
  assert.ok(sameButTheWord('bought', 'granted'));
});
test('the audit can fail: each planted fault is found', () => {
  const html = list(credits());
  const planted = {
    style: html.replace('<li data-kind="used">', '<li data-kind="used" style="color:#b00">'),
    class: html.replace('<li data-kind="bought">', '<li data-kind="bought" class="sg-rc-credit">'),
    sign: html.replace('<span class="sg-rc-n">50</span>', '<span class="sg-rc-n">+50</span>'),
    minus: html.replace('<span class="sg-rc-n">3</span>', '<span class="sg-rc-n">−3</span>'),
    icon: html.replace('<span class="sg-rc-kind">Used</span>', '<span class="sg-rc-kind"><svg></svg>Used</span>'),
  };
  for (const [name, h] of Object.entries(planted)) { assert.notEqual(h, html, `${name}: the plant did not apply`); assert.ok(audit(h).length, `${name} was not found`); }
  // and a kind that differs in more than its word is caught by the pair test
  const row = k => list({ balance: 5, entries: [{ at: '2026-11-09T09:00:00', kind: k, amount: 3 }] });
  assert.notEqual(row('used').replace('data-kind="used"', '').replace('>Used<', '>X<').replace('<li ', '<li class="out" '), row('granted').replace('data-kind="granted"', '').replace('>Granted<', '>X<'));
});

// ── the list ──
test('the list reads in the order the consumer gave: a heading sentence, then one item for each entry, as an ordered list', () => {
  const m = receiptModel(credits());
  assert.equal(m.ok, true);
  assert.equal(m.layout, 'list');
  assert.deepEqual(m.entries.map(e => e.date), ['9 November 2026', '8 November 2026', '7 November 2026', '3 November 2026', '14 September 2026']);
  const html = receiptMarkup(m);
  assert.match(html, /^<p class="sg-rc-balance">/);
  assert.equal((html.match(/<ol\b/g) ?? []).length, 1);
  assert.equal((html.match(/<li\b/g) ?? []).length, 5);
  assert.deepEqual([...html.matchAll(/datetime="([^"]+)"/g)].map(x => x[1]), ['2026-11-09', '2026-11-08', '2026-11-07', '2026-11-03', '2026-09-14']);
  // within a line: date, kind, amount, unit, note, in that order
  const line = html.match(/<li\b[\s\S]*?<\/li>/)[0];
  const at = ['sg-rc-date', 'sg-rc-kind', 'sg-rc-n', 'sg-rc-unit', 'sg-rc-note'].map(c => line.indexOf(c));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.ok(!at.includes(-1));
});
test('the balance is a sentence with the figure inside it', () => {
  const html = list(credits());
  assert.match(html, /<p class="sg-rc-balance">Balance: <span class="sg-rc-figure">186<\/span> credits<\/p>/);
  assert.match(list({ balance: 1, unit: { one: 'credit', other: 'credits' }, entries: [] }), /<span class="sg-rc-figure">1<\/span> credit<\/p>/);
  assert.match(list({ balance: 184250, currency: '₹', entries: [] }), /Balance: <span class="sg-rc-figure">₹1,84,250<\/span><\/p>/);
  assert.match(list({ balance: 5, words: { balance: 'You hold {balance} in all.' }, entries: [] }), /^<p class="sg-rc-balance">You hold <span class="sg-rc-figure">5<\/span> in all\.<\/p>/);
});
test('the kind is a word, written as the consumer gave it with a capital', () => {
  const m = receiptModel(credits());
  assert.deepEqual(m.entries.map(e => e.kind), ['Used', 'Used', 'Used', 'Bought', 'Granted']);
  assert.deepEqual(m.entries.map(e => e.slug), ['used', 'used', 'used', 'bought', 'granted']);
  assert.equal(kindSlug('Given by post'), 'given-by-post');
  assert.equal(receiptModel({ balance: 1, entries: [{ at: '2026-01-01', kind: 'refunded', amount: 1 }] }).entries[0].kind, 'Refunded');
});
test('amounts: counts grouped the Indian way, a unit that agrees with the number, money when asked, and never a sign', () => {
  assert.deepEqual(amountParts(1, { unit: { one: 'credit', other: 'credits' } }), { n: '1', unit: 'credit' });
  assert.deepEqual(amountParts(2, { unit: { one: 'credit', other: 'credits' } }), { n: '2', unit: 'credits' });
  assert.deepEqual(amountParts(0, { unit: { one: 'credit', other: 'credits' } }), { n: '0', unit: 'credits' });
  assert.deepEqual(amountParts(1234567, { unit: 'points' }), { n: '12,34,567', unit: 'points' });
  assert.deepEqual(amountParts(1250, { currency: '₹' }), { n: '₹1,250', unit: '' });
  assert.deepEqual(amountParts(48250, { currency: '$' }), { n: '$48,250', unit: '' });
  assert.deepEqual(amountParts(NaN), { n: '', unit: '' });
  const bad = receiptModel({ balance: 1, entries: [{ at: '2026-01-01', kind: 'used', amount: -3 }] });
  assert.deepEqual([bad.ok, bad.reason], [false, 'bad-amount']);
});
test('nothing is computed: no running balance, no total, and every number is one the consumer gave', () => {
  const nums = html => [...html.matchAll(/>([\d,.]+)</g)].map(x => x[1]).sort();
  const input = credits();
  const want = [...new Set([String(input.balance), ...input.entries.map(e => String(e.amount))])].sort();
  const got = [...new Set(nums(list(input)).filter(n => !/^\d{4}$/.test(n)))].sort();
  assert.deepEqual(got, want);
  assert.ok(!/<(tfoot|table|meter|progress)\b/.test(list(input)));
});
test('an empty list says so in one line and has no empty list', () => {
  const html = list({ balance: 0, unit: 'credits', entries: [] });
  assert.match(html, /<p class="sg-rc-empty">No entries yet\.<\/p>$/);
  assert.ok(!/<ol/.test(html));
});
test('the label names the list and is never drawn', () => {
  assert.match(list(credits()), /<ol class="sg-rc-list" aria-label="Credits, newest first">/);
  assert.match(list({ balance: 1, entries: [{ at: '2026-01-01', kind: 'used', amount: 1 }] }), /<ol class="sg-rc-list">/);
});

// ── time and its zone ──
test('a date is the day in the stated zone, and a time carries its zone in words', () => {
  const at = Date.UTC(2026, 10, 9, 23, 30, 5); // 23:30:05 UTC on 9 November
  assert.equal(dateText(at, 'UTC'), '9 November 2026');
  assert.equal(dateText(at, 'Asia/Kolkata'), '10 November 2026');
  assert.equal(stampText(at, 'UTC'), 'Monday 9 November 2026, 23:30:05 UTC');
  assert.equal(stampText(at, 'Asia/Kolkata'), 'Tuesday 10 November 2026, 05:00:05 UTC+05:30');
  assert.equal(stampText(at, 'America/Los_Angeles'), 'Monday 9 November 2026, 15:30:05 UTC-08:00');
  assert.equal(zoneLabel(Date.UTC(2026, 6, 1), 'Europe/London'), 'UTC+01:00');
  assert.equal(isoOf(at, 'Asia/Kolkata', { time: true }), '2026-11-10T05:00:05+05:30');
  assert.equal(isoOf(at, 'UTC'), '2026-11-09');
});
test('a time with no offset is read in the stated zone, and with one the offset wins', () => {
  const a = receiptModel({ layout: 'single', at: '2026-11-09T08:31:07', timeZone: 'Asia/Kolkata', items: [{ label: 'Deleted', value: 'x' }] });
  const b = receiptModel({ layout: 'single', at: '2026-11-09T08:31:07+05:30', timeZone: 'UTC', items: [{ label: 'Deleted', value: 'x' }] });
  assert.equal(a.when.text, 'Monday 9 November 2026, 08:31:07 UTC+05:30');
  assert.equal(b.when.text, 'Monday 9 November 2026, 03:01:07 UTC');
  assert.equal(receiptModel({ layout: 'single', at: '2026-11-09T08:31:07', items: [{ label: 'a', value: 'b' }] }).when.text, 'Monday 9 November 2026, 08:31:07 UTC');
});
test('the reader\'s own zone never changes what is written', () => {
  const was = process.env.TZ;
  const read = () => receiptMarkup(receiptModel(deletion()));
  const a = read();
  process.env.TZ = 'Pacific/Auckland';
  const b = read();
  process.env.TZ = was;
  assert.equal(a, b);
});

// ── the single receipt ──
test('a single receipt shows when it happened, with its zone, and what it covered', () => {
  const m = receiptModel(deletion());
  assert.equal(m.ok, true);
  assert.equal(m.layout, 'single');
  const html = receiptMarkup(m);
  assert.match(html, /<p class="sg-rc-title">Receipt for a deletion<\/p>/);
  assert.match(html, /<dt>Date &amp; time<\/dt><dd><time datetime="2026-11-09T08:31:07\+00:00">Monday 9 November 2026, 08:31:07 UTC<\/time><\/dd>/);
  assert.equal((html.match(/<dt>/g) ?? []).length, 4);
  assert.match(html, /<dt>Deleted<\/dt><dd>Entries dated March 2026: 6 entries, 2 photos and 9 messages<\/dd>/);
  assert.deepEqual(audit(html), []);
  assert.ok(m.words.title === WORDS.title && receiptMarkup(receiptModel({ ...deletion(), title: undefined })).includes('>Receipt<'));
});

// ── refused, not cut ──
test('refusals each give a reason, and nothing is drawn', () => {
  const ok = credits();
  const cases = {
    'no-data': [null, 'no-data'], 'array': [[], 'no-data'],
    'bad-zone': [{ ...ok, timeZone: 'Mars/Olympus' }, 'bad-zone'],
    'bad-balance': [{ ...ok, balance: '186' }, 'bad-balance'],
    'bad-entries': [{ ...ok, entries: 'x' }, 'bad-entries'],
    'too-many-entries': [{ ...ok, entries: Array.from({ length: MAX.entries + 1 }, () => ok.entries[0]) }, 'too-many-entries'],
    'bad-entry': [{ ...ok, entries: [null] }, 'bad-entry'],
    'bad-date': [{ ...ok, entries: [{ ...ok.entries[0], at: '30 Feb' }] }, 'bad-date'],
    'bad-date-number': [{ ...ok, entries: [{ ...ok.entries[0], at: NaN }] }, 'bad-date'],
    'bad-kind': [{ ...ok, entries: [{ ...ok.entries[0], kind: '' }] }, 'bad-kind'],
    'bad-amount': [{ ...ok, entries: [{ ...ok.entries[0], amount: '3' }] }, 'bad-amount'],
    'bad-note': [{ ...ok, entries: [{ ...ok.entries[0], note: 'x'.repeat(MAX.note + 1) }] }, 'bad-note'],
    'bad-unit': [{ ...ok, unit: { one: 'credit' } }, 'bad-unit'],
    'bad-currency': [{ ...ok, currency: 'x'.repeat(20) }, 'bad-currency'],
    'too-long': [{ ...ok, label: 'x'.repeat(MAX.label + 1) }, 'too-long'],
    'bad-word': [{ ...ok, words: { balance: 'no figure here' } }, 'bad-word'],
    'bad-word-key': [{ ...ok, words: { cheer: 'hooray' } }, 'bad-word'],
    'bad-layout': [{ ...ok, layout: 'grid' }, 'bad-layout'],
    'single-date': [{ ...deletion(), at: 'yesterday' }, 'bad-date'],
    'single-items': [{ ...deletion(), items: [] }, 'bad-items'],
    'single-item': [{ ...deletion(), items: [{ label: 'x' }] }, 'bad-items'],
    'single-title': [{ ...deletion(), title: 'x'.repeat(MAX.title + 1) }, 'bad-title'],
  };
  for (const [name, [d, reason]] of Object.entries(cases)) {
    const m = receiptModel(d);
    assert.deepEqual([name, m.ok, m.reason], [name, false, reason]);
    assert.equal(receiptMarkup(m), '');
  }
});
test('markup in the words is escaped, and control characters are dropped', () => {
  const html = list({ balance: 1, label: 'A "label" <b>', entries: [{ at: '2026-01-01', kind: 'used', amount: 1, note: '<img src=x onerror=1>\u0007 & more' }] });
  assert.ok(!/<img/.test(html) && !/<b>/.test(html) && !/\u0007/.test(html));
  assert.match(html, /&lt;img src=x onerror=1&gt; &amp; more/);
});
test('the default words are plain: no exclamation mark, no reassurance by negation, and the figure\'s place is marked', () => {
  for (const [k, v] of Object.entries(WORDS)) assert.ok(!/!/.test(v) && !/\b(don't|do not|no need|never|nothing to worry|not to worry)\b/i.test(v), `${k}: ${v}`);
  assert.equal(WORDS.balance.split('{balance}').length, 2);
});

// ── the demo page holds the markup a server writes ──
test('demo.html holds exactly the markup the core writes for each fixture', () => {
  const demo = readFileSync(join(here, 'demo.html'), 'utf8');
  for (const [name, markup] of Object.entries(RECEIPTS)) assert.ok(demo.includes(`<!--rc:${name}-->${markup}<!--/rc:${name}-->`), `demo.html is out of date for ${name}: run fixtures/render-demo.mjs`);
});
