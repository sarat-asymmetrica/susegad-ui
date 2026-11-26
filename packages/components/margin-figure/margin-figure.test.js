import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, placement, standing, imageModel, offsets, claim, release, newSlot } from './margin-figure.core.js';

// ── the placement decision: margin when there is room, a strip when there is not ──
const room = { viewport: 1440, target: { left: 360, right: 1080 } };
test('with room beside the block, the figure stands in the start margin', () => {
  assert.equal(placement({ ...room, dir: 'ltr' }), 'left');
  assert.equal(placement({ ...room, dir: 'rtl' }), 'right');
});
test('with room only on the end side, it stands there', () => {
  assert.equal(placement({ viewport: 1440, target: { left: 40, right: 760 }, dir: 'ltr' }), 'right');
});
test('with room on neither side (a phone, a narrow window), it is a strip', () => {
  assert.equal(placement({ viewport: 390, target: { left: 16, right: 374 } }), 'strip');
  assert.equal(placement({ viewport: 1024, target: { left: 100, right: 924 } }), 'strip');
});
test('the room needed is the column, the gap and the page edge, to the pixel', () => {
  const need = DEFAULTS.column + DEFAULTS.gap + DEFAULTS.edge;
  assert.equal(placement({ viewport: 2000, target: { left: need, right: 1500 } }), 'left');
  assert.equal(placement({ viewport: 2000, target: { left: need - 1, right: 1500 } }), 'right');
  assert.equal(placement({ viewport: 2000, target: { left: need - 1, right: 2000 - need + 1 } }), 'strip');
});
test('a block that is not there (no `for`, or an id that matches nothing) gives a strip', () => {
  assert.equal(placement({ viewport: 1440, target: null }), 'strip');
});
test('nonsense measurements give a strip, never a wrong margin', () => {
  assert.equal(placement({ viewport: NaN, target: { left: 400, right: 800 } }), 'strip');
  assert.equal(placement({ viewport: 1440, target: { left: NaN, right: 800 } }), 'strip');
});

// ── where it goes: top of the block, one gap clear of its edge ──
test('left margin: the figure ends one gap before the block; top equals the block top', () => {
  const o = offsets({ side: 'left', target: { top: 300, left: 360, right: 1080 }, container: { top: 100, left: 0 } });
  assert.deepEqual(o, { top: 200, left: 360 - DEFAULTS.gap - DEFAULTS.column });
});
test('right margin: the figure starts one gap after the block', () => {
  const o = offsets({ side: 'right', target: { top: 300, left: 40, right: 760 }, container: { top: 0, left: 10 } });
  assert.deepEqual(o, { top: 300, left: 760 + DEFAULTS.gap - 10 });
});
test('the figure never lands inside the block: left + column <= block left, or left >= block right', () => {
  for (const side of ['left', 'right']) {
    const t = { top: 0, left: 400, right: 900 }, o = offsets({ side, target: t, container: { top: 0, left: 0 } });
    assert.ok(side === 'left' ? o.left + DEFAULTS.column <= t.left : o.left >= t.right);
  }
});

// ── absent: nothing at all ──
test('absent stands down, whatever else is true', () => {
  const s = newSlot();
  assert.equal(standing({ absent: true, slot: s, self: {} }), 'absent');
});
test('present, with the page slot free, shows', () => {
  assert.equal(standing({ absent: false, slot: newSlot(), self: {} }), 'show');
});

// ── W3: a page holds one. Red first: before the slot existed a second one drew. ──
test('the first claim wins; a second is refused and the first stays', () => {
  const s = newSlot(), a = {}, b = {};
  assert.equal(claim(s, a), true);
  assert.equal(claim(s, b), false);
  assert.equal(s.holder, a);
  assert.equal(standing({ absent: false, slot: s, self: b }), 'refused');
  assert.equal(standing({ absent: false, slot: s, self: a }), 'show');
});
test('claiming again by the holder is fine and idempotent', () => {
  const s = newSlot(), a = {};
  claim(s, a); assert.equal(claim(s, a), true); assert.equal(s.holder, a);
});
test('the warning is given once per refused instance, not once per render', () => {
  const s = newSlot(), a = {}, b = {};
  claim(s, a);
  assert.equal(claim(s, b), false); assert.equal(s.warned.has(b), true);
  const first = s.warned.size; claim(s, b); assert.equal(s.warned.size, first);
});
test('releasing frees the page for the next one; only the holder can release', () => {
  const s = newSlot(), a = {}, b = {};
  claim(s, a); release(s, b); assert.equal(s.holder, a);
  release(s, a); assert.equal(s.holder, null);
  assert.equal(claim(s, b), true);
});
test('an absent instance does not hold the page', () => {
  const s = newSlot(), a = {}, b = {};
  assert.equal(standing({ absent: true, slot: s, self: a }), 'absent');
  assert.equal(s.holder, null);
  assert.equal(standing({ absent: false, slot: s, self: b }), 'show');
});

// ── decorative unless named ──
test('no alt, or an empty one, is decorative and hidden from assistive technology', () => {
  for (const alt of [null, undefined, '', '   ']) {
    const m = imageModel({ src: 'a.svg', alt });
    assert.equal(m.decorative, true); assert.equal(m.alt, ''); assert.equal(m.hidden, true);
  }
});
test('an alt names the image', () => {
  const m = imageModel({ src: 'a.svg', alt: 'A teapot' });
  assert.deepEqual([m.decorative, m.alt, m.hidden], [false, 'A teapot', false]);
});
test('a missing or unsafe src draws no image (a javascript: address is refused)', () => {
  assert.equal(imageModel({ src: '', alt: 'x' }).src, '');
  assert.equal(imageModel({ src: 'javascript:alert(1)', alt: 'x' }).src, '');
  assert.equal(imageModel({ src: 'data:text/html,<b>', alt: 'x' }).src, '');
  assert.equal(imageModel({ src: 'art/teapot.svg', alt: 'x' }).src, 'art/teapot.svg');
  assert.equal(imageModel({ src: 'data:image/png;base64,AAAA', alt: '' }).src, 'data:image/png;base64,AAAA');
});
