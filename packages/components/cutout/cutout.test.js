import test from 'node:test';
import assert from 'node:assert/strict';
import { cutoutFilter, hingeTransform, shadowProjection } from './cutout.core.js';

test('cutoutFilter emits die-cut paper margin, cardstock bevel, and cast shadow', () => {
  const f = cutoutFilter({ margin: 5, edge: 2, lift: 1, reveal: 1, dark: false });
  assert.match(f, /drop-shadow\(5\.0px 0 0 #faf5eb\)/);
  assert.match(f, /drop-shadow\(1\.2px 2\.0px 0 rgba/);
  assert.match(f, /drop-shadow\(0 14\.0px 16\.0px rgba/);
  assert.equal(cutoutFilter({ margin: 0, edge: 0, lift: 0, reveal: 1 }), 'none');
});

test('cutoutFilter applies monochrome ink wash when reveal < 1', () => {
  const ink = cutoutFilter({ margin: 4, edge: 1, lift: 1, reveal: 0 });
  assert.match(ink, /grayscale\(0\.920\)/);
  assert.match(ink, /sepia\(0\.250\)/);
});

test('cutoutFilter computes 8-direction margin, layered pulp bevel, and directional tilt shadow', () => {
  const tilted = cutoutFilter({ margin: 7, edge: 2.5, lift: 1, reveal: 1, dark: false, tiltX: -4, tiltY: 8 });
  const paperMatches = tilted.match(/#faf5eb/g) ?? [];
  assert.equal(paperMatches.length, 8);
  assert.match(tilted, /#f1e7d5/);
  assert.match(tilted, /drop-shadow\(10\.8px 16\.0px 20\.6px rgba/);
  assert.match(tilted, /brightness\(/);
});

test('hingeTransform folds backward when lift=0 and stands upright with bounded tilt when lift=1', () => {
  assert.equal(hingeTransform({ lift: 0, tiltX: 5, tiltY: 8 }), 'perspective(900px) rotateX(76.00deg) rotateY(0.00deg)');
  assert.equal(hingeTransform({ lift: 1, tiltX: 0, tiltY: 0 }), 'perspective(900px) rotateX(0.00deg) rotateY(0.00deg)');
  assert.equal(hingeTransform({ lift: 1, tiltX: 40, tiltY: -40 }), 'perspective(900px) rotateX(10.00deg) rotateY(-12.00deg)');
});

test('shadowProjection tracks lift and pointer tilt bounds', () => {
  const flat = shadowProjection({ lift: 0, tiltX: 5, tiltY: 8 });
  assert.equal(flat.shiftX, 0);
  assert.equal(flat.opacity, 0.18);
  assert.equal(flat.creaseOpacity, 0.35);

  const tilted = shadowProjection({ lift: 1, tiltX: -6, tiltY: 9 });
  assert.equal(tilted.shiftX, 12.6);
  assert.ok(tilted.scaleX > 1);
  assert.ok(tilted.scaleY > 1);
  assert.equal(tilted.opacity, 0.74);
  assert.equal(tilted.creaseOpacity, 0.9);
});
