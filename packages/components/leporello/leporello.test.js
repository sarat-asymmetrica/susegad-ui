import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampOpen,
  handleLeporelloKey,
  pleatLabel,
  leporelloState,
  foldGeometry,
  panoramaSliceBox,
  sawtoothPoints,
  stepLeporello,
  flickLeporello,
} from './leporello.core.js';

test('clampOpen bounds values cleanly to [0, 1]', () => {
  assert.equal(clampOpen(-0.4), 0);
  assert.equal(clampOpen(0.5), 0.5);
  assert.equal(clampOpen(2.1), 1);
  assert.equal(clampOpen('bad'), 1);
});

test('handleLeporelloKey steps openness and toggles on Enter/Space', () => {
  assert.equal(handleLeporelloKey('ArrowRight', 0.5), 0.75);
  assert.equal(handleLeporelloKey('ArrowLeft', 0.5), 0.25);
  assert.equal(handleLeporelloKey('Home', 0.8), 0);
  assert.equal(handleLeporelloKey('End', 0.2), 1);
  assert.equal(handleLeporelloKey('Enter', 0.8), 0);
  assert.equal(handleLeporelloKey(' ', 0.2), 1);
  assert.equal(handleLeporelloKey('Tab', 0.5), null);
});

test('pleatLabel describes folded, partial, and flat states', () => {
  assert.match(pleatLabel(0, 4), /Folded pocket brochure/);
  assert.match(pleatLabel(0.5, 4), /50% open/);
  assert.match(pleatLabel(1, 4), /Unfolded panoramic spread/);
});

test('leporelloState alternates mountain and valley facets and expands width monotonically', () => {
  const folded = leporelloState({ panels: 4, open: 0.2 });
  const flat = leporelloState({ panels: 4, open: 1 });
  assert.equal(folded.items[0].fold, 'mountain');
  assert.equal(folded.items[1].fold, 'valley');
  assert.ok(flat.totalWidth > folded.totalWidth);
});

test('foldGeometry pairs cos width compression with exact inverse expansion and monotonic fold intensity', () => {
  const flat = foldGeometry(1);
  assert.equal(flat.deg, 0);
  assert.equal(flat.cos, 1);
  assert.equal(flat.invCos, 1);
  assert.equal(flat.mountainHighlight, 0);
  assert.equal(flat.valleyShadow, 0);

  const partial = foldGeometry(0.68);
  const tight = foldGeometry(0.15);
  assert.ok(partial.deg > 30 && partial.deg < 48);
  assert.ok(tight.deg > partial.deg);
  assert.ok(Math.abs(partial.cos * partial.invCos - 1) < 1e-6);
  assert.ok(tight.valleyShadow > partial.valleyShadow);
  assert.ok(tight.mountainHighlight > partial.mountainHighlight);
});

test('panoramaSliceBox divides panoramic viewBox seamlessly with zero seam gaps', () => {
  const slices = [0, 1, 2, 3].map(i => panoramaSliceBox('0 0 1600 360', i, 4));
  assert.equal(slices[0].viewBox, '0 0 400 360');
  assert.equal(slices[1].viewBox, '400 0 400 360');
  assert.equal(slices[2].viewBox, '800 0 400 360');
  assert.equal(slices[3].viewBox, '1200 0 400 360');
  for (let i = 0; i < slices.length - 1; i++) {
    assert.equal(slices[i].x + slices[i].width, slices[i + 1].x);
  }
});

test('sawtoothPoints alternates front/back accordion footprint and collapses flat at zero fold', () => {
  const zig = sawtoothPoints(4, 0.32);
  assert.equal(zig.footprint.length, 5);
  assert.ok(zig.footprint[0][1] > zig.footprint[1][1]);
  assert.ok(zig.footprint[2][1] > zig.footprint[1][1]);
  assert.equal(zig.wedges.length, 4);

  const flat = sawtoothPoints(4, 0);
  assert.equal(flat.amp, 0);
  assert.equal(flat.footprint[0][1], flat.footprint[1][1]);
});

test('stepLeporello and flickLeporello snap cleanly into concertina accordion detents', () => {
  const quiet = stepLeporello({ value: 0.2, velocity: 1 }, 0.75, 1 / 60, { register: 'quiet' });
  assert.deepEqual(quiet, { value: 0.75, velocity: 0, settled: true });

  assert.equal(flickLeporello(0.26, 0.85), 0.5);
  assert.equal(flickLeporello(0.75, -0.9), 0.5);
  assert.equal(flickLeporello(0.95, 2.0), 1);
  assert.equal(flickLeporello(0.05, -2.0), 0);

  let s = { value: 0.15, velocity: 0 };
  for (let i = 0; i < 90; i++) {
    s = stepLeporello(s, 0.75, 1 / 60, { register: 'warm' });
    assert.ok(s.value >= 0 && s.value <= 1);
  }
  assert.equal(s.settled, true);
  assert.equal(s.value, 0.75);
});
