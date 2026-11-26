import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  SECOND_PERSON_WORDS, findSecondPerson, parseForbid, lintIssue, lintHtml, refusal, refusalDetail, REFUSED,
  validateIssue, issueModel, issueHtml, shortHash, longDate, asAtDate, londonTime, textOfHtml,
} from './issue-card.core.js';
import { change } from '../../core/intl.gb.js';

const here = dirname(fileURLToPath(import.meta.url));
const load = f => JSON.parse(readFileSync(join(here, 'fixtures', f), 'utf8'));
const issue = () => load('issue.json');
const seeded = () => load('second-person.json');
const joinery = () => load('issue.joinery.json'); // the consumer's own fixture, copied in read only (see issue-card.docs.md)

// ── the second-person lint (P7): red first against the seeded fixture ──
test('the word list is the owner\'s: you, your, yours, we, our, ours, us', () => {
  assert.deepEqual([...SECOND_PERSON_WORDS], ['you', 'your', 'yours', 'we', 'our', 'ours', 'us']);
});

test('findSecondPerson sees each word, as a whole word, in any case', () => {
  for (const w of SECOND_PERSON_WORDS) {
    for (const s of [`${w} pay`, `pay ${w}`, `pay, ${w}.`, `(${w})`, ...(w === 'us' ? [] : [`${w.toUpperCase()} pay`]), `${w[0].toUpperCase()}${w.slice(1)} pay`, `pay-${w}-go`, `${w}’re`, `"${w}"`]) {
      const hits = findSecondPerson(s);
      assert.equal(hits.length, 1, `${JSON.stringify(s)} should hit once, got ${JSON.stringify(hits)}`);
      assert.equal(hits[0].word, w.toLowerCase(), s);
      assert.equal(hits[0].kind, 'second-person');
    }
  }
});

test('upper-case US is the country, not the pronoun; tell us, Us and uS are still caught', () => {
  for (const s of ['EIA, US crude, weekly', 'US$ per barrel', 'Priced in US dollars', 'US']) assert.deepEqual(findSecondPerson(s), [], s);
  for (const s of ['tell us', 'Us first', 'Tell US', 'uS', 'to Us.']) assert.equal(findSecondPerson(s).length, s === 'Tell US' ? 0 : 1, s);
  const d = issue();
  d.lines[1].source.name = 'EIA, US crude, weekly';
  assert.ok(lintIssue(d).ok);
  d.lines[1].source.name = 'tell us';
  assert.equal(lintIssue(d).ok, false);
});

test('findSecondPerson leaves words that only contain one alone', () => {
  for (const s of ['Focus on the bus usage', 'yourself', 'youth', 'weekly weather', 'ourselves', 'user', 'houses', 'Diesel at the pump', 'status', 'virus', 'tours', 'us2', '_us', 'sous-chef', 'crew', 'ensure']) {
    assert.deepEqual(findSecondPerson(s), [], s);
  }
});

test('findSecondPerson reads words beside non-Latin letters as parts of other words', () => {
  assert.deepEqual(findSecondPerson('யou'), []);
  assert.deepEqual(findSecondPerson('weய'), []);
  assert.equal(findSecondPerson('ய we').length, 1);
});

test('a zero-width character inside a second-person word does not hide it', () => {
  for (const mark of ['​', '‌', '‍', '⁠', '﻿']) {
    for (const s of [`y${mark}ou pay`, `w${mark}e pay`, `Y${mark}OUR copy`, `${mark}us${mark}`]) {
      const hits = findSecondPerson(s);
      assert.equal(hits.length, 1, `${JSON.stringify(s)} should hit once, got ${JSON.stringify(hits)}`);
    }
  }
  const d = issue(); d.lines[0].label = 'What y​ou pay';
  assert.equal(lintIssue(d).ok, false);
  assert.deepEqual(findSecondPerson('a​n​d'), [], 'a zero-width character alone is not a word');
});

test('the real fixture is clean, and the lint can be seen to have read every string', () => {
  const r = lintIssue(issue());
  assert.deepEqual(r.hits, []);
  assert.ok(r.ok);
  assert.ok(r.read >= 50, `only ${r.read} strings were read`);
});

test('the seeded fixture is refused, naming each word and where it sits', () => {
  const r = lintIssue(seeded());
  assert.equal(r.ok, false);
  const found = r.hits.map(h => h.word);
  assert.deepEqual([...new Set(found)].sort(), ['our', 'we', 'your']);
  const where = r.hits.map(h => h.where);
  assert.ok(where.some(w => /flour/i.test(w) && /source/.test(w)), where.join(' | '));
  assert.ok(where.some(w => /not yet/i.test(w)), where.join(' | '));
  assert.ok(where.some(w => /method/i.test(w)), where.join(' | '));
});

