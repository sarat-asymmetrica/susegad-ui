import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  STRINGS, MAX, dayOf, keyOf, safeHref, noticeModel, arrange, summary, announcement, createArrivals, slipMarkup, trayMarkup,
} from './notice.core.js';
import { palettes, roleHex, contrast, themes, toRgb } from '../../tokens/tokens.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = f => readFileSync(join(here, f), 'utf8');
const css = read('notice.css');
const fixture = JSON.parse(read('fixtures/notices.json'));
const arriving = JSON.parse(read('fixtures/arriving.json'));
const good = (over = {}) => ({
  id: 'n1', issued: '2026-11-09', inForceFrom: '2026-11-24', title: 'Checkout is at 11 am', body: 'Guests check out by 11 am from 24 November.',
  source: { name: 'House rules', date: '2026-11-01', url: 'https://example.com/rules' }, why: ['Your stay runs to 28 Nov.'], status: 'live', ...over,
});

// ── dates, through core's intl, in en-GB ──
test('a date is a real ISO day or time; it reads as "9 Nov 2026" whatever the machine zone', () => {
  assert.equal(dayOf('2026-11-09').text, '9 Nov 2026');
  assert.equal(dayOf('2026-11-09').iso, '2026-11-09');
  assert.equal(dayOf('2026-02-30'), null);
  assert.equal(dayOf('soon'), null);
  assert.equal(dayOf(20261109), null, 'a number is never a date');
  assert.equal(dayOf('20261109'), null);
  assert.equal(dayOf(''), null);
  assert.equal(dayOf(undefined), null);
});
test('a time is read in the zone given: the same instant is two different days', () => {
  assert.equal(dayOf('2026-11-04T23:30:00Z', 'UTC').text, '4 Nov 2026');
  assert.equal(dayOf('2026-11-04T23:30:00Z', 'Asia/Kolkata').text, '5 Nov 2026');
  assert.equal(dayOf('2026-11-04', 'Asia/Kolkata').text, '4 Nov 2026', 'a plain day is the same day in every zone');
  assert.equal(dayOf('2026-11-04', 'Not/AZone'), null, 'an unknown zone is no date, not a throw');
});

