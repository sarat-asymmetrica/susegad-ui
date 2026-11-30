import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { DEFAULT_TAGLINE, REFUSAL, lintStrings, slipModel, shortHash, safeHref, sealedWhen } from './slip.core.js';

const here = dirname(fileURLToPath(import.meta.url));
const load = f => JSON.parse(readFileSync(join(here, 'fixtures', f), 'utf8'));
const good = () => structuredClone(load('slip.json'));

// ── the second-person lint (P7): red first against the seeded fixture ──
test('the lint finds you, your, yours, we, our, ours and us as whole words, any case', () => {
  for (const w of ['you', 'your', 'yours', 'we', 'our', 'ours', 'us', 'You', 'YOUR', 'Us']) {
    assert.deepEqual(lintStrings([`Read it for ${w} now`]).map(h => h.word.toLowerCase()), [w.toLowerCase()], w);
  }
  assert.equal(lintStrings(["we're sure", 'you’ve seen', 'Ask us.']).length, 3);
});
test('the lint leaves words that merely contain them alone', () => {
  for (const s of ['hours', 'house', 'course', 'young', 'Houses', 'useful', 'status', 'focus', 'Weekly road fuel prices', 'Wednesday', 'yourself']) {
    assert.deepEqual(lintStrings([s]), [], s);
  }
});
test('the lint reports where it found each word', () => {
  assert.deepEqual(lintStrings(['fine', 'a line for you']), [{ word: 'you', index: 1, text: 'a line for you' }]);
});
test('the real fixture is clean', () => {
  const m = slipModel(load('slip.json'));
  assert.equal(m.ok, true, JSON.stringify(m.hits));
  assert.deepEqual(m.hits, []);
});
test('the seeded fixture is refused, with the words that did it', () => {
  const m = slipModel(load('slip.second-person.json'));
  assert.equal(m.ok, false);
  assert.equal(m.reason, 'second-person');
  assert.deepEqual(m.hits.map(h => h.word.toLowerCase()), ['we', 'you']);
});
test('every rendered field is covered: seeding any one of them is refused', () => {
  const seeds = {
    label: d => { d.line.label = 'Diesel for you'; },
    source: d => { d.line.source = 'We read this'; },
    sourceText: d => { d.line.source = { text: 'Ours alone', url: 'https://example.org/' }; },
    issueTitle: d => { d.issueRef.title = 'Issue 11, our joinery'; },
    issueId: d => { d.issueRef.id = 'us'; },
    verifyUrl: d => { d.seal.verifyUrl = 'https://verify.example/us/ISS-1'; },
  };
  for (const [name, seed] of Object.entries(seeds)) {
    const d = good(); seed(d);
    assert.equal(slipModel(d).ok, false, `${name} should be refused`);
  }
  const d = good();
  assert.equal(slipModel(d, { tagline: 'Ask us anything.' }).ok, false, 'a custom tagline is rendered, so it is linted');
  assert.equal(slipModel(d, { tagline: 'Standard verification slip.' }).ok, true);
});
test('the strings the lint reads are the strings the view shows', () => {
  const m = slipModel(good());
  const v = m.view;
  for (const s of [v.issue, v.label, v.now.text, v.now.spoken, v.source, v.retrieved, v.seal.line, v.seal.verifyText, v.tagline, ...v.windows.flatMap(w => [w.label, w.text, w.words])]) {
    assert.ok(m.strings.includes(s), `missing from strings: ${s}`);
  }
});
test('the default tagline and the refusal are plain British English with no second person', () => {
  assert.equal(DEFAULT_TAGLINE, 'Standard verification slip.');
  assert.deepEqual(lintStrings([DEFAULT_TAGLINE, REFUSAL]), []);
});

// ── the figures ──
test('the diesel line reads 198.58p/l, with the words a screen reader hears', () => {
  const { view } = slipModel(good());
  assert.equal(view.now.text, '198.58p/l');
  assert.equal(view.now.spoken, '198.58 pence a litre');
  assert.equal(view.label, 'Diesel at the pump');
});
test('the two windows: sign, arrow and words agree, and a rise and a fall are made the same way', () => {
  const { view } = slipModel(good());
  const [m3, y1] = view.windows;
  assert.deepEqual([m3.label, m3.arrow, m3.text, m3.words], ['3 months', '▲', '+2.4%', 'up 2.4 per cent']);
  assert.deepEqual([y1.label, y1.arrow, y1.text, y1.words], ['1 year', '▼', '−1.1%', 'down 1.1 per cent']);
  assert.deepEqual(Object.keys(m3).sort(), Object.keys(y1).sort(), 'one shape for a rise and a fall');
  assert.ok(m3.placeholder && y1.placeholder, 'the fixture windows are labelled placeholders');
  assert.ok(!/colou?r|tone|good|bad/i.test(JSON.stringify(view)), 'no colour or judgement in the view');
});
test('a window can be a bare number (per cent), a points change, no change or missing', () => {
  const d = good();
  d.line.windows = { m3: 3.2, y1: { delta: -0.4, unit: 'pt' } };
  let w = slipModel(d).view.windows;
  assert.deepEqual([w[0].text, w[0].words, w[1].text, w[1].words], ['+3.2%', 'up 3.2 per cent', '−0.4 pt', 'down 0.4 points']);
  d.line.windows = { m3: { delta: 0, unit: 'pct' }, y1: null };
  w = slipModel(d).view.windows;
  assert.deepEqual([w[0].arrow, w[0].words], ['', 'no change']);
  assert.deepEqual([w[1].arrow, w[1].text, w[1].words], ['', '', 'no figure']);
});

