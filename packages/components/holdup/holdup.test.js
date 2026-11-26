import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { STRINGS, TARGET_PX, MAX_SCALE, hasNumeral, numeralScale, dismissesOnClick, dismissesOnKey, labels } from './holdup.core.js';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, 'holdup.css'), 'utf8');

test('a numeral is a digit of any script', () => {
  assert.equal(hasNumeral('198.58p/l'), true);
  assert.equal(hasNumeral('Nothing here'), false);
  assert.equal(hasNumeral('९८'), true);
  assert.equal(hasNumeral(''), false);
  assert.equal(hasNumeral(null), false);
});

test('the target is 24 px, and a child already at or over it is left alone', () => {
  assert.equal(TARGET_PX, 24);
  assert.equal(numeralScale(24), 1);
  assert.equal(numeralScale(36), 1);
});

test('a smaller child is scaled so its smallest numeral lands on 24 px', () => {
  assert.equal(numeralScale(12), 2);
  assert.ok(Math.abs(numeralScale(18) * 18 - 24) < 0.02);
  assert.ok(numeralScale(18) * 18 >= 24, 'rounded up, never down');
});

test('a child with no measurable numeral, or nonsense sizes, is not scaled; a tiny one is capped', () => {
  for (const bad of [0, -3, NaN, Infinity, undefined, null, 'x']) assert.equal(numeralScale(bad), 1, String(bad));
  assert.equal(numeralScale(2), MAX_SCALE);
});

test('a tap on plain content dismisses; a tap on a link, button or field inside the child does not', () => {
  assert.equal(dismissesOnClick({ tag: 'p' }), true);
  assert.equal(dismissesOnClick({ tag: 'dialog' }), true);
  assert.equal(dismissesOnClick({ tag: 'span', insideInteractive: false }), true);
  for (const tag of ['a', 'button', 'input', 'select', 'textarea', 'summary', 'label']) assert.equal(dismissesOnClick({ tag }), false, tag);
  assert.equal(dismissesOnClick({ tag: 'span', insideInteractive: true }), false);
  assert.equal(dismissesOnClick({ tag: 'div', editable: true }), false);
});

test('Enter and Space dismiss only on the dialog itself, never on a repeat, never with a modifier', () => {
  assert.equal(dismissesOnKey({ key: 'Enter', onDialog: true }), true);
  assert.equal(dismissesOnKey({ key: ' ', onDialog: true }), true);
  assert.equal(dismissesOnKey({ key: 'Enter', onDialog: false }), false);
  assert.equal(dismissesOnKey({ key: 'Enter', onDialog: true, repeat: true }), false);
  assert.equal(dismissesOnKey({ key: 'Enter', onDialog: true, ctrl: true }), false);
  assert.equal(dismissesOnKey({ key: 'a', onDialog: true }), false);
});

test('labels: the defaults, trimmed overrides, and a hostile string kept as text', () => {
  assert.deepEqual(labels({}), { open: STRINGS.open, dialog: STRINGS.dialog });
  assert.deepEqual(labels({ label: '  Hold up  ', dialogLabel: 'Booking' }), { open: 'Hold up', dialog: 'Booking' });
  const evil = '<img src=x onerror=alert(1)>';
  assert.equal(labels({ label: evil }).open, evil);
});

test('default strings: British, sentence case, no exclamation mark, no emoji, no em dash', () => {
  for (const s of Object.values(STRINGS)) {
    assert.ok(!/[!—]|\p{Extended_Pictographic}/u.test(s), s);
    assert.match(s, /^[A-Z][a-z]/);
  }
});

test('the stylesheet keeps the safe areas on all four sides, paints the dialog itself, and has no motion', () => {
  for (const side of ['top', 'right', 'bottom', 'left']) assert.match(css, new RegExp(`env\\(safe-area-inset-${side}`), side);
  assert.match(css, /inset:\s*0/);
  assert.match(css, /width:\s*100%/);
  assert.match(css, /height:\s*100%/);
  assert.match(css, /overscroll-behavior:\s*contain/);
  assert.match(css, /animation:\s*none\s*!important/);
  assert.match(css, /transition:\s*none\s*!important/);
  assert.ok(!/@keyframes|animation-name|animation:\s*(?!none\b)[a-z]/.test(css), 'no animation of its own');
  assert.ok(!/\bdvh\b/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'no dvh: WebKit bugs 281063 and 261185');
});