// ── one notice ──
test('a complete notice is checked and dated: issued, in force from, source with its date, the reasons', () => {
  const m = noticeModel(good());
  assert.equal(m.ok, true);
  const v = m.view;
  assert.equal(v.issued.text, '9 Nov 2026');
  assert.equal(v.inForce.text, '24 Nov 2026');
  assert.equal(v.source.date.text, '1 Nov 2026');
  assert.equal(v.source.href, 'https://example.com/rules');
  assert.deepEqual(v.why, ['Your stay runs to 28 Nov.']);
  assert.equal(v.status, 'live');
  assert.equal(v.isCorrection, false);
});
test('every required field is named when it is missing, and a notice with a gap is refused', () => {
  const need = { title: n => delete n.title, body: n => delete n.body, issued: n => delete n.issued, 'source.name': n => delete n.source.name, 'source.date': n => delete n.source.date, why: n => { n.why = []; }, status: n => delete n.status };
  for (const [field, cut] of Object.entries(need)) {
    const n = good(); n.source = { ...n.source }; cut(n);
    const m = noticeModel(n);
    assert.equal(m.ok, false, field);
    assert.equal(m.reason, 'incomplete');
    assert.deepEqual(m.problems.map(p => p.field), [field], field);
    assert.equal(m.view, null);
  }
  assert.equal(noticeModel(undefined).ok, false);
  assert.equal(noticeModel('a string').ok, false);
  assert.equal(noticeModel(good({ why: ['', '   '] })).ok, false, 'blank reasons are no reason');
  assert.equal(noticeModel(good({ title: '   ' })).ok, false);
});
test('a date that is not a date, an unknown status and a bad in-force date are refused, and named', () => {
  assert.deepEqual(noticeModel(good({ issued: 'yesterday' })).problems, [{ field: 'issued', why: 'bad' }]);
  assert.deepEqual(noticeModel(good({ inForceFrom: '2026-13-01' })).problems, [{ field: 'inForceFrom', why: 'bad' }]);
  assert.deepEqual(noticeModel(good({ status: 'archived' })).problems, [{ field: 'status', why: 'bad' }]);
  assert.deepEqual(noticeModel(good({ withdrawnAt: 'x' })).problems, [{ field: 'withdrawnAt', why: 'bad' }]);
  assert.equal(noticeModel(good({ inForceFrom: undefined })).ok, true, 'in force from is optional');
  assert.equal(noticeModel(good({ inForceFrom: undefined })).view.inForce, null);
});
test('a field that is too long is refused, never cut short', () => {
  const m = noticeModel(good({ body: 'x'.repeat(MAX.body + 1) }));
  assert.equal(m.ok, false);
  assert.equal(m.reason, 'too-long');
  assert.deepEqual(m.problems, [{ field: 'body', why: 'long' }]);
  assert.equal(noticeModel(good({ body: 'x'.repeat(MAX.body) })).ok, true);
  assert.equal(noticeModel(good({ why: Array(MAX.whyItems + 1).fill('A reason.') })).reason, 'too-long');
  assert.equal(noticeModel(good({ title: 'y'.repeat(MAX.title + 1), body: '' })).reason, 'incomplete', 'a missing field outranks a long one');
});
test('a withdrawn slip carries no in-force date; the ruled note belongs to a correction only', () => {
  assert.equal(noticeModel(good({ status: 'withdrawn' })).view.inForce, null);
  assert.equal(noticeModel(good({ correctionNote: 'It said 10 am.' })).view.note, '', 'a note on a slip that corrects nothing is not drawn');
  const c = noticeModel(good({ correctionOf: 'n0', correctionNote: ' It said 10 am. ' }));
  assert.equal(c.view.isCorrection, true);
  assert.equal(c.view.note, 'It said 10 am.');
});
test('an unsafe source address is dropped and the name stays as text', () => {
  assert.equal(safeHref('javascript:alert(1)'), '');
  assert.equal(safeHref('//evil.example/x'), '');
  assert.equal(safeHref('https://example.com/a'), 'https://example.com/a');
  const m = noticeModel(good({ source: { name: 'House rules', date: '2026-11-01', url: 'javascript:alert(1)' } }));
  assert.equal(m.view.source.href, '');
  assert.ok(!slipMarkup(m).includes('javascript:'));
});
test('the key is the id, or the day and title; a status change never changes it', () => {
  assert.equal(noticeModel(good()).key, 'id:n1');
  assert.equal(noticeModel(good({ id: undefined })).key, 'k:2026-11-09|Checkout is at 11 am');
  assert.equal(noticeModel(good({ status: 'withdrawn' })).key, noticeModel(good()).key);
  assert.equal(keyOf('', '2026-11-09', 'T'), 'k:2026-11-09|T');
});