test('a second-person word in any single field of the contract refuses the card', () => {
  const spots = [
    d => { d.title = 'Your cost card'; },
    d => { d.trade = 'We bake'; },
    d => { d.nation = 'Ours'; },
    d => { d.headline = 'What you pay'; },
    d => { d.lines[1].label = 'Flour for us'; },
    d => { d.lines[2].source.name = 'Read by us'; },
    d => { d.lines[2].source.note = 'Yours truly'; },
    d => { d.notYet[0].label = 'what we lack'; },
    d => { d.notYet[1].reason = 'You may know one'; },
    d => { d.method.text = 'Our method.'; },
    d => { d.method.link.text = 'Your corrections'; },
    d => { d.seal.verifyUrl = 'https://cards.example/c/you'; },
    d => { d.id = 'we-are'; },
    d => { d.lines[0].key = 'we-are'; },
    d => { d.extra = { deep: ['fine', 'you'] }; },
  ];
  for (const edit of spots) {
    const d = issue(); edit(d);
    assert.equal(lintIssue(d).ok, false, edit.toString());
  }
});

test('a word the card draws itself is also read: generated text is a rendered string', () => {
  const html = issueHtml(issueModel(issue()));
  assert.ok(textOfHtml(html).includes('Not yet on this card'));
  const r = lintIssue(issue(), { extraStrings: [['the chrome', 'Check your copy']] });
  assert.equal(r.ok, false);
});

test('textOfHtml reads text, decodes entities, and includes the words in aria-label and title', () => {
  const t = textOfHtml('<p class="x">Tom &amp; Jerry &lt;b&gt; &#39;q&#39;</p><svg aria-label="a label" title="a title"></svg><script>ignored()</script>');
  assert.ok(t.includes("Tom & Jerry <b> 'q'"), t);
  assert.ok(t.includes('a label') && t.includes('a title'));
  assert.ok(!t.includes('ignored'));
});

// ── the finished card is read too, and that reading can fail ──
test('lintHtml reads the finished markup and finds a word in text, aria-label and title', () => {
  const clean = issueHtml(issueModel(issue()), { demo: true });
  assert.deepEqual(lintHtml(clean), []);
  for (const bad of ['<p>Check your copy</p>', '<svg aria-label="our mark"></svg>', '<a title="tell us">x</a>']) {
    const hits = lintHtml(clean.replace('</article>', `${bad}</article>`));
    assert.equal(hits.length, 1, bad);
    assert.equal(hits[0].where, 'the finished card');
  }
});

test('the finished-card leg of lintIssue can fail: a figure word stubbed to contain "your" is caught', () => {
  // the data is clean; only the markup it is drawn into carries the word, as a drawing bug or a changed word would
  const stub = issueHtml({ ...issueModel(issue()), lines: issueModel(issue()).lines.map((l, i) => i ? l : { ...l, changes: l.changes.map(c => ({ ...c, word: 'your' })) }) });
  const r = lintIssue(issue(), { html: stub });
  assert.equal(r.ok, false);
  assert.ok(r.hits.every(h => h.where === 'the finished card'), JSON.stringify(r.hits));
  assert.equal(r.hits[0].word, 'your');
  // and with the same data and no stub, the same call is clean: the stub is what made it red
  assert.ok(lintIssue(issue()).ok);
  // the markup is read when it is made from the data too: its rendered strings are counted
  assert.ok(lintIssue(issue()).read > lintIssue(issue(), { html: '' }).read);
});

// ── forbid: a consumer's words, read exactly like you|your|we|our ──
test('parseForbid takes a list or a comma-separated string, cleaned', () => {
  assert.deepEqual(parseForbid('Wright, Ada ,, wright'), ['Wright', 'Ada']);
  assert.deepEqual(parseForbid([' Wright ', 'x'.repeat(61), 3, null, 'two words']), ['Wright', 'two words']);
  assert.deepEqual(parseForbid(undefined), []);
  assert.equal(parseForbid(Array.from({ length: 60 }, (_, i) => 'w' + i)).length, 40);
});

test('forbid="Wright" refuses the seeded fixture, naming the word and where it sits', () => {
  const d = issue(); d.lines[2].label = "Wright's borrowing"; // seeded
  const r = lintIssue(d, { forbid: ['Wright'] });
  assert.equal(r.ok, false);
  assert.equal(r.hits[0].word, 'wright');
  assert.equal(r.hits[0].kind, 'forbidden');
  assert.match(r.hits[0].where, /label of line 3/);
  assert.equal(lintIssue(d).ok, true, 'without the list the same card is fine: the word is the page\'s, not the library\'s');
  assert.equal(lintIssue(d, { forbid: 'Wright' }).ok, false, 'a comma-separated string works too');
});

