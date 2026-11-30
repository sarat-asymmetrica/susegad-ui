import test from 'node:test';
import assert from 'node:assert/strict';
import { clampSpread, handleKey, stepBook, flickSpread, normalizeSpreads, bookState } from './unfold.core.js';

test('clampSpread bounds indices within [0, count - 1]', () => {
  assert.equal(clampSpread(-3, 4), 0);
  assert.equal(clampSpread(0, 4), 0);
  assert.equal(clampSpread(2, 4), 2);
  assert.equal(clampSpread(9, 4), 3);
  assert.equal(clampSpread('bad', 4), 0);
  assert.equal(clampSpread(2, 0), 0);
});

test('handleKey opens closed book on Enter, Space, and ArrowRight', () => {
  assert.deepEqual(handleKey('Enter', { index: 0, count: 4, open: false }), { index: 0, open: true, closeup: false });
  assert.deepEqual(handleKey(' ', { index: 1, count: 4, open: false }), { index: 1, open: true, closeup: false });
  assert.deepEqual(handleKey('ArrowRight', { index: 0, count: 4, open: false }), { index: 0, open: true, closeup: false });
  assert.equal(handleKey('ArrowLeft', { index: 0, count: 4, open: false }), null);
});

test('handleKey steps spreads and closes on ArrowLeft from spread 0 or Escape', () => {
  assert.deepEqual(handleKey('ArrowRight', { index: 1, count: 4, open: true }), { index: 2, open: true, closeup: false });
  assert.deepEqual(handleKey('ArrowRight', { index: 3, count: 4, open: true }), { index: 3, open: true, closeup: false });
  assert.deepEqual(handleKey('ArrowLeft', { index: 2, count: 4, open: true }), { index: 1, open: true, closeup: false });
  assert.deepEqual(handleKey('ArrowLeft', { index: 0, count: 4, open: true }), { index: 0, open: false, closeup: false });
  assert.deepEqual(handleKey('Home', { index: 3, count: 4, open: true }), { index: 0, open: true, closeup: false });
  assert.deepEqual(handleKey('End', { index: 0, count: 4, open: true }), { index: 3, open: true, closeup: false });
  assert.deepEqual(handleKey('Escape', { index: 2, count: 4, open: true, closeup: true }), { index: 2, open: true, closeup: false });
  assert.deepEqual(handleKey('Escape', { index: 2, count: 4, open: true, closeup: false }), { index: 2, open: false, closeup: false });
  assert.equal(handleKey('ArrowRight', { index: 1, count: 4, open: true, closeup: true }), null);
});

test('stepBook approaches target smoothly and settles', () => {
  let state = { focus: 0, open: 0 };
  const target = { focus: 2, open: 1 };
  for (let i = 0; i < 90; i++) {
    state = stepBook(state, target, 1 / 60);
    assert.ok(state.focus >= 0 && state.focus <= 2);
    assert.ok(state.open >= 0 && state.open <= 1);
  }
  assert.equal(state.settled, true);
  assert.equal(state.focus, 2);
  assert.equal(state.open, 1);
});

test('stepBook snaps instantly in quiet/still and carries playful spring momentum', () => {
  const quiet = stepBook({ focus: 0, open: 0 }, { focus: 2, open: 1 }, 1 / 60, { register: 'quiet' });
  assert.equal(quiet.settled, true);
  assert.equal(quiet.focus, 2);
  assert.equal(quiet.open, 1);

  const still = stepBook({ focus: 0, open: 0 }, { focus: 2, open: 1 }, 1 / 60, { register: 'playful', still: true });
  assert.equal(still.settled, true);
  assert.equal(still.focus, 2);

  let playful = { focus: 0, open: 1, vFocus: 0, vOpen: 0 };
  let peak = 0;
  for (let i = 0; i < 90; i++) {
    playful = stepBook(playful, { focus: 1, open: 1 }, 1 / 60, { register: 'playful', count: 4 });
    if (playful.focus > peak) peak = playful.focus;
  }
  assert.ok(peak > 1.02 && peak < 1.15, `playful focus should gently overshoot, got ${peak}`);
  assert.equal(playful.settled, true);
  assert.equal(playful.focus, 1);
});

test('flickSpread carries quick swipe across weighted spread detents within bounds', () => {
  assert.equal(flickSpread(0.1, 2.5, 4), 1);
  assert.equal(flickSpread(0.2, 8.5, 4), 2);
  assert.equal(flickSpread(3, -3.0, 4), 2);
  assert.equal(flickSpread(3, 5.0, 4), 3);
  assert.equal(flickSpread(0, -5.0, 4), 0);
});

test('normalizeSpreads fills sensible defaults and preserves metadata', () => {
  const out = normalizeSpreads([
    { title: '  Taverna ', scene: 'taverna', spotLabel: 'Bar notes', hasSpot: true },
    {},
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].id, 'spread-1');
  assert.equal(out[0].title, 'Taverna');
  assert.equal(out[0].scene, 'taverna');
  assert.equal(out[0].spotLabel, 'Bar notes');
  assert.equal(out[0].hasSpot, true);
  assert.equal(out[1].title, 'Spread 2');
  assert.equal(out[1].spotLabel, 'Open notes');
  assert.equal(out[1].hasSpot, false);
});

test('bookState re-export produces open focused 90-degree spread', () => {
  const bs = bookState({ focus: 1, open: 1, count: 4, L: 1.08 });
  assert.equal(bs.spreads.length, 4);
  assert.ok(Math.abs((bs.spreads[1].b - bs.spreads[1].a) - Math.PI / 2) < 1e-4);
  assert.ok(bs.spreads[1].openness > 0.999);
  assert.ok(bs.spreads[1].reveal > 0.99);
});
