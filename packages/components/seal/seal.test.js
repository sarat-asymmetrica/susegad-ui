import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sealSvg, sealModel, shortHash, dateWords, toIcon, textWidth, INK, PAPER, LATERITE } from './seal.core.js';
import { roleHex, contrast, palettes } from '../../tokens/tokens.js';

const base = { name: 'Casa Exemplo', date: '2026-12-02', number: '0042', hash: 'A1B2C3D4E5F60718' };

test('the short hash is the first 8 hex characters, lower-cased, grouped 4·4', () => {
  assert.equal(shortHash('A1B2C3D4E5F60718'), 'a1b2·c3d4');
  assert.equal(shortHash('sha256:0123456789abcdef'), '0123·4567', 'an algorithm prefix is dropped');
  assert.throws(() => shortHash('xyz'), TypeError);
  assert.throws(() => shortHash('abc123'), TypeError, 'fewer than 8 hex characters');
});

test('the date is parsed without a zone shift and spoken in words', () => {
  assert.equal(sealModel(base).dateText, '2 DEC 2026');
  assert.equal(dateWords('2026-12-02'), '2 December 2026');
  assert.equal(sealModel({ ...base, date: new Date(Date.UTC(2026, 11, 2, 3, 30)) }).dateText, '2 DEC 2026');
  assert.throws(() => sealModel({ ...base, date: '2026-02-30' }), TypeError);
  assert.throws(() => sealModel({ ...base, date: 'tomorrow' }), TypeError);
});

test('missing fields are refused, not drawn as "undefined"', () => {
  for (const k of ['name', 'date', 'number', 'hash']) assert.throws(() => sealSvg({ ...base, [k]: '' }), TypeError, k);
  assert.throws(() => sealSvg({ ...base, name: undefined }), TypeError);
});

test('same input, byte-identical SVG; different input, different SVG', () => {
  assert.equal(sealSvg(base), sealSvg({ ...base }));
  assert.equal(sealSvg(base, { register: 'warm' }), sealSvg(base, { register: 'warm' }));
  assert.notEqual(sealSvg(base), sealSvg({ ...base, number: '0043' }));
  assert.notEqual(sealSvg(base, { register: 'warm' }), sealSvg(base, { register: 'warm', seed: 'other' }));
});

test('hostile strings are escaped in text and attributes', () => {
  const evil = { name: '<script>alert(1)</script> "Q" & \'R\'', date: '2026-12-02', number: '"><img src=x onerror=1>', hash: 'a1b2c3d4' };
  const known = ['svg', 'title', 'defs', 'path', 'circle', 'g', 'text', 'textPath', 'mask', 'rect', 'ellipse'];
  for (const register of ['quiet', 'warm', 'playful']) {
    const svg = sealSvg(evil, { register });
    assert.ok(!/<script/i.test(svg), 'no script element');
    assert.ok(!/<img/i.test(svg), 'no img element');
    for (const m of svg.matchAll(/<\/?([a-zA-Z][\w:-]*)/g)) assert.ok(known.includes(m[1]), `unexpected tag ${m[1]}`);
    for (const m of svg.matchAll(/\s[\w:-]+="([^"]*)"/g)) assert.ok(!/[<>]/.test(m[1]), 'raw angle bracket in attribute');
    assert.match(svg, /&lt;SCRIPT&gt;|&lt;script&gt;/);
    assert.match(svg, /aria-label="[^"]*&quot;Q&quot; &amp; &#39;R&#39;/);
  }
});

test('the accessible name reads as words, and the SVG carries it', () => {
  const m = sealModel(base);
  assert.equal(m.label, 'Seal: Casa Exemplo, sealed 2 December 2026, number 0042, check code a1b2 c3d4');
  const svg = sealSvg(base);
  assert.match(svg, /role="img"/);
  assert.match(svg, /aria-label="Seal: Casa Exemplo, sealed 2 December 2026, number 0042, check code a1b2 c3d4"/);
  assert.match(svg, /<title[^>]*>Seal: Casa Exemplo/);
});

test('every piece of the ring is drawn: rules, name, date, number, hash, the rosette', () => {
  const svg = sealSvg(base);
  assert.match(svg, /CASA EXEMPLO/);
  assert.match(svg, /2 DEC 2026/);
  assert.match(svg, /No\. 0042/);
  assert.match(svg, /a1b2·c3d4/);
  assert.ok((svg.match(/<circle/g) ?? []).length >= 3, 'two ring rules and the inner rule');
  assert.match(svg, /<textPath/);
  assert.match(svg, /data-part="rosette"/);
});

test('layout: a short name keeps the big size; fit is measured, never past the arc', () => {
  const m = sealModel(base);
  assert.equal(m.name.size, 17);
  assert.equal(m.name.truncated, false);
  assert.ok(m.name.width <= m.name.arc + 0.01);
  assert.ok(m.name.tracking >= -0.02 && m.name.tracking <= 0.14);
});