test('a forbidden word is found the way the second person is: whole words, any case, in every field, zero-width ignored', () => {
  for (const s of ['Wright pays', 'pay wright', "Wright's Chronicle", 'WRIGHT', '(Wright)', 'pay-Wright-go', 'W​right says']) {
    assert.equal(findSecondPerson(s, ['Wright']).length, 1, s);
  }
  for (const s of ['Playwrights', 'wrights', 'Wrightson', 'wright2', '_wright']) assert.deepEqual(findSecondPerson(s, ['Wright']), [], s);
  const spots = [
    d => { d.title = "Wright's Chronicle"; },
    d => { d.trade = 'Wright joinery'; },
    d => { d.lines[1].source.name = 'Told by Wright'; },
    d => { d.lines[2].source.note = 'wright'; },
    d => { d.notYet[0].reason = 'Wright has none.'; },
    d => { d.method.text = 'Method, by Wright.'; },
    d => { d.seal.verifyUrl = 'https://cards.example/wright/c/1'; },
  ];
  for (const edit of spots) {
    const d = issue(); edit(d);
    assert.equal(lintIssue(d, { forbid: ['Wright'] }).ok, false, edit.toString());
    assert.equal(lintIssue(d).ok, true, `${edit} without the list`);
  }
  // a phrase, spaces and all
  assert.equal(findSecondPerson('by  Dan  Pickering today', ['Dan Pickering']).length, 1);
  // the page's list does not switch off the built-in words
  assert.equal(findSecondPerson('you and Wright', ['Wright']).map(h => h.kind).sort().join(), 'forbidden,second-person');
  // the upper-case US exemption belongs to the country, not to a forbidden list
  assert.equal(findSecondPerson('Priced in US dollars', ['US']).length, 1);
});

test('the consumer\'s own fixture is a valid card and passes the lint with forbid="Wright"; a seeded copy carrying the word is refused', () => {
  const d = joinery();
  assert.deepEqual(validateIssue(d).errors, []);
  const r = lintIssue(d, { forbid: ['Wright'] });
  assert.deepEqual(r.hits, []);
  assert.ok(r.ok);
  assert.ok(r.read >= 60, `only ${r.read} strings were read`);
  const copy = joinery(); copy.lines[0].source.name = "Wright's reading of the road fuel prices";
  const bad = lintIssue(copy, { forbid: ['Wright'] });
  assert.equal(bad.ok, false);
  assert.equal(bad.hits[0].word, 'wright');
  const copy2 = joinery(); copy2.notYet[0].reason = 'Wright is still reading it.';
  assert.equal(lintIssue(copy2, { forbid: ['Wright'] }).ok, false);
  assert.equal(lintIssue(copy2).ok, true);
});

test('the consumer\'s fixture names no Wright, and is the shape the card reads: four windows, a null level, absent windows', () => {
  const d = joinery();
  assert.ok(!/wright/i.test(JSON.stringify(d)));
  const m = issueModel(d);
  assert.deepEqual(m.windows.map(w => w.label), ['Now', 'On the month', '3 months', '1 year']);
  const [diesel, timber, borrowing, van] = m.lines;
  assert.equal(diesel.now.text, '198.58p/l');
  assert.equal(diesel.changes[0].text, '+4.1p');
  assert.equal(diesel.changes[2].spoken, 'up 21.4 pence');
  assert.equal(timber.now.none, true);
  assert.equal(timber.changes[0].none, true);
  assert.equal(timber.changes[2].text, '−1.1%');
  assert.equal(borrowing.changes[0].text, '−0.08 pt');
  assert.equal(van.now.none, true);
  assert.ok(van.changes.every(c => c.none));
  assert.equal(diesel.source.url, 'https://www.gov.uk/government/statistics/weekly-road-fuel-prices');
  assert.equal(van.source.url, null);
});

// ── the production refusal line says nothing about the word or the place ──
test('the refusal a public reader sees names no word and no field; the detail for a developer does', () => {
  const lint = lintIssue(seeded());
  assert.equal(refusal(lint), REFUSED);
  assert.equal(REFUSED, 'This card could not be shown.');
  assert.deepEqual(findSecondPerson(refusal(lint)), []);
  assert.ok(!/your|source|label|method|“/i.test(refusal(lint)));
  assert.match(refusalDetail(lint), /“(your|we|our)”/);
  assert.match(refusalDetail(lint), /source line|method line|not yet/);
  const d = issue(); d.title = 'Wright';
  const f = lintIssue(d, { forbid: ['Wright'] });
  assert.equal(refusal(f), REFUSED);
  assert.match(refusalDetail(f), /forbidden word “wright”/);
  assert.equal(refusal(lintIssue(issue())), '', 'a clean card has no refusal');
});

// ── shape ──
test('the fixture is a valid issue', () => {
  const v = validateIssue(issue());
  assert.deepEqual(v.errors, []);
  assert.ok(v.ok);
});

