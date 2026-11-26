import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, mode, slots, covered, keyboardUp, reserve, dockState } from './thumb-dock.core.js';

// ── docked or in the page flow ──
test('a phone-width screen docks the bar; a wide one leaves it in the flow', () => {
  assert.equal(mode({ viewport: 390 }), 'dock');
  assert.equal(mode({ viewport: 639 }), 'dock');
  assert.equal(mode({ viewport: 640 }), 'flow');
  assert.equal(mode({ viewport: 1440 }), 'flow');
});
test('the breakpoint can be moved, and is exact to the pixel', () => {
  assert.equal(mode({ viewport: 700, breakpoint: 720 }), 'dock');
  assert.equal(mode({ viewport: 720, breakpoint: 720 }), 'flow');
});
test('a width nobody could measure leaves the bar in the flow, never docked on a guess', () => {
  for (const v of [NaN, undefined, null, 0, -5, Infinity]) assert.equal(mode({ viewport: v }), 'flow', String(v));
});

// ── up to two buttons ──
test('one or two buttons are all shown', () => {
  assert.deepEqual(slots(0), { shown: 0, refused: 0 });
  assert.deepEqual(slots(1), { shown: 1, refused: 0 });
  assert.deepEqual(slots(2), { shown: 2, refused: 0 });
});
test('a third button and beyond are refused, and the count says how many', () => {
  assert.deepEqual(slots(3), { shown: 2, refused: 1 });
  assert.deepEqual(slots(5), { shown: 2, refused: 3 });
  assert.equal(DEFAULTS.max, 2);
});
test('a count that is not a whole number of buttons shows none', () => {
  assert.deepEqual(slots(NaN), { shown: 0, refused: 0 });
  assert.deepEqual(slots(-1), { shown: 0, refused: 0 });
});

// ── the on-screen keyboard, read from the visual viewport ──
test('covered is what the layout viewport has and the visual viewport has not', () => {
  assert.equal(covered({ layout: 844, visual: 500 }), 344);
  assert.equal(covered({ layout: 844, visual: 844 }), 0);
  assert.equal(covered({ layout: 844, visual: 900 }), 0);
});
test('pinch zoom shrinks the visual viewport in CSS pixels and is not a keyboard', () => {
  assert.equal(covered({ layout: 844, visual: 422, scale: 2 }), 0);
  assert.equal(keyboardUp({ layout: 844, visual: 422, scale: 2 }), false);
});
test('a keyboard (about a third of the screen) is up', () => {
  assert.equal(keyboardUp({ layout: 844, visual: 500 }), true);
  assert.equal(keyboardUp({ layout: 390, visual: 190 }), true);
});
test('a browser toolbar sliding away (under 100 px) is not a keyboard', () => {
  assert.equal(keyboardUp({ layout: 844, visual: 790 }), false);
  assert.equal(keyboardUp({ layout: 844, visual: 760 }), false);
});
test('the threshold is the larger of 150 px and a fifth of the layout height, to the pixel', () => {
  assert.equal(keyboardUp({ layout: 844, visual: 844 - 168 }), false); // 20% of 844 is 168.8
  assert.equal(keyboardUp({ layout: 844, visual: 844 - 169 }), true);
  assert.equal(keyboardUp({ layout: 600, visual: 600 - 149 }), false);
  assert.equal(keyboardUp({ layout: 600, visual: 600 - 150 }), true);
});
test('once up, the keyboard stays up until the covered height falls below half the threshold (no flicker)', () => {
  assert.equal(keyboardUp({ layout: 844, visual: 844 - 120, was: true }), true);
  assert.equal(keyboardUp({ layout: 844, visual: 844 - 120, was: false }), false);
  assert.equal(keyboardUp({ layout: 844, visual: 844 - 80, was: true }), false);
});
test('where the VirtualKeyboard API reports a height, the keyboard is up whatever the visual viewport says', () => {
  assert.equal(keyboardUp({ layout: 844, visual: 844, virtual: 300 }), true);
  assert.equal(keyboardUp({ layout: 844, visual: 844, virtual: 0 }), false);
});
test('measurements that are not numbers never hide the bar', () => {
  assert.equal(keyboardUp({ layout: NaN, visual: 500 }), false);
  assert.equal(keyboardUp({ layout: 844, visual: undefined }), false);
  assert.equal(keyboardUp({}), false);
});

// ── the space the page keeps for the bar ──
test('docked, the page keeps the bar\'s own height, whole pixels, rounded up', () => {
  assert.equal(reserve({ mode: 'dock', height: 124 }), 124);
  assert.equal(reserve({ mode: 'dock', height: 124.2 }), 125);
});
test('in the flow the bar is part of the page and the page keeps nothing extra', () => {
  assert.equal(reserve({ mode: 'flow', height: 124 }), 0);
});
test('no height, no space', () => {
  for (const h of [0, -3, NaN, undefined]) assert.equal(reserve({ mode: 'dock', height: h }), 0, String(h));
});

// ── all of it together ──
test('docked with the keyboard up: hidden, and the space is still kept so the page does not jump', () => {
  const s = dockState({ viewport: 390, layout: 844, visual: 500, height: 124 });
  assert.deepEqual(s, { mode: 'dock', keyboard: true, hidden: true, reserve: 124 });
});
test('docked with no keyboard: shown', () => {
  assert.deepEqual(dockState({ viewport: 390, layout: 844, visual: 844, height: 124 }), { mode: 'dock', keyboard: false, hidden: false, reserve: 124 });
});
test('in the flow the keyboard never hides the bar: it is just a part of the page', () => {
  const s = dockState({ viewport: 1440, layout: 900, visual: 500, height: 80 });
  assert.deepEqual(s, { mode: 'flow', keyboard: true, hidden: false, reserve: 0 });
});
test('hysteresis carries through dockState', () => {
  const up = dockState({ viewport: 390, layout: 844, visual: 724, height: 100, was: true });
  const no = dockState({ viewport: 390, layout: 844, visual: 724, height: 100, was: false });
  assert.equal(up.hidden, true);
  assert.equal(no.hidden, false);
});
