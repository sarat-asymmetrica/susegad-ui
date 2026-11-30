import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { HEAD, LABELS, READ, SHOW, INCOMPLETE, FIELDS, dateOf, onDate, variantOf, erratumModel, createOnce } from './erratum.core.js';
import { palettes, roleHex, contrast, themes, toRgb } from '../../tokens/tokens.js';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, 'erratum.css'), 'utf8');
const good = () => ({ said: 'Reception opens at 9 am.', true: 'Reception opens at 10 am.', why: 'The winter timetable started on 1 Nov.', changes: 'Early arrivals wait in the courtyard until 10.', by: 'Asha, front desk', date: '2026-11-08' });

// ── dates and variants ──
test('a date is a real ISO day; dates read in en-GB in UTC', () => {
  assert.equal(dateOf('2026-11-08'), '2026-11-08');
  assert.equal(dateOf('2026-02-30'), '');
  assert.equal(dateOf('soon'), '');
  assert.equal(onDate('2026-11-08'), '8 Nov 2026');
});
test('the variant is page (default) or public; anything else is page', () => {
  assert.equal(variantOf(null), 'page');
  assert.equal(variantOf('public'), 'public');
  assert.equal(variantOf('PUBLIC'), 'public');
  assert.equal(variantOf('sticky'), 'page');
});

// ── the model ──
test('a complete correction says what was said, what is true, why, what it changes, who and when', () => {
  const m = erratumModel(good());
  assert.equal(m.ok, true);
  assert.deepEqual(m.view.rows.map(r => r.key), ['said', 'true', 'why', 'changes']);
  assert.deepEqual(m.view.rows.map(r => r.label), ['Previously stated', 'Corrected to', 'Reason', 'Impact']);
  assert.equal(m.view.by.name, 'Asha, front desk');
  assert.equal(m.view.by.dateText, '8 Nov 2026');
  assert.equal(m.view.head, HEAD);
  assert.equal(m.view.variant, 'page');
});
test('every field is needed: a missing one is named, with a visible line', () => {
  for (const f of FIELDS) {
    const d = good(); delete d[f];
    const m = erratumModel(d);
    assert.equal(m.ok, false, f);
    assert.equal(m.reason, 'incomplete');
    assert.deepEqual(m.missing, [f]);
    assert.equal(m.line, INCOMPLETE);
  }
  assert.equal(erratumModel(undefined).ok, false);
  assert.equal(erratumModel({ ...good(), date: 'yesterday' }).missing.join(), 'date');
  assert.equal(erratumModel({ ...good(), why: '   ' }).missing.join(), 'why');
});
test('hostile strings come back untouched, for textContent', () => {
  const evil = '<img src=x onerror=alert(1)>', link = 'javascript:alert(1)';
  const m = erratumModel({ ...good(), said: evil, true: link, by: evil });
  assert.equal(m.ok, true);
  assert.equal(m.view.rows[0].text, evil);
  assert.equal(m.view.rows[1].text, link);
  assert.equal(m.view.by.name, evil);
  assert.ok(m.view.announcement.includes(evil));
});
test('the announcement is one sentence naming what is true and what was said', () => {
  const m = erratumModel(good());
  assert.equal(m.view.announcement, 'Correction: Reception opens at 10 am. Previously stated: Reception opens at 9 am.');
});
test('the public variant has no Read button and does not announce', () => {
  const m = erratumModel({ ...good(), variant: 'public' });
  assert.equal(m.view.variant, 'public');
  assert.equal(m.view.read, null);
  assert.equal(m.view.announcement, '');
  assert.equal(erratumModel(good()).view.read, READ);
});
test('the compact line (shown after Read) carries the true text and the date', () => {
  assert.equal(erratumModel(good()).view.compact, 'Correction, 8 Nov 2026: Reception opens at 10 am.');
});
test('the default words are plain: no exclamation mark, no emoji, no em dash, no reassurance by negation', () => {
  for (const s of [HEAD, READ, SHOW, INCOMPLETE, ...Object.values(LABELS)]) assert.ok(!/[!—]|\p{Extended_Pictographic}|worry|no need/iu.test(s), s);
});