test('validateIssue names what is wrong, in plain words, for each field', () => {
  const bad = [
    [d => { delete d.id; }, /code|id/],
    [d => { delete d.trade; }, /trade/],
    [d => { d.number = 0; }, /issue number/],
    [d => { d.sealedAt = 'yesterday'; }, /sealedAt/],
    [d => { d.nextIssueAt = '2026-02-30'; }, /nextIssueAt/],
    [d => { d.windows = []; }, /windows/],
    [d => { d.windows = ['m1', 'm1']; }, /windows/],
    [d => { d.windows = ['w2']; }, /windows/],
    [d => { d.lines = []; }, /lines/],
    [d => { d.lines[0].now.unit = 'bananas'; }, /now\.unit/],
    [d => { d.lines[0].now.value = 'lots'; }, /now\.value/],
    [d => { d.lines[0].now.asAt = 'last week'; }, /asAt/],
    [d => { d.lines[0].now.provisional = 'yes'; }, /provisional/],
    [d => { delete d.lines[0].now; }, /now/],
    [d => { d.lines[0].m3 = { amount: 'up', unit: 'p' }; }, /3 months/],
    [d => { d.lines[0].m3 = { amount: 1, unit: 'furlongs' }; }, /3 months/],
    [d => { delete d.lines[0].y1; }, /1 year window is missing/],
    [d => { d.lines[0].m1 = 4.1; }, /On the month/],
    [d => { d.lines[0].source.name = ''; }, /source name/],
    [d => { delete d.lines[0].source; }, /source/],
    [d => { d.lines[0].source.url = 'javascript:alert(1)'; }, /source url/],
    [d => { d.lines[0].source.retrievedAt = 'then'; }, /retrievedAt/],
    [d => { d.seal.hash = 'xyz'; }, /hash/],
    [d => { d.seal.verifyUrl = 'javascript:alert(1)'; }, /verifyUrl/],
    [d => { d.method.link.href = 'data:text/html,x'; }, /method/],
    [d => { d.notYet = 'wages'; }, /notYet/],
    [d => { d.notYet = [{ label: 'Wages' }]; }, /notYet/],
  ];
  for (const [edit, re] of bad) {
    const d = issue(); edit(d);
    const v = validateIssue(d);
    assert.equal(v.ok, false, edit.toString());
    assert.ok(v.errors.some(e => re.test(e)), `${edit}: ${v.errors.join(' | ')}`);
  }
  assert.equal(validateIssue(null).ok, false);
  assert.equal(validateIssue('x').ok, false);
});

test('a window absent from a line is an error, never a gap: the source publishes a figure or null', () => {
  const d = issue(); delete d.lines[2].m3;
  const v = validateIssue(d);
  assert.equal(v.ok, false);
  assert.match(v.errors[0], /Line 3: the 3 months window is missing; write null/);
});

test('a window the card does not list is ignored, even when the line carries it', () => {
  const d = issue(); d.windows = ['m3', 'y1']; d.lines[0].m1 = 'ignored, not even a number';
  assert.ok(validateIssue(d).ok);
  assert.deepEqual(issueModel(d).windows.map(w => w.label), ['Now', '3 months', '1 year']);
});

test('dp and changeDp are whole numbers from 0 to 4', () => {
  for (const [k, v] of [['dp', 500], ['dp', 'x'], ['dp', -1], ['dp', 1.5], ['changeDp', 5], ['changeDp', null], ['changeDp', '2']]) {
    const d = issue(); d.lines[0][k] = v;
    const r = validateIssue(d);
    assert.equal(r.ok, false, `${k}=${JSON.stringify(v)}`);
    assert.ok(r.errors.some(e => e.includes(k)), r.errors.join(' | '));
  }
  for (const v of [0, 1, 2, 4, undefined]) {
    const d = issue(); d.lines[0].dp = v; d.lines[0].changeDp = v;
    assert.ok(validateIssue(d).ok, String(v));
  }
  const d = issue(); d.lines[0].dp = 1; d.lines[0].changeDp = 3;
  const m = issueModel(d).lines[0];
  assert.equal(m.now.text, '198.6p/l');
  assert.equal(m.changes[0].text, '+4.100p');
});

test('a label or a source line that is too long is refused: 120 and 240 characters', () => {
  const ok = issue(); ok.lines[0].label = 'x'.repeat(120); ok.lines[0].source.name = 'y'.repeat(240); ok.lines[0].source.note = 'z'.repeat(240);
  assert.ok(validateIssue(ok).ok);
  for (const edit of [d => { d.lines[0].label = 'x'.repeat(121); }, d => { d.lines[0].source.name = 'y'.repeat(241); }, d => { d.lines[0].source.note = 'z'.repeat(241); }]) {
    const d = issue(); edit(d);
    const v = validateIssue(d);
    assert.equal(v.ok, false, edit.toString());
    assert.ok(v.errors.some(e => /longer than|at most/.test(e)), v.errors.join(' | '));
  }
  const d = issue(); d.lines[0].label = 'x'.repeat(5000); d.lines[0].source.name = 'y'.repeat(5000);
  assert.equal(validateIssue(d).errors.length, 2);
});

