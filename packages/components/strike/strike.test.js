import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { STRUCK, REPLACED, NO_DATE, dateOf, onDate, strikeModel } from './strike.core.js';
import { palettes, roleHex, contrast, themes, over, toRgb } from '../../tokens/tokens.js';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, 'strike.css'), 'utf8');

// ── the date ──
test('a date is an ISO date or time; anything else is no date', () => {
  assert.equal(dateOf('2026-11-08'), '2026-11-08');
  assert.equal(dateOf('2026-11-08T09:00:00Z'), '2026-11-08');
  for (const bad of ['', null, undefined, 'yesterday', '8 Nov 2026', '2026-13-40', '2026-02-30', 12, {}]) assert.equal(dateOf(bad), '', String(bad));
});
test('dates read in en-GB, in UTC so they never slip a day', () => {
  assert.equal(onDate('2026-11-08'), '8 Nov 2026');
  assert.equal(onDate('2026-01-01T00:30:00+05:30'), '31 Dec 2025');
  assert.equal(onDate('nonsense'), '');
});

// ── the model ──
test('old and new with a date: ok, and the spoken form is "Previous: … Corrected: …"', () => {
  const m = strikeModel({ old: 'Opens at 9', new: 'Opens at 10', date: '2026-11-08' });
  assert.equal(m.ok, true);
  assert.equal(m.view.spoken, 'Previous: Opens at 9, Corrected: Opens at 10');
  assert.equal(m.view.dateText, '8 Nov 2026');
  assert.equal(m.view.struck, STRUCK);
  assert.equal(m.view.replaced, REPLACED);
});
test('a missing or bad date marks the element invalid with a visible line, not a silent render', () => {
  for (const date of [undefined, '', 'soon', '2026-99-99']) {
    const m = strikeModel({ old: 'a', new: 'b', date });
    assert.equal(m.ok, false, String(date));
    assert.equal(m.reason, 'no-date');
    assert.equal(m.line, NO_DATE);
    assert.ok(NO_DATE.length > 20 && !/[!]/.test(NO_DATE));
  }
});
test('no old text, or no new text, is refused: a strike needs both', () => {
  assert.equal(strikeModel({ old: '', new: 'b', date: '2026-11-08' }).reason, 'incomplete');
  assert.equal(strikeModel({ old: 'a', new: '   ', date: '2026-11-08' }).reason, 'incomplete');
  assert.equal(strikeModel(undefined).reason, 'incomplete');
});
test('hostile strings stay text: the model returns them as they came, for textContent', () => {
  const evil = '<img src=x onerror=alert(1)>', link = 'javascript:alert(1)';
  const m = strikeModel({ old: evil, new: link, date: '2026-11-08' });
  assert.equal(m.view.old, evil);
  assert.equal(m.view.new, link);
  assert.equal(m.view.spoken, `Previous: ${evil}, Corrected: ${link}`);
});
test('the default words are plain: no exclamation mark, no emoji, no em dash', () => {
  for (const s of [STRUCK, REPLACED, NO_DATE]) assert.ok(!/[!—]|\p{Extended_Pictographic}/u.test(s), s);
});

// ── contrast: the struck text is still legible, AA (4.5:1), every palette, theme and surface ──
// The colours are read from strike.css, so the test checks what the stylesheet says.
const COLOUR = cls => css.match(new RegExp(String.raw`${cls}[^{]*\{[^}]*?(?<![-\w])color:\s*([^;]+);`))?.[1];
function inkOf(cls, roles) {
  const decl = COLOUR(cls);
  assert.ok(decl, `strike.css sets no colour for ${cls}`);
  const one = decl.match(/^var\(--sg-([\w-]+)\)$/);
  if (one) return toRgb(roles[one[1]]);
  const mix = decl.match(/^color-mix\(in srgb,\s*var\(--sg-([\w-]+)\)\s+(\d+)%,\s*var\(--sg-([\w-]+)\)\)$/);
  assert.ok(mix, `strike.css colour for ${cls} is neither a token nor a srgb mix of two: ${decl}`);
  return over(roles[mix[1]], +mix[2] / 100, roles[mix[3]]);
}
const SURFACES = ['surface', 'surface-raised', 'surface-sunk'];
const PARTS = { old: '\.sg-strike-old', new: '\.sg-strike-new', date: '\.sg-strike-date' };

/** Every (palette, theme, surface, part) below `min`, and the lowest ratio seen. `plant` replaces a part's ink to prove the check can fail. */
export function contrastFailures({ plant = {}, min = 4.5 } = {}) {
  const bad = []; let lowest = { ratio: 99, at: '' };
  for (const palette of Object.keys(palettes)) for (const theme of themes) {
    const roles = roleHex(palette, theme);
    for (const [part, cls] of Object.entries(PARTS)) for (const s of SURFACES) {
      const ink = plant[part] ? toRgb(plant[part]) : inkOf(cls, roles);
      const ratio = contrast(ink, toRgb(roles[s]));
      if (ratio < lowest.ratio) lowest = { ratio, at: `${palette}/${theme}/${part} on ${s}` };
      if (ratio < min) bad.push(`${palette}/${theme}/${part} on ${s}: ${ratio.toFixed(2)}`);
    }
  }
  bad.lowest = lowest;
  return bad;
}
// STRIKE_PLANT=#a9a9a9 plants a pale grey on the struck text for this run only (no token is touched).
test('the struck text, the new text and the date each meet AA (4.5:1) on every surface, palette and theme', () => {
  const bad = contrastFailures({ plant: process.env.STRIKE_PLANT ? { old: process.env.STRIKE_PLANT } : {} });
  console.log(`lowest: ${bad.lowest.ratio.toFixed(2)}:1 at ${bad.lowest.at}`);
  assert.deepEqual([...bad], []);
});
test('the contrast check can fail: a pale grey planted on the struck text goes red on cream', () => {
  const bad = contrastFailures({ plant: { old: '#a9a9a9' } });
  assert.ok(bad.some(b => b.includes('susegad/light/old')), 'a pale grey on cream must fail');
  assert.ok(!bad.some(b => /\/new |\/date /.test(b)), 'planting the old text leaves the others alone');
});
test('the struck text is told apart by more than colour: it carries a line-through', () => {
  const rule = css.match(/\.sg-strike-old[^{]*\{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /text-decoration:[^;]*line-through|text-decoration-line:\s*line-through/);
});
test('a strike is a document line: no radius, no shadow, no animation, no transition in the stylesheet', () => {
  assert.ok(!/border-radius:\s*[1-9]/.test(css));
  assert.ok(!/box-shadow:(?!\s*none)/.test(css));
  assert.ok(!/@keyframes|animation:(?!\s*none)|transition:(?!\s*none)/.test(css));
});