// ── the seal line ──
test('the hash short form is the first eight characters, lower case', () => {
  assert.equal(shortHash('F5BA808DDE2AE658'), 'f5ba808d');
  assert.equal(shortHash(''), '');
  assert.equal(shortHash('xyz'), '');
});
test('sealed time is told in London time, whatever the machine says', () => {
  assert.equal(sealedWhen('2026-11-08T09:00:00Z'), '8 Nov 2026 09:00 GMT');
  assert.equal(sealedWhen('2026-07-01T09:00:00Z'), '1 Jul 2026 10:00 BST');
  assert.equal(sealedWhen('not a time'), '');
});
test('only http and https links are followed', () => {
  assert.equal(safeHref('https://verify.example/s/1'), 'https://verify.example/s/1');
  assert.equal(safeHref('http://verify.example/s/1'), 'http://verify.example/s/1');
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//x.example', '', null, 'verify.example']) assert.equal(safeHref(bad), '');
});
test('the seal sentence names when, the check code and the link; the issue and source lines follow', () => {
  const { view } = slipModel(good());
  assert.equal(view.seal.line, 'Sealed 8 Nov 2026 09:00 GMT. Check code f5ba808d.');
  assert.equal(view.seal.verifyText, 'verify.example/s/ISS-0011-L01');
  assert.equal(view.seal.href, 'https://verify.example/s/ISS-0011-L01');
  assert.equal(view.issue, 'From Issue 11, joinery, England (ISS-0011)');
  assert.equal(view.retrieved, 'Retrieved 8 Nov 2026.');
  assert.equal(view.source, 'DESNZ weekly road fuel prices, week of 2 Nov 2026. UK average.');
  assert.equal(view.tagline, 'Standard verification slip.');
});

// ── incomplete data is refused, not half drawn ──
test('a slip with no figure, source, seal or issue is refused as incomplete', () => {
  const cuts = [d => delete d.line.now, d => delete d.line.label, d => delete d.line.source, d => delete d.seal, d => delete d.seal.hash, d => delete d.issueRef, d => { d.line.unit = 'furlongs'; }];
  for (const cut of cuts) {
    const d = good(); cut(d);
    const m = slipModel(d);
    assert.equal(m.ok, false);
    assert.equal(m.reason, 'incomplete');
  }
  assert.equal(slipModel(null).reason, 'incomplete');
});

// ── the row code stays small (P3): the slip's own row, not a module shared with the card ──
test('the slip imports nothing from the issue card or any other new piece', () => {
  const src = readFileSync(join(here, 'slip.core.js'), 'utf8') + readFileSync(join(here, 'slip.js'), 'utf8');
  const imports = [...src.matchAll(/^import .*? from '([^']+)'/gm)].map(m => m[1]);
  for (const i of imports) assert.ok(!/issue-card|series-row|\/stat\/|\/seal\/|erratum|strike/.test(i), i);
  assert.ok(imports.some(i => /intl\.gb/.test(i)));
});
test('the row code is under 60 lines', () => {
  const src = readFileSync(join(here, 'slip.core.js'), 'utf8');
  const a = src.indexOf('// ROW:begin'), b = src.indexOf('// ROW:end');
  assert.ok(a > -1 && b > a, 'slip.core.js marks its row code with ROW:begin and ROW:end');
  const n = src.slice(a, b).split('\n').filter(l => l.trim() && !l.trim().startsWith('//')).length;
  assert.ok(n < 60, `row code is ${n} lines`);
});

// ── the country: upper-case US is not the pronoun ──
test('"US" in capitals (the country) passes; "us" in any other case is still caught', () => {
  for (const s of ['EIA, US crude, weekly', 'Priced in US$ a barrel', 'US']) assert.deepEqual(lintStrings([s]), [], s);
  for (const s of ['tell us', 'Us at the start', 'Tell Us', 'WE', 'YOU', 'US and us']) assert.ok(lintStrings([s]).length, s);
  assert.deepEqual(lintStrings(['US and us']).map(h => h.word), ['us']);
  const d = good(); d.line.source = 'EIA, US crude, weekly';
  assert.equal(slipModel(d).ok, true);
  d.line.source = 'EIA, tell us';
  assert.equal(slipModel(d).ok, false);
});

// ── Wright UI findings: flexible m1/m3/y1 windows and { amount, unit } / null values ──
test('slip accepts m1/m3/y1 window subsets and null windows cleanly', () => {
  const d = good();
  d.windows = ['m1', 'm3', 'y1'];
  d.line.windows = { m1: { amount: 1.5, unit: 'percent' }, m3: null, y1: { amount: -2.0, unit: 'pct' } };
  const m = slipModel(d);
  assert.equal(m.ok, true);
  assert.deepEqual(m.view.windows.map(w => w.key), ['m1', 'm3', 'y1']);
  assert.equal(m.view.windows[0].label, 'On the month');
  assert.equal(m.view.windows[1].words, 'no figure');
  assert.equal(m.view.windows[2].sign, '−');
  assert.match(m.view.windows[2].words, /^down /);
});