test('nextIssueAt, title, headline and method may be left out', () => {
  const d = issue(); delete d.nextIssueAt; delete d.method;
  assert.ok(validateIssue(d).ok);
  const m = issueModel(d);
  assert.equal(m.next, null);
  assert.equal(m.method, null);
  const html = issueHtml(m);
  assert.ok(!/sg-ic-method|sg-ic-next|sg-ic-titleband|sg-ic-headline/.test(html));
  d.nextIssueAt = null;
  assert.ok(validateIssue(d).ok);
});

// ── windows as data ──
test('the windows are whatever the data lists, in its order, after the level', () => {
  for (const keys of [['m1', 'm3', 'y1'], ['y1', 'm3'], ['m3'], ['m1', 'y1']]) {
    const d = issue(); d.windows = keys;
    const m = issueModel(d);
    const label = { m1: 'On the month', m3: '3 months', y1: '1 year' };
    assert.deepEqual(m.windows.map(w => w.label), ['Now', ...keys.map(k => label[k])]);
    for (const l of m.lines) assert.deepEqual(l.changes.map(c => c.key), keys);
    const html = issueHtml(m);
    assert.equal((html.match(/<dd /g) || []).length, m.lines.length * (keys.length + 1));
    assert.match(html, new RegExp(`data-windows="${keys.length + 1}"`));
  }
});

test('a window the source does not publish, and a null level, say "no figure": no gap, no dash, no interpolated value', () => {
  const m = issueModel(issue());
  const none = m.lines.flatMap(l => [l.now, ...l.changes]).filter(c => c.none);
  assert.equal(none.length, 6);
  for (const c of none) assert.ok(c.text === 'no figure' || c.word === 'no figure');
  const html = issueHtml(m);
  assert.equal((html.match(/<dd class="sg-ic-(?:fig|chg) sg-ic-none">no figure/g) || []).length, 6);
  const ddTexts = [...html.matchAll(/<dd [^>]*>([\s\S]*?)<\/dd>/g)].map(x => textOfHtml(x[1]));
  assert.ok(ddTexts.every(t => t.length > 1 && !/^[-–—−]$/.test(t)), ddTexts.join(' | '));
  assert.ok(!/<dd [^>]*>\s*<\/dd>/.test(html));
  // a null level: the figure is "no figure", with its date still said
  const pack = m.lines[3];
  assert.equal(pack.now.none, true);
  assert.equal(pack.now.text, 'no figure');
  assert.equal(pack.now.meta, 'as at Sep 2026');
  // nothing between two published windows is filled in
  const flour = m.lines[1];
  assert.deepEqual(flour.changes.map(c => c.none), [true, false, false]);
  assert.equal(flour.changes[0].text, '');
});