test('layout: a 40-character name steps down or tightens and still fits; nothing is cut', () => {
  const name = 'Goa Association of Homestay Owners Ltd.!';
  assert.equal(name.length, 40);
  const m = sealModel({ ...base, name });
  assert.ok(m.name.width <= m.name.arc + 0.01, `${m.name.width} within ${m.name.arc}`);
  assert.ok(m.name.size < 17, 'it stepped down from the biggest size');
  assert.equal(m.name.truncated, false);
});

test('layout: a name too long to fit is cut with an ellipsis; the full name stays in the title and the label', () => {
  const name = 'The Honourable Society of Independent Homestay Proprietors and Allied Hospitality Tradespeople of North Goa';
  const m = sealModel({ ...base, name });
  assert.equal(m.name.truncated, true);
  assert.ok(m.name.text.endsWith('…'));
  assert.ok(m.name.width <= m.name.arc + 0.01);
  assert.equal(m.name.size, 9, 'at the smallest size');
  const svg = sealSvg({ ...base, name });
  assert.ok(svg.includes('<title') && svg.includes(name), 'full name in the title');
  assert.ok(m.label.includes(name));
});

test('layout: the date and the number fit inside the inner ring too', () => {
  for (const number of ['1', '0042', 'VQ-2026-1012', 'A-VERY-LONG-REFERENCE-NUMBER-THAT-WILL-NOT-FIT-ANYWHERE']) {
    const m = sealModel({ ...base, number });
    assert.ok(m.number.width <= m.number.room + 0.01, `${number}: ${m.number.width} in ${m.number.room}`);
    assert.ok(m.date.width <= m.date.room + 0.01);
  }
});

test('Indic names get no letter-spacing', () => {
  const m = sealModel({ ...base, name: 'कासा एक्झेम्प्लो' });
  assert.equal(m.name.tracking, 0);
  assert.equal(m.name.text, 'कासा एक्झेम्प्लो');
});

test('Indic text is not stretched: no textLength (it would pull conjuncts apart), centred by the path instead; marks add no width', () => {
  const svg = sealSvg({ ...base, name: 'कासा एक्झेम्प्लो', number: '०१' });
  const nameTp = /<textPath [^>]*>कासा/.exec(svg)?.[0] ?? '';
  assert.ok(nameTp && !/textLength/.test(nameTp), nameTp);
  assert.match(nameTp, /startOffset="50%"/);
  assert.match(svg, /<text [^>]*text-anchor="middle"[^>]*><textPath [^>]*startOffset="50%"/);
  assert.ok(!/<text [^>]*textLength="[^"]*"[^>]*>No. ०१/.test(svg), 'the number line is not stretched either');
  assert.equal(textWidth('का', 10), textWidth('क', 10), 'a vowel sign has no advance of its own in the estimate');
  assert.match(sealSvg(base), /<textPath [^>]*textLength=/, 'Latin keeps textLength');
});