// ── announced once ──
test('createOnce: the same correction is announced once, however many times it is offered', () => {
  const said = []; const once = createOnce(t => said.push(t));
  const m = erratumModel(good());
  for (let i = 0; i < 5; i++) once.offer(m);
  assert.equal(said.length, 1);
  assert.equal(said[0], m.view.announcement);
});
test('createOnce: a different correction is a new announcement; an empty one (public) never is', () => {
  const said = []; const once = createOnce(t => said.push(t));
  once.offer(erratumModel(good()));
  once.offer(erratumModel({ ...good(), true: 'Reception opens at 11 am.' }));
  once.offer(erratumModel({ ...good(), variant: 'public' }));
  once.offer(erratumModel({}));
  assert.equal(said.length, 2);
});

// ── contrast: AA (4.5:1) on every surface the slip can sit on, every palette and theme ──
const COLOUR = cls => css.match(new RegExp(String.raw`${cls}[^{]*\{[^}]*?(?<![-\w])color:\s*var\(--sg-([\w-]+)\)\s*;`))?.[1];
const PARTS = { text: '\\.sg-erratum-note', label: '\\.sg-erratum-label', by: '\\.sg-erratum-by', compact: '\\.sg-erratum-compact', button: '\\.sg-erratum-read' };
export function contrastFailures({ plant = {}, min = 4.5 } = {}) {
  const bad = []; let lowest = { ratio: 99, at: '' };
  for (const palette of Object.keys(palettes)) for (const theme of themes) {
    const roles = roleHex(palette, theme);
    for (const [part, cls] of Object.entries(PARTS)) for (const s of ['surface', 'surface-raised', 'surface-sunk']) {
      const role = COLOUR(cls);
      assert.ok(role || plant[part], `erratum.css sets no colour for ${cls}`);
      const ink = plant[part] ? toRgb(plant[part]) : toRgb(roles[role]);
      const ratio = contrast(ink, toRgb(roles[s]));
      if (ratio < lowest.ratio) lowest = { ratio, at: `${palette}/${theme}/${part} on ${s}` };
      if (ratio < min) bad.push(`${palette}/${theme}/${part} on ${s}: ${ratio.toFixed(2)}`);
    }
  }
  bad.lowest = lowest;
  return bad;
}
test('the slip text meets AA on every surface, palette and theme', () => {
  const bad = contrastFailures();
  console.log(`lowest: ${bad.lowest.ratio.toFixed(2)}:1 at ${bad.lowest.at}`);
  assert.deepEqual([...bad], []);
});
test('the contrast check can fail: a pale grey planted on the labels goes red on cream', () => {
  const bad = contrastFailures({ plant: { label: '#a9a9a9' } });
  assert.ok(bad.some(b => b.includes('susegad/light/label')));
  assert.ok(!bad.some(b => /\/text |\/by |\/compact |\/button /.test(b)));
});

// ── the document rules, read from the stylesheet ──
test('no radius, no shadow, no animation, no transition, no keyframes', () => {
  assert.ok(!/border-radius:\s*[1-9]/.test(css));
  assert.ok(!/box-shadow:(?!\s*none)/.test(css));
  assert.ok(!/@keyframes|animation:(?!\s*none)|transition:(?!\s*none)/.test(css));
});
test('the tilt is a static transform in warm and playful, not in quiet, and print flattens it', () => {
  assert.match(css, /data-skin="warm"\][^{]*\{[^}]*transform:\s*rotate\(/);
  assert.match(css, /data-skin="playful"\][^{]*\{[^}]*transform:\s*rotate\(/);
  assert.ok(!/data-skin="quiet"\][^{]*\{[^}]*transform/.test(css));
  assert.match(css, /@media print[^]*transform:\s*none/);
});

// ── Wright UI findings: compact per-line correction shape ──
test('erratum accepts compact per-line { lineKey, window, printed, corrected, date } shape', () => {
  const m = erratumModel({ lineKey: 'diesel', window: 'm3', printed: '148.2p/l', corrected: '146.9p/l', date: '2026-11-11', variant: 'public' });
  assert.equal(m.ok, true);
  assert.equal(m.view.rows.find(r => r.key === 'said').text, '148.2p/l');
  assert.equal(m.view.rows.find(r => r.key === 'true').text, '146.9p/l');
  assert.match(m.view.rows.find(r => r.key === 'why').text, /diesel \(m3\)/);
});