test('the faint ink is the stylesheet\'s for "no figure" only', () => {
  const css = readFileSync(join(here, 'issue-card.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /\.sg-ic-none\s*\{[^}]*color:\s*var\(--sg-text-faint\)/);
});

test('the level carries its date and says when it is provisional', () => {
  const m = issueModel(issue());
  assert.equal(m.lines[0].now.meta, 'as at 2 Nov 2026');
  assert.equal(m.lines[1].now.meta, 'as at Sep 2026, provisional');
  assert.equal(asAtDate('2026-09', { short: true }), 'Sep 2026');
  assert.equal(asAtDate('2026-09-02', { short: true }), '2 Sep 2026');
  assert.equal(asAtDate('2026-09'), 'September 2026');
  assert.equal(asAtDate('2026-09-02'), '2 September 2026');
  assert.equal(asAtDate('2026-13'), '');
  assert.equal(asAtDate('2026-02-30'), '');
  assert.ok(textOfHtml(issueHtml(m)).includes('as at Sep 2026, provisional'));
});

// ── the model: figures and changes come from intl.gb, never reformatted here ──
test('the model uses intl.gb for every figure and every change', () => {
  const m = issueModel(issue());
  const [diesel, flour, borrow, pack] = m.lines;
  assert.equal(diesel.now.text, '198.58p/l');
  assert.equal(diesel.now.spoken, '198.58 pence a litre');
  assert.equal(borrow.now.text, '6.55%');
  assert.equal(flour.now.text, '118.2');
  assert.equal(pack.now.text, 'no figure');
  const unit = { p: 'pence', percent: 'pct', points: 'pt' };
  for (const [i, line] of m.lines.entries()) {
    const d = issue().lines[i];
    for (const [k, key] of [[0, 'm1'], [1, 'm3'], [2, 'y1']]) {
      const w = d[key];
      if (w === null) { assert.equal(line.changes[k].none, true); continue; }
      const want = change(w.amount, unit[w.unit]);
      const got = line.changes[k];
      assert.equal(got.text, want.text);
      assert.equal(got.arrow, want.arrow);
      assert.equal(got.spoken, want.words);
    }
  }
  assert.equal(borrow.changes[0].text, '−0.08 pt');
  assert.equal(borrow.changes[0].spoken, 'down 0.08 points');
  assert.equal(diesel.changes[0].text, '+4.1p');
});

test('every unit the consumer writes is read: p/l, percent, points, index, p, pounds, pounds a year', () => {
  const d = joinery();
  d.lines[0].now.unit = 'pounds a year'; d.lines[0].now.value = 5400;
  assert.equal(issueModel(d).lines[0].now.text, '£5,400 a year');
  assert.match(issueModel(d).lines[0].now.spoken, / pounds a year$/);
  d.lines[0].now.unit = 'pounds'; d.lines[0].now.value = 1180;
  assert.equal(issueModel(d).lines[0].now.text, '£1,180');
  d.lines[0].m1 = { amount: 2, unit: 'pounds' };
  assert.equal(issueModel(d).lines[0].changes[0].text, '+£2');
});

test('a rise and a fall are the same size and colour: nothing in the markup is chosen by direction', () => {
  const m = issueModel(issue());
  const html = issueHtml(m);
  assert.ok(!/class="[^"]*(\bup\b|\bdown\b|\brise\b|\bfall\b|\bpos\b|\bneg\b|good|bad|red|green)/i.test(html));
  assert.ok(!/style=/.test(html));
  assert.ok(!/data-(dir|direction|tone|sign)/.test(html));
  const ch = m.lines.flatMap(l => l.changes).filter(c => !c.none && c.arrow);
  const rise = ch.find(c => c.arrow === '▲'), fall = ch.find(c => c.arrow === '▼');
  assert.ok(rise && fall);
  assert.deepEqual(Object.keys(rise).sort(), Object.keys(fall).sort());
  // the markup of a rise and of a fall differs only in the arrow, the sign, the figure and the word
  const mark = c => issueHtml({ ...m, lines: [{ ...m.lines[0], changes: [c, c, c] }] });
  const norm = (h, c) => h.replaceAll(c.spoken, 'S').replaceAll(c.text, 'T').replaceAll(c.arrow, 'A').replaceAll(c.word, 'W');
  assert.equal(norm(mark(rise), rise), norm(mark(fall), fall));
});

test('a line that rose over one window and fell over another shows both, at one weight', () => {
  const m = issueModel(issue());
  const flour = m.lines[1];
  assert.deepEqual(flour.changes.filter(c => !c.none).map(c => c.arrow), ['▲', '▼']);
  const html = issueHtml(m);
  const row = html.split('<li class="sg-ic-line">')[2];
  assert.ok(row.includes('+2.1%') && row.includes('−1.1%'));
  const cells = [...row.matchAll(/<dd class="(sg-ic-chg[^"]*)">/g)].map(x => x[1]);
  assert.deepEqual(cells, ['sg-ic-chg sg-ic-none', 'sg-ic-chg', 'sg-ic-chg']);
});

test('a change of nothing says "no change" with no arrow and no sign', () => {
  const zero = issueModel(issue()).lines[3].changes[1];
  assert.equal(zero.arrow, '');
  assert.equal(zero.word, 'no change');
  assert.equal(zero.none, false);
});

test('the words: up, down or no change, with the arrow and the sign agreeing', () => {
  const m = issueModel(issue());
  for (const c of m.lines.flatMap(l => l.changes).filter(c => !c.none)) {
    if (c.arrow === '▲') { assert.equal(c.word, 'up'); assert.ok(c.text.startsWith('+')); }
    else if (c.arrow === '▼') { assert.equal(c.word, 'down'); assert.ok(c.text.startsWith('−')); }
    else assert.equal(c.word, 'no change');
  }
});

test('there is no composite number: one figure per window per line, nothing summed', () => {
  const m = issueModel(issue());
  assert.deepEqual(Object.keys(m).sort(), ['headline', 'issueLine', 'lines', 'method', 'next', 'notYet', 'seal', 'title', 'tradeLine', 'windows'].sort());
  const html = issueHtml(m);
  assert.equal((html.match(/<dd /g) || []).length, m.lines.length * 4);
  const chrome = textOfHtml(html.replace(/<p class="sg-ic-src"[\s\S]*?<\/p>/g, ''));
  assert.ok(!/average|overall|total|combined|composite|index of|all costs/i.test(chrome), chrome);
});

test('every line has its source under it, with its link where the source has one', () => {
  const html = issueHtml(issueModel(issue()));
  assert.equal((html.match(/class="sg-ic-src"/g) || []).length, 4);
  const text = textOfHtml(html);
  for (const l of issue().lines) assert.ok(text.includes(l.source.name), l.key);
  assert.ok(html.includes('<a href="https://www.gov.uk/government/statistics/weekly-road-fuel-prices">DESNZ weekly road fuel prices</a>. Week of 2 Nov 2026.'));
  assert.ok(html.includes('Placeholder: a monthly flour price index for small bakeries.'), 'a source without a link is plain text');
  assert.equal((html.match(/<a href="https:\/\/(www\.gov|www\.bank)/g) || []).length, 2);
});

test('placeholder marks show only when the page says it is a demo', () => {
  const plain = textOfHtml(issueHtml(issueModel(issue()))).replace(/Placeholder:/g, '');
  const demo = textOfHtml(issueHtml(issueModel(issue()), { demo: true }));
  assert.ok(!/placeholder/i.test(plain));
  assert.ok((demo.match(/placeholder/gi) || []).length >= 8);
  const m = issueModel(issue());
  assert.equal(m.lines[0].now.placeholder, false);
  assert.equal(m.lines[0].changes[0].placeholder, true);
  assert.equal(m.lines[1].now.placeholder, true);
});

test('a notYet item that ends in a full stop makes no ".."', () => {
  const d = issue();
  d.notYet = [{ label: 'Wages.', reason: 'Not yet on the card.' }, { label: 'Insurance', reason: 'No public series found' }];
  const text = textOfHtml(issueHtml(issueModel(d)));
  assert.ok(!text.includes('..'), text);
  assert.ok(text.includes('Wages. Not yet on the card.') && text.includes('Insurance. No public series found.'), text);
  d.lines[0].source.name = 'DESNZ.'; d.lines[0].source.note = 'Week of 2 Nov.';
  assert.ok(!textOfHtml(issueHtml(issueModel(d))).includes('..'));
});

test('markup is escaped: a data string cannot add elements', () => {
  const d = issue(); d.lines[0].label = '<img src=x onerror=alert(1)> & "q"'; d.title = '</h2><script>1</script>';
  d.lines[1].source.url = 'https://x.example/"onmouseover="alert(1)';
  d.trade = '<b>bold</b>';
  const html = issueHtml(issueModel(d));
  assert.ok(!/<img/.test(html) && !/<script/.test(html) && !/<b>/.test(html));
  assert.ok(!/"onmouseover=/.test(html.replace(/&quot;/g, '')) || /&quot;onmouseover=/.test(html));
  assert.ok(html.includes('&lt;img src=x'));
  assert.ok(textOfHtml(html).includes('<img src=x onerror=alert(1)> & "q"'));
});

// ── the head, the title and the foot ──
test('the title is a tracked-capitals band between two rules, and is only drawn when there is one', () => {
  const none = issueHtml(issueModel(issue()));
  assert.ok(!none.includes('sg-ic-titleband'));
  assert.match(none, /aria-labelledby="sg-ic-issue"/);
  const d = issue(); d.title = 'Cost card';
  const html = issueHtml(issueModel(d));
  assert.match(html, /<div class="sg-ic-titleband"><h2 class="sg-ic-pub" id="sg-ic-title" data-slot="title">Cost card<\/h2><\/div>/);
  assert.match(html, /aria-labelledby="sg-ic-title"/);
  const slotted = issueHtml(issueModel(issue()), { titleSlot: true });
  assert.match(slotted, /<h2 class="sg-ic-pub" id="sg-ic-title" data-slot="title"><\/h2>/);
  const css = readFileSync(join(here, 'issue-card.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /\.sg-ic-titleband\s*\{[^}]*border-block-start:\s*4px[^}]*border-block-end:\s*1px/);
  assert.match(css, /\.sg-ic-pub\s*\{(?=[^}]*text-transform:\s*uppercase)(?=[^}]*letter-spacing)/);
});

test('the head says the issue, the date it was sealed, and the trade and nation in words', () => {
  const m = issueModel(issue());
  assert.equal(m.issueLine, 'Issue 3 · 4 November 2026');
  assert.equal(m.tradeLine, 'Bakery · England');
  assert.equal(issueModel(joinery()).issueLine, 'Issue 11 · 4 November 2026');
  assert.equal(issueModel(joinery()).tradeLine, 'Joinery · England');
  const d = issue(); d.nation = 'northern-ireland'; d.sealedAt = '2026-11-04T23:30:00Z';
  assert.equal(issueModel(d).tradeLine, 'Bakery · Northern Ireland');
  d.sealedAt = '2026-06-30T23:30:00Z';
  assert.equal(issueModel(d).issueLine, 'Issue 3 · 1 July 2026', 'the sealed day is the UK day');
});

test('the foot keeps the code and the verify address on the left and the seal on the right', () => {
  const html = issueHtml(issueModel(issue()));
  const foot = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  const left = foot.indexOf('sg-ic-seal-text'), right = foot.indexOf('sg-ic-seal-mark');
  assert.ok(left > -1 && right > left);
  const text = foot.slice(left, right);
  assert.ok(text.includes('BK-BAK-ENG-2611') && text.includes('cards.example/c/BK-BAK-ENG-2611') && text.includes('4 November 2026, 09:00 GMT') && text.includes('bff6d511'));
  assert.ok(foot.slice(right).includes('<sg-qr value="https://cards.example/c/BK-BAK-ENG-2611"'));
  assert.ok(foot.slice(right).includes('data-slot="seal"'));
  const css = readFileSync(join(here, 'issue-card.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /\.sg-ic-seal\s*\{[^}]*grid-template-columns:\s*1fr auto/);
});

test('ornament places ship a plain hairline, and are marked for the page\'s artwork', () => {
  const html = issueHtml(issueModel(issue()));
  const rules = html.match(/<div class="sg-ic-rule" data-slot="rule" aria-hidden="true"><hr class="sg-ic-hair"><\/div>/g) || [];
  assert.equal(rules.length, 2);
  assert.match(html, /<div class="sg-ic-border" data-slot="border" aria-hidden="true"><hr class="sg-ic-hair"><\/div>/);
  const d = issue(); delete d.notYet; delete d.nextIssueAt;
  assert.equal((issueHtml(issueModel(d)).match(/data-slot="rule"/g) || []).length, 1, 'no empty section to rule off');
});

// ── the seal line ──
test('shortHash: the first eight hex characters, lower case, a sha256: prefix dropped', () => {
  assert.equal(shortHash('BFF6D511617A86456600DF7ED73E8517FAF'), 'bff6d511');
  assert.equal(shortHash('sha256:bff6d511617a'), 'bff6d511');
  assert.equal(shortHash('abc'), '');
  assert.equal(shortHash('zzzzzzzzzz'), '');
  assert.equal(shortHash(null), '');
});

test('dates: written out in British English, from the calendar day as given', () => {
  assert.equal(longDate('2026-11-11'), '11 November 2026');
  assert.equal(longDate('2026-12-09', { weekday: true }), 'Wednesday 9 December 2026');
  assert.equal(longDate('2027-01-06', { weekday: true }), 'Wednesday 6 January 2027');
  assert.equal(longDate('2026-02-30'), '');
  assert.equal(longDate('nope'), '');
});

test('londonTime: the sealed instant in UK clock time, with GMT or BST named', () => {
  assert.equal(londonTime('2026-11-11T09:00:00Z'), '11 November 2026, 09:00 GMT');
  assert.equal(londonTime('2026-07-01T09:00:00Z'), '1 July 2026, 10:00 BST');
  assert.equal(londonTime('2026-07-01T10:00:00+01:00'), '1 July 2026, 10:00 BST');
  assert.equal(londonTime('2026-03-29T00:59:00Z'), '29 March 2026, 00:59 GMT');
  assert.equal(londonTime('2026-03-29T01:00:00Z'), '29 March 2026, 02:00 BST');
  assert.equal(londonTime('later'), '');
});

test('the seal line carries the sealed time, the short hash and the verify link', () => {
  const html = issueHtml(issueModel(issue()));
  const text = textOfHtml(html);
  assert.ok(text.includes('4 November 2026, 09:00 GMT'));
  assert.ok(text.includes('bff6d511'));
  assert.ok(text.includes('cards.example/c/BK-BAK-ENG-2611'));
  assert.ok(html.includes('href="https://cards.example/c/BK-BAK-ENG-2611"'));
  assert.ok(html.includes('<sg-qr value="https://cards.example/c/BK-BAK-ENG-2611"'));
});

test('the whole rendered card is clean of the second person, and the lint saw it', () => {
  const text = textOfHtml(issueHtml(issueModel(issue())));
  assert.deepEqual(findSecondPerson(text), []);
  assert.ok(text.length > 800);
});

// ── no motion, radius or shadow, anywhere in the source ──
test('the stylesheet has no radius, shadow, transition or animation', () => {
  const css = readFileSync(join(here, 'issue-card.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(css.length > 500, 'the stylesheet is empty');
  for (const word of ['border-radius', 'box-shadow', 'text-shadow', 'backdrop-filter']) {
    const re = new RegExp(`${word}\\s*:[ \\t]*(?![ \\t])(?!none\\b|0(px)?\\b)`);
    assert.ok(!re.test(css), `${word} appears with a value`);
  }
  assert.ok(!/@keyframes|animation\s*:|animation-name|transition\s*:|transition-property|scroll-behavior\s*:\s*smooth/.test(css));
});

test('print sets the up and down word at 0.8em of the figure: 7 pt or more in A6, 8 pt base', () => {
  const css = readFileSync(join(here, 'issue-card.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const print = css.slice(css.indexOf('@media print {'));
  const m = [...print.matchAll(/\.sg-ic-chg \.sg-ic-word\s*\{[^}]*font-size:\s*([\d.]+)em/g)];
  assert.ok(m.length >= 1);
  const base = 8, fig = Math.min(...[...print.matchAll(/\.sg-ic-w dd\s*\{\s*font-size:\s*([\d.]+)em/g)].map(x => +x[1]));
  for (const w of m) assert.ok(base * fig * +w[1] >= 7, `${base} x ${fig} x ${w[1]} = ${(base * fig * +w[1]).toFixed(2)} pt`);
});