// ── the tray: ordered, a withdrawn slip beneath its correction ──
const ids = a => a.flat.map(m => m.view.id);
test('the fixture tray: newest first, and the withdrawn slip directly beneath the correction that replaces it', () => {
  const a = arrange(fixture);
  assert.deepEqual(ids(a), ['ntc_checkout_2', 'ntc_checkout_1', 'ntc_water', 'ntc_ferry']);
  assert.deepEqual(a.rows.map(r => r.length), [2, 1, 1]);
  assert.equal(a.invalid.length, 0);
});
test('the withdrawn slip is beneath its correction whatever order the data arrives in, and whichever side names the link', () => {
  const [water, ferry, c2, c1] = fixture;
  for (const order of [[c1, c2, water, ferry], [c1, ferry, c2, water], [ferry, c1, water, c2]]) {
    assert.deepEqual(ids(arrange(order)), ['ntc_checkout_2', 'ntc_checkout_1', 'ntc_water', 'ntc_ferry'], order.map(n => n.id).join());
  }
  const onlyFromTheCorrection = { ...c1 }; delete onlyFromTheCorrection.correctedBy;
  assert.deepEqual(ids(arrange([onlyFromTheCorrection, c2])), ['ntc_checkout_2', 'ntc_checkout_1']);
  const onlyFromTheSlip = { ...c2 }; delete onlyFromTheSlip.correctionOf;
  assert.deepEqual(ids(arrange([c1, onlyFromTheSlip])), ['ntc_checkout_2', 'ntc_checkout_1']);
});
test('a withdrawn slip issued after other slips still sits under its correction, not in date order', () => {
  const late = good({ id: 'w', status: 'withdrawn', correctedBy: 'c', issued: '2026-11-08', title: 'Old' });
  const cor = good({ id: 'c', correctionOf: 'w', issued: '2026-11-02', title: 'New', correctionNote: 'It was wrong.' });
  const between = good({ id: 'b', issued: '2026-11-05', title: 'Between' });
  assert.deepEqual(ids(arrange([late, between, cor])), ['b', 'c', 'w']);
});
test('a chain of corrections goes down in order: the latest, what it replaced, what that replaced', () => {
  const a = good({ id: 'a', issued: '2026-11-01', status: 'withdrawn', title: 'A' });
  const b = good({ id: 'b', issued: '2026-11-02', status: 'withdrawn', correctionOf: 'a', title: 'B', correctionNote: 'A was wrong.' });
  const c = good({ id: 'c', issued: '2026-11-03', correctionOf: 'b', title: 'C', correctionNote: 'B was wrong.' });
  const t = arrange([a, c, b]);
  assert.deepEqual(ids(t), ['c', 'b', 'a']);
  assert.deepEqual(t.rows.map(r => r.length), [3]);
});
test('a withdrawn slip whose correction is not in the list keeps its own place by date, full model, never dropped', () => {
  const w = good({ id: 'w', status: 'withdrawn', correctedBy: 'gone', issued: '2026-11-03', title: 'Old' });
  const t = arrange([good({ id: 'x', issued: '2026-11-01', title: 'X' }), w, good({ id: 'y', issued: '2026-11-08', title: 'Y' })]);
  assert.deepEqual(ids(t), ['y', 'w', 'x']);
  assert.equal(t.flat[1].view.replacedBy, null);
});
test('a link that points at a live slip, at itself or round in a circle drops nothing', () => {
  const live = good({ id: 'l', issued: '2026-11-01' });
  const odd = good({ id: 'o', issued: '2026-11-02', correctionOf: 'l', correctionNote: 'x' });
  assert.deepEqual(ids(arrange([live, odd])).sort(), ['l', 'o'], 'a correction of a live slip pairs nothing');
  const self = good({ id: 's', status: 'withdrawn', correctionOf: 's', correctedBy: 's' });
  assert.deepEqual(ids(arrange([self])), ['s']);
  const p = good({ id: 'p', issued: '2026-11-01', status: 'withdrawn', correctionOf: 'q', correctedBy: 'q', title: 'P' });
  const q = good({ id: 'q', issued: '2026-11-02', status: 'withdrawn', correctionOf: 'p', correctedBy: 'p', title: 'Q' });
  assert.deepEqual(ids(arrange([p, q])).sort(), ['p', 'q']);
});
test('what a withdrawn slip was withdrawn on is its own date, or else the day its correction was issued', () => {
  const [, , c2, c1] = fixture;
  const t = arrange([c1, c2]);
  assert.equal(t.flat[1].view.withdrawnOn.text, '9 Nov 2026');
  assert.equal(t.flat[1].view.replacedBy, t.flat[0].key);
  assert.equal(t.flat[0].view.corrects[0].issued.text, '2 Nov 2026');
  assert.equal(arrange([{ ...c1, withdrawnAt: '2026-11-06' }, c2]).flat[1].view.withdrawnOn.text, '6 Nov 2026');
  assert.equal(arrange([c1]).flat[0].view.withdrawnOn, null, 'no correction, no date given: no date is invented');
});
test('equal days keep the order given; an incomplete notice is listed and never dropped silently; a single object is a tray of one', () => {
  const t = arrange([good({ id: 'a', title: 'A' }), good({ id: 'b', title: 'B' }), { title: 'no more' }]);
  assert.deepEqual(ids(t), ['a', 'b']);
  assert.deepEqual(t.invalid.map(i => i.index), [2]);
  assert.equal(arrange(good()).flat.length, 1);
  assert.equal(arrange(null).flat.length, 0);
  assert.equal(arrange(undefined).rows.length, 0);
});

