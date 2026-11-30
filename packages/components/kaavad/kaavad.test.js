import test from 'node:test';
import assert from 'node:assert/strict';
import { clampLayer, handleKaavadKey, layerLabel, kaavadState, kaavadWingLayout, stepKaavad } from './kaavad.core.js';

test('clampLayer bounds layer progress safely', () => {
  assert.equal(clampLayer(-1, 2), 0);
  assert.equal(clampLayer(1.5, 2), 1.5);
  assert.equal(clampLayer(4, 2), 2);
  assert.equal(clampLayer('bad', 2), 0);
});

test('handleKaavadKey steps layers cleanly and handles Home/End/Escape', () => {
  assert.equal(handleKaavadKey('ArrowRight', { step: 0, layers: 2 }), 1);
  assert.equal(handleKaavadKey('Enter', { step: 1, layers: 2 }), 2);
  assert.equal(handleKaavadKey('ArrowRight', { step: 2, layers: 2 }), 2);
  assert.equal(handleKaavadKey('ArrowLeft', { step: 2, layers: 2 }), 1);
  assert.equal(handleKaavadKey('Home', { step: 2, layers: 2 }), 0);
  assert.equal(handleKaavadKey('Escape', { step: 1, layers: 2 }), 0);
  assert.equal(handleKaavadKey('End', { step: 0, layers: 2 }), 2);
  assert.equal(handleKaavadKey('Tab', { step: 0, layers: 2 }), null);
});

test('layerLabel describes closed, intermediate, and open sanctum states', () => {
  assert.equal(layerLabel(0, 2), 'Outer doors closed');
  assert.equal(layerLabel(1, 2), 'Layer 1 of 2 open');
  assert.equal(layerLabel(2, 2), 'Central sanctum open');
});

test('kaavadState opens outer pair before inner pair and reveals sanctum last', () => {
  const closed = kaavadState({ layers: 2, progress: 0 });
  assert.equal(closed.pairs[0].open, 0);
  assert.equal(closed.sanctum.active, false);

  const mid = kaavadState({ layers: 2, progress: 1 });
  assert.equal(mid.pairs[0].open, 1);
  assert.equal(mid.pairs[1].open, 0);
  assert.equal(mid.sanctum.active, false);

  const open = kaavadState({ layers: 2, progress: 2 });
  assert.equal(open.pairs[1].open, 1);
  assert.equal(open.sanctum.active, true);
});

test('kaavadWingLayout keeps outer pair in front when closed and reveals inner doors at layer 1', () => {
  const closed = kaavadWingLayout({ layers: 2, progress: 0, register: 'warm' });
  assert.equal(closed.mode, '3d');
  assert.equal(closed.leaves[0].leftDeg, 0);
  assert.equal(closed.leaves[0].leftTxPct, 0);
  assert.ok(closed.leaves[0].tzBasePx > closed.leaves[1].tzBasePx);

  const mid = kaavadWingLayout({ layers: 2, progress: 1, register: 'warm' });
  assert.ok(mid.leaves[0].rightDeg >= 140);
  assert.equal(mid.leaves[0].leftTxPct, 0);
  assert.equal(mid.leaves[1].leftDeg, 0);
});

test('kaavadWingLayout fans all four wings without horizontal overlap at progress 1.92', () => {
  const splayed = kaavadWingLayout({ layers: 2, progress: 1.92, register: 'warm' });
  const outer = splayed.leaves[0];
  const inner = splayed.leaves[1];
  const innerTipX = Math.cos((Math.abs(inner.leftDeg) * Math.PI) / 180);
  const outerHingeX = outer.leftTxPct / 100;
  const outerTipX = outerHingeX + Math.cos((Math.abs(outer.leftDeg) * Math.PI) / 180);
  assert.ok(outerHingeX < innerTipX, 'outer wing hinge should sit outside inner wing tip');
  assert.ok(outerTipX < outerHingeX, 'outer wing tip should flare further outward');
  assert.ok(splayed.state.sanctum.reveal > 0.9, 'sanctum should be revealed');
});

test('kaavadWingLayout collapses cleanly to flat mode when still', () => {
  const flat = kaavadWingLayout({ layers: 2, progress: 1.2, register: 'quiet', still: true });
  assert.equal(flat.mode, 'flat');
  assert.equal(flat.leaves[0].leftDeg, 0);
  assert.equal(flat.leaves[1].rightDeg, 0);
  assert.equal(flat.leaves[0].leftTxPct, 0);
});

test('stepKaavad damps wooden doors smoothly without overshooting closed bounds', () => {
  const quiet = stepKaavad({ value: 2, velocity: 0 }, 0, 1 / 60, { layers: 2, register: 'quiet' });
  assert.deepEqual(quiet, { value: 0, velocity: 0, settled: true });

  // Closing from 2 -> 0 in playful must never go negative or bounce through closed wood
  let closing = { value: 2, velocity: 0 };
  for (let i = 0; i < 90; i++) {
    closing = stepKaavad(closing, 0, 1 / 60, { layers: 2, register: 'playful' });
    assert.ok(closing.value >= 0 && closing.value <= 2, `out of bounds while closing: ${closing.value}`);
  }
  assert.equal(closing.settled, true);
  assert.equal(closing.value, 0);

  // Opening 0 -> 2 in warm converges cleanly without exceeding layers
  let opening = { value: 0, velocity: 0 };
  for (let i = 0; i < 90; i++) {
    opening = stepKaavad(opening, 2, 1 / 60, { layers: 2, register: 'warm' });
    assert.ok(opening.value >= 0 && opening.value <= 2, `out of bounds while opening: ${opening.value}`);
  }
  assert.equal(opening.settled, true);
  assert.equal(opening.value, 2);
});
