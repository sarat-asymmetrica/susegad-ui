import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveGrade,
  resolveAtmosphere,
  revealEase,
  plateFilter,
  plateTintBackground,
  decklePolygon,
  atmosphereParticles,
} from './plate.core.js';

test('resolveGrade falls back to paper and returns expected presets', () => {
  assert.equal(resolveGrade('paper').sepia, 0.14);
  assert.equal(resolveGrade('dusk').brightness, 0.92);
  assert.equal(resolveGrade('raw').sepia, 0);
  assert.equal(resolveGrade('unknown').sepia, 0.14);
  assert.match(resolveGrade('paper').vignette, /^radial-gradient\(/);
  assert.match(resolveGrade('dusk').vignette, /^radial-gradient\(/);
  assert.equal(resolveGrade('raw').vignette, 'none');
});

test('resolveAtmosphere accepts valid keys and sanitizes unknowns', () => {
  assert.equal(resolveAtmosphere('rain'), 'rain');
  assert.equal(resolveAtmosphere('SUNBEAM'), 'sunbeam');
  assert.equal(resolveAtmosphere('steam'), 'steam');
  assert.equal(resolveAtmosphere('volcano'), 'none');
  assert.equal(resolveAtmosphere(''), 'none');
});

test('plateFilter transitions smoothly from ink study (0) to full colour (1)', () => {
  const ink = plateFilter(0, 'paper');
  const wash = plateFilter(1, 'paper');
  assert.match(ink, /grayscale\(0\.940\)/);
  assert.match(wash, /grayscale\(0\.000\)/);
  assert.equal(revealEase(-1), 0);
  assert.equal(revealEase(0.5), 0.5);
  assert.equal(revealEase(2), 1);
});

test('plateTintBackground includes vignette, grade wash, and unrevealed ink glaze', () => {
  const revealedPaper = plateTintBackground('paper', true);
  const inkPaper = plateTintBackground('paper', false);
  const raw = plateTintBackground('raw', true);
  assert.match(revealedPaper, /radial-gradient\(/);
  assert.match(revealedPaper, /linear-gradient\(/);
  assert.ok(inkPaper.length > revealedPaper.length);
  assert.equal(raw, 'transparent');
});

test('decklePolygon is deterministic for a given seed and differs across seeds', () => {
  const a1 = decklePolygon('verandah', 10);
  const a2 = decklePolygon('verandah', 10);
  const b = decklePolygon('laterite', 10);
  assert.equal(a1, a2);
  assert.notEqual(a1, b);
  assert.ok(a1.startsWith('polygon(') && a1.endsWith(')'));
});

test('atmosphereParticles returns empty for none and bounded particles otherwise', () => {
  assert.deepEqual(atmosphereParticles('none'), []);
  const pts = atmosphereParticles('rain', 'monsoon', 16);
  assert.equal(pts.length, 16);
  for (const p of pts) {
    assert.ok(p.x >= 0 && p.x <= 1);
    assert.ok(p.y >= 0 && p.y <= 1);
    assert.ok(p.speed > 0);
    assert.ok(p.alpha > 0 && p.alpha <= 1);
  }
});