// ── announced once ──
test('the first slips seen are seeded and say nothing; the same slips offered again say nothing', () => {
  const arr = createArrivals();
  const s = arrange(fixture).flat.map(summary);
  arr.seed(s);
  assert.equal(arr.offer(s), '');
  assert.equal(arr.offer(s), '');
});
test('a slip never seen is one sentence, said once however many times it is offered', () => {
  const arr = createArrivals();
  arr.seed(arrange(arriving.start).flat.map(summary));
  const next = arrange([...arriving.start, arriving.next]).flat.map(summary);
  assert.equal(arr.offer(next), 'New notice: The pool closes for repair on 12 November. In force from 12 Nov 2026.');
  for (let i = 0; i < 5; i++) assert.equal(arr.offer(next), '');
});
test('a correction that lands is a new arrival, told once, naming what it withdraws; the slip it withdraws is not told again', () => {
  const arr = createArrivals();
  arr.seed(arrange(arriving.start).flat.map(summary));
  const wrong = { ...arriving.start[0], status: 'withdrawn', correctedBy: arriving.wrong.id };
  const after = arrange([arriving.wrong, wrong]).flat.map(summary);
  assert.equal(after[1].status, 'withdrawn');
  assert.equal(arr.offer(after), 'Correction: Fresh towels are left every third day. It withdraws the notice of 6 Nov 2026.');
  assert.equal(arr.offer(after), '');
});
test('a slip turning withdrawn is not a new arrival; a status change keeps its key', () => {
  const arr = createArrivals();
  const live = arrange([good()]).flat.map(summary); arr.seed(live);
  assert.equal(arr.offer(arrange([good({ status: 'withdrawn' })]).flat.map(summary)), '');
});
test('a batch is one announcement, and a withdrawn slip is left out when its correction is in the same batch', () => {
  const arr = createArrivals();
  const both = arrange(fixture).flat.map(summary);
  const text = arr.offer(both);
  assert.match(text, /^3 new notices\./);
  assert.ok(text.includes('Correction: Checkout is at 11 am from 1 December. It withdraws the notice of 2 Nov 2026.'));
  assert.ok(!text.includes('Checkout is at 10 am'), 'the withdrawn slip is not told as news when its correction is');
  assert.equal(announcement([]), '');
  const alone = arrange([good({ status: 'withdrawn', withdrawnAt: '2026-11-10' })]).flat.map(summary);
  assert.equal(announcement(alone), 'Notice withdrawn on 10 Nov 2026: Checkout is at 11 am.');
});
test('the told set can be shared: a tray swapped out and back in says nothing the page has already said', () => {
  const told = new Set();
  const a = createArrivals(told), b = createArrivals(told);
  assert.ok(a.offer(arrange([good()]).flat.map(summary)));
  assert.equal(b.offer(arrange([good()]).flat.map(summary)), '');
});