test('registers: quiet is flat and square; warm adds seeded ink starvation; playful tilts too', () => {
  const q = sealSvg(base, { register: 'quiet' }), w = sealSvg(base, { register: 'warm' }), p = sealSvg(base, { register: 'playful' });
  assert.ok(!/<mask/.test(q) && !/rotate\(/.test(q));
  assert.ok(/<mask/.test(w) && !/rotate\(/.test(w));
  assert.ok(/<mask/.test(p));
  const tilt = Number(/rotate\((-?[\d.]+) 100 100\)/.exec(p)?.[1]);
  assert.ok(Math.abs(tilt) >= 2 && Math.abs(tilt) <= 5, `tilt ${tilt}`);
});

test('still in every register: no animation, no script, no event handler', () => {
  for (const register of ['quiet', 'warm', 'playful']) {
    const svg = sealSvg(base, { register });
    assert.ok(!/<animate|<set|<script|animation|transition|@keyframes|\son\w+=/i.test(svg), register);
  }
});

test('contrast: laterite ink on cream is 4.5:1 or more; the raw pigment is not, so the darker text step is used', () => {
  const light = roleHex('susegad', 'light');
  const pigment = palettes.susegad.pigments.laterite.hex;
  const cream = palettes.susegad.themed.paper.light.hex;
  assert.equal(INK.toLowerCase(), light['accent-text'].toLowerCase());
  assert.equal(PAPER.toLowerCase(), cream.toLowerCase());
  assert.equal(LATERITE.toLowerCase(), pigment.toLowerCase());
  const used = contrast(INK, PAPER), raw = contrast(pigment, cream);
  assert.ok(used >= 4.5, `used ${used.toFixed(2)}`);
  assert.ok(raw < 4.5, `raw laterite is ${raw.toFixed(2)}, below AA; if this goes green the note in the docs is stale`);
  const dark = roleHex('susegad', 'dark');
  assert.ok(contrast(dark['accent-text'], dark.surface) >= 4.5, 'in dark the element uses the dark accent-text step');
});

test('icons: sized, deterministic, and the maskable one is a solid cream square with content inside the 80% circle', () => {
  const a = toIcon({ size: 512 }), m = toIcon({ size: 512, maskable: true });
  assert.equal(a, toIcon({ size: 512 }));
  assert.match(a, /width="512" height="512"/);
  assert.match(m, /width="512" height="512"/);
  assert.match(m, /<rect [^>]*width="512" height="512"[^>]*fill="#f1ede4"/i, 'solid cream to the edges');
  assert.ok(!/<rect [^>]*width="512" height="512"/i.test(a), 'the any-purpose icon has transparent corners');
  const reach = Number(/data-reach="([\d.]+)"/.exec(m)[1]);
  assert.ok(reach <= 0.4 * 512 + 0.01, `reach ${reach}`);
  const reachAny = Number(/data-reach="([\d.]+)"/.exec(a)[1]);
  assert.ok(reachAny > reach, 'the any icon fills more of the square');
  assert.throws(() => toIcon({ size: 0 }), RangeError);
});

test('textWidth: capitals are wider than lower case; digits are the same', () => {
  assert.ok(textWidth('MMM', 10) > textWidth('iii', 10));
  assert.equal(textWidth('0123', 10), 4 * 5);
});

// ── GOAL-WRIGHT-PIECES 1b: hostile and odd input ──

test('a name or number of any length is capped (120 and 40 characters, with an ellipsis) and fast', () => {
  const t0 = performance.now();
  const long = sealModel({ ...base, name: 'Casa '.repeat(2000), number: '9'.repeat(10000) });
  const ms = performance.now() - t0;
  assert.ok(ms < 250, `a 10,000-character name took ${ms.toFixed(0)} ms`);
  const m = sealModel({ ...base, name: 'x'.repeat(1_000_000) });
  assert.ok(m.name.text.length <= 120);
  const svg = sealSvg({ ...base, name: 'y'.repeat(500), number: '1'.repeat(500) });
  assert.ok(svg.length < 20000, 'the drawing does not grow with the input');
  assert.match(sealModel({ ...base, name: 'a'.repeat(121) }).label, /a{119}…/, 'the 121st character is cut, with an ellipsis, in the spoken label too');
  assert.equal(sealModel({ ...base, name: 'a'.repeat(120) }).label.includes('…'), false, '120 is allowed whole');
  assert.equal(sealModel({ ...base, number: '7'.repeat(41) }).label.includes('7'.repeat(39) + '…'), true);
});

test('a number is not a date: 20261202, a millisecond count and 0 are refused, not read as 1 Jan 1970', () => {
  for (const bad of [20261202, 1796000000000, 0, '20261202', '2026', '1202-12-02', '0001-01-01']) assert.throws(() => sealModel({ ...base, date: bad }), TypeError, String(bad));
  assert.equal(sealModel({ ...base, date: '2026-12-02' }).dateText, '2 DEC 2026');
  assert.equal(sealModel({ ...base, date: new Date(Date.UTC(2026, 11, 2, 3, 30)) }).dateText, '2 DEC 2026', 'a Date is still read');
});

test('idPrefix is made safe for an id and a url(#...) reference, and a hostile one cannot break out', () => {
  const hostile = 'a"><script>alert(1)</script>';
  const svg = sealSvg(base, { idPrefix: hostile });
  assert.equal(svg.includes('<script>'), false);
  assert.equal(/id="[^"]*[^\w"-][^"]*"/.test(svg), false, 'every id is word characters and hyphens');
  assert.equal(/url\(#[^)]*[^\w)-][^)]*\)/.test(svg), false, 'every reference too');
  assert.equal(sealSvg(base, { idPrefix: '"><' }), sealSvg(base), 'an empty result falls back to the derived one');
  assert.match(sealSvg(base, { idPrefix: 'sg-seal-3' }), /sg-seal-3/, 'a good prefix is kept as written');
});

// ── Wright UI findings: forbid-word check on seal name ──
test('forbid rejects forbidden words in seal name (whole word, any case) and allows safe names', () => {
  assert.throws(() => sealModel({ ...base, name: 'Wright Chronicle' }, { forbid: ['wright'] }), /forbidden word/i);
  assert.throws(() => sealSvg({ ...base, name: 'The Wright Press' }, { forbid: 'wright, internal' }), /forbidden word/i);
  assert.equal(sealModel({ ...base, name: 'The Chronicle' }, { forbid: ['wright'] }).name.text, 'THE CHRONICLE');
  assert.equal(sealModel({ ...base, name: 'Playwright Guild' }, { forbid: ['wright'] }).name.text, 'PLAYWRIGHT GUILD');
});
