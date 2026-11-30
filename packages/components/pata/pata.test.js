import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampProgress,
  handlePataKey,
  scrollStatus,
  pataState,
  rollerRadius,
  rollerWidth,
  stripOffset,
  stepPata,
  flickPata,
} from './pata.core.js';

test('clampProgress bounds scroll values to [0, 1]', () => {
  assert.equal(clampProgress(-0.2), 0);
  assert.equal(clampProgress(0.45), 0.45);
  assert.equal(clampProgress(1.8), 1);
  assert.equal(clampProgress('bad'), 0);
});

test('handlePataKey advances and rewinds by stop increments', () => {
  assert.ok(Math.abs(handlePataKey('ArrowRight', { progress: 0, stops: 5 }) - 0.25) < 1e-6);
  assert.ok(Math.abs(handlePataKey('ArrowLeft', { progress: 0.5, stops: 5 }) - 0.25) < 1e-6);
  assert.equal(handlePataKey('Home', { progress: 0.7, stops: 5 }), 0);
  assert.equal(handlePataKey('End', { progress: 0.1, stops: 5 }), 1);
  assert.equal(handlePataKey('Tab', { progress: 0.2, stops: 5 }), null);
});

test('scrollStatus formats active stop title and percentage', () => {
  const stops = [{ title: 'Dawn' }, { title: 'Noon' }, { title: 'Dusk' }];
  assert.equal(scrollStatus(0, stops), 'Dawn (1 / 3, 0%)');
  assert.equal(scrollStatus(0.5, stops), 'Noon (2 / 3, 50%)');
  assert.equal(scrollStatus(1, stops), 'Dusk (3 / 3, 100%)');
});

test('pataState transfers paper radius from right roller to left roller conservatively', () => {
  const start = pataState({ progress: 0, length: 3000, viewport: 800 });
  const end = pataState({ progress: 1, length: 3000, viewport: 800 });
  assert.ok(start.rightRoller.radius > start.leftRoller.radius);
  assert.ok(end.leftRoller.radius > end.rightRoller.radius);
  assert.ok(Math.abs(start.rightRoller.radius - end.leftRoller.radius) < 1e-6);
  assert.ok(rollerRadius(500) > rollerRadius(0));
});

test('rollerWidth maps radius monotonically within bounds', () => {
  const empty = rollerWidth(12);
  const fuller = rollerWidth(15.5);
  assert.ok(fuller > empty);
  assert.equal(rollerWidth(2), 22);
  assert.equal(rollerWidth(12, { baseWidth: 16, min: 20 }), 20);
  assert.equal(rollerWidth(99), 48);
});

test('stripOffset computes exact pixel translation without overshoot', () => {
  assert.equal(stripOffset(0, 1800, 900), 0);
  assert.equal(stripOffset(0.5, 1800, 900), 450);
  assert.equal(stripOffset(1, 1800, 900), 900);
  assert.equal(stripOffset(0.5, 600, 900), 0);
});

test('stepPata and flickPata carry wooden-roller momentum cleanly within [0, 1] and snap when quiet', () => {
  const quiet = stepPata({ value: 0.1, velocity: 1.5 }, 0.8, 1 / 60, { register: 'quiet' });
  assert.deepEqual(quiet, { value: 0.8, velocity: 0, settled: true });

  let s = { value: 0.2, velocity: 1.4 };
  const target = flickPata(s.value, s.velocity);
  assert.ok(target > 0.2 && target <= 1);
  for (let i = 0; i < 90; i++) {
    s = stepPata(s, target, 1 / 60, { register: 'warm' });
    assert.ok(s.value >= 0 && s.value <= 1);
  }
  assert.equal(s.settled, true);
  assert.equal(s.value, target);
});