// ── the markup ──
const html = trayMarkup(arrange(fixture), { idPrefix: 'd-' });
const at = s => html.indexOf(s);
test('the tray is a list; the correction comes before the withdrawn slip in the page, and both are in it', () => {
  assert.ok(html.startsWith('<ul class="sg-notice-tray" aria-label="Notices">'));
  assert.ok(at('Checkout is at 11 am from 1 December') > -1 && at('Checkout is at 10 am from 1 December') > at('Checkout is at 11 am from 1 December'));
  assert.equal((html.match(/<article/g) || []).length, 4);
  assert.equal((html.match(/data-pair/g) || []).length, 1);
});
test('a withdrawn slip is struck in <del>, says Withdrawn and the date in the stamp, keeps its reasons and its source, and says what replaced it', () => {
  const w = html.slice(at('data-status="withdrawn"') - 40);
  assert.match(w, /<del>Checkout is at 10 am from 1 December<\/del>/);
  assert.match(w, /<del>From 1 December guests check out by 10 am/);
  assert.match(w, /<sg-stamp role="none" tone="neutral"><p class="sg-stamp-words"><strong>Withdrawn<\/strong> <span><time datetime="2026-11-09">9 Nov 2026<\/time><\/span><\/p><\/sg-stamp>/);
  assert.match(w, /Replaced by the correction above\./);
  assert.match(w, /Why you are seeing this/);
  assert.match(w, /Source: <a href="https:\/\/example.com\/house-rules">House rules<\/a>/);
  assert.ok(!/<del>[^<]*Withdrawn/.test(w));
});
test('a live slip is not struck and has no stamp; a correction carries the tag and the ruled note', () => {
  const live = html.slice(at('data-notice-key="id:ntc_water"'));
  assert.ok(!live.includes('<del>') && !live.includes('sg-stamp'));
  const cor = html.slice(at('data-notice-key="id:ntc_checkout_2"'), at('data-status="withdrawn"'));
  assert.match(cor, /<span class="sg-notice-tag">Correction<\/span> Issued/);
  assert.match(cor, /<div class="sg-notice-note" role="note"><p class="sg-notice-note-head">What was wrong<\/p><p>The notice of 2 Nov gave checkout as 10 am/);
  assert.match(cor, /In force from <time datetime="2026-12-01">1 Dec 2026<\/time>/);
});
test('the reason is headed "Why you are seeing this" by default and lists the reader\'s own answers', () => {
  assert.equal(STRINGS.whyHeading, 'Why you are seeing this');
  assert.match(html, /<p class="sg-notice-why-head" id="d-1-w">Why you are seeing this<\/p><ul class="sg-notice-why-list" aria-labelledby="d-1-w"><li>Your stay runs from 28 Nov to 3 Dec\.<\/li><li>Your checkout falls after 1 December\.<\/li><\/ul>/);
});
test('ids are unique across a tray and the heading level follows the page', () => {
  const found = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(found).size, found.length);
  assert.match(trayMarkup(arrange([good()]), { level: 2 }), /<h2 class="sg-notice-title"/);
  assert.match(trayMarkup(arrange([good()]), { level: 9 }), /<h3 class="sg-notice-title"/);
  assert.match(trayMarkup(arrange([good()]), { level: 'x' }), /<h3 class="sg-notice-title"/);
});
test('hostile strings are escaped everywhere; nothing in the markup can run', () => {
  const evil = '<img src=x onerror=alert(1)>', quote = '"><script>alert(1)</script>';
  const m = noticeModel(good({ id: quote, title: evil, body: evil, why: [evil], source: { name: evil, date: '2026-11-01' }, correctionOf: quote, correctionNote: evil }));
  assert.equal(m.ok, true);
  const out = trayMarkup({ rows: [[m]], flat: [m], invalid: [] }, { label: quote });
  assert.ok(!/<img|<script/i.test(out), out);
  assert.ok(out.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(out.includes('&quot;&gt;&lt;script&gt;'));
});
test('an incomplete notice is one plain line in the tray, with no field named and no word of its own', () => {
  const out = trayMarkup(arrange([{ title: 'T <b>' }, good()]));
  assert.match(out, /<p class="sg-notice-invalid" data-invalid="incomplete">Notice incomplete; required fields missing\.<\/p>/);
  assert.ok(!out.includes('T <b>') && !out.includes('T &lt;b&gt;'));
  assert.match(trayMarkup(arrange([good({ body: 'x'.repeat(600) })])), /data-invalid="too-long">Notice exceeds maximum length/);
});
test('the markup needs no script: no script tag, no inline handler, no style attribute', () => {
  assert.ok(!/<script|\son\w+=|\sstyle=/i.test(html));
});

// ── the words ──
test('the default words say what happens: no exclamation mark, no emoji, no em dash, no reassurance by negation', () => {
  for (const s of Object.values(STRINGS)) assert.ok(!/[!—]|\p{Extended_Pictographic}|worry|no need|don't|do not worry|nothing to|rest assured/iu.test(s), s);
  for (const text of [announcement(arrange(fixture).flat.map(summary)), announcement(arrange([good()]).flat.map(summary))]) assert.ok(!/[!—]/.test(text));
});
test('the notice is not a notification card: it shows no badge, no count, no unread mark and no dismiss control', () => {
  assert.ok(!/badge|unread|dismiss|<button|aria-live|role="alert"|role="status"/.test(html));
});

// ── the demo's static tray is the core's own markup (so JavaScript off shows exactly what script would draw) ──
test('the demo page holds the finished markup of its fixture, so a page with scripts off shows both slips with the correction above', () => {
  const demo = read('demo.html');
  const start = trayMarkup(arrange(arriving.start), { label: 'New notices', idPrefix: 'demo-live-' });
  assert.ok(demo.includes(trayMarkup(arrange(fixture), { label: 'Notices', idPrefix: 'demo-tray-' })), 'section 1 drifted from trayMarkup(): run fixtures/render-demo.mjs');
  assert.ok(demo.includes(start), 'section 2 drifted from trayMarkup(): run fixtures/render-demo.mjs');
});

// ── contrast: AA on every surface the slip can sit on, every palette and theme ──
const COLOUR = cls => css.match(new RegExp(String.raw`${cls}[^{]*\{[^}]*?(?<![-\w])color:\s*var\(--sg-([\w-]+)\)\s*;`))?.[1];
const PARTS = {
  text: '\\.sg-notice-text', title: '\\.sg-notice-title', dates: '\\.sg-notice-head', source: '\\.sg-notice-source', note: '\\.sg-notice-note-head',
  whyHead: '\\.sg-notice-why-head', whyItem: '\\.sg-notice-why-list li',
};
export function contrastFailures({ plant = {}, min = 4.5 } = {}) {
  const bad = []; let lowest = { ratio: 99, at: '' };
  for (const palette of Object.keys(palettes)) for (const theme of themes) {
    const roles = roleHex(palette, theme);
    for (const [part, cls] of Object.entries(PARTS)) for (const s of ['surface', 'surface-raised', 'surface-sunk']) {
      const role = COLOUR(cls);
      assert.ok(role || plant[part], `notice.css sets no colour for ${cls}`);
      const ink = plant[part] ? toRgb(plant[part]) : toRgb(roles[role]);
      const ratio = contrast(ink, toRgb(roles[s]));
      if (ratio < lowest.ratio) lowest = { ratio, at: `${palette}/${theme}/${part} on ${s}` };
      if (ratio < min) bad.push(`${palette}/${theme}/${part} on ${s}: ${ratio.toFixed(2)}`);
    }
    // the struck words (--sg-text-soft) on the withdrawn slip's own paper, and the stamp's ink on it
    for (const s of ['surface-sunk']) for (const [part, role] of [['struck', COLOUR('data-status="withdrawn"\\] \\.sg-notice-title')], ['stamp', 'text-soft']]) {
      const ink = plant[part] ? toRgb(plant[part]) : toRgb(roles[role]);
      const ratio = contrast(ink, toRgb(roles[s]));
      if (ratio < lowest.ratio) lowest = { ratio, at: `${palette}/${theme}/${part} on ${s}` };
      if (ratio < min) bad.push(`${palette}/${theme}/${part} on ${s}: ${ratio.toFixed(2)}`);
    }
  }
  bad.lowest = lowest;
  return bad;
}
test('every ink the slip uses, struck words and the stamp included, meets AA on every surface, palette and theme', () => {
  assert.match(css, /--sg-stamp-ink:\s*var\(--sg-text-soft\)/);
  const bad = contrastFailures();
  console.log(`lowest: ${bad.lowest.ratio.toFixed(2)}:1 at ${bad.lowest.at}`);
  assert.deepEqual([...bad], []);
});
test('the contrast check can fail: a pale grey planted on the struck words goes red on cream, and on nothing else', () => {
  const bad = contrastFailures({ plant: { struck: '#a9a9a9' } });
  assert.ok(bad.some(b => b.includes('susegad/light/struck')));
  assert.ok(!bad.some(b => /\/(text|title|dates|source|note|whyHead|whyItem|stamp) /.test(b)));
});
test('the perforation is the soft ink, 3:1 or more against the paper and the stub on every palette and theme', () => {
  assert.match(css, /--notice-perf:\s*var\(--sg-text-soft\)/);
  for (const palette of Object.keys(palettes)) for (const theme of themes) {
    const roles = roleHex(palette, theme);
    for (const s of ['surface', 'surface-raised', 'surface-sunk']) assert.ok(contrast(toRgb(roles['text-soft']), toRgb(roles[s])) >= 3, `${palette}/${theme} on ${s}`);
  }
});

// ── the document rules, read from the stylesheet ──
test('no radius, no shadow, no animation, no transition, no keyframes, no transform', () => {
  assert.ok(!/border-radius:\s*[1-9]/.test(css));
  assert.ok(!/box-shadow:(?!\s*none)/.test(css));
  assert.ok(!/@keyframes|animation:(?!\s*none)|transition:(?!\s*none)/.test(css));
  assert.ok(!/(^|[;{\s])transform:/.test(css));
});
test('quiet leads: warm and playful change the paper and the top rule only', () => {
  assert.ok(!/data-skin="quiet"/.test(css), 'quiet is the base, with no rules of its own');
  const skins = [...css.matchAll(/sg-notice\[data-skin="(warm|playful)"\][^{]*\{([^}]*)\}/g)].map(m => m[2]);
  for (const body of skins) assert.ok(!/(^|[;\s])(color|font|transform|animation|box-shadow|border-radius):/.test(body.replace(/--[\w-]+:[^;]*;?/g, '')), body);
});
