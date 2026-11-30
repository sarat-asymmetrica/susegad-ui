import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flat, pelmet, paintSet, SET_PAINTERS } from './painters.js';
import { OPEN, APRON } from './sheet.js';

globalThis.Path2D ??= class { constructor() { return new Proxy(this, { get: (t, k) => (k in t ? t[k] : () => {}) }); } };

globalThis.DOMMatrix ??= class {};
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => recorder() }) };

// A recording 2D context: every method is a no-op that logs its name and arguments, every property is settable.
function recorder() {
  const log = [];
  const props = {};
  const grad = { addColorStop() {} };
  const g = new Proxy({}, {
    get(_, k) {
      if (k === 'log') return log;
      if (k in props) return props[k];
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k === 'createPattern') return () => ({ setTransform() {} });
      if (k === 'getTransform') return () => ({ a: 1, d: 1 });
      if (k === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      if (k === 'measureText') return () => ({ width: 0 });
      if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      return (...a) => { log.push({ op: k, a, fillStyle: props.fillStyle }); };
    },
    set(_, k, v) { props[k] = v; return true; },
  });
  return g;
}

const SQUARE = [[400, 300], [500, 300], [500, 400], [400, 400]];

test('a flat lays a solid underlay before its grainy wash, so a flat behind it cannot ghost through', () => {
  const g = recorder();
  flat(g, SQUARE, '#d8d0c0', 5);
  const first = g.log.findIndex(e => e.op === 'fill');
  assert.ok(first >= 0, 'something is filled');
  assert.match(String(g.log[first].fillStyle), /^rgb\(/, 'the first fill is the opaque underlay, not a gradient or a pattern');
});

test('the pelmet is backed by a solid fill, so the folds do not show through it', () => {
  const g = recorder();
  pelmet(g, 0);
  const first = g.log.findIndex(e => e.op === 'fill');
  assert.equal(g.log[first]?.fillStyle, '#681019');
});

for (const [i, name] of ['church', 'beach', 'balcao'].entries()) {
  test(`paintSet(${name}) is clipped to the stage opening, and the clip runs before the first thing is painted`, () => {
    const g = recorder();
    paintSet(g, i);
    const clip = g.log.findIndex(e => e.op === 'clip');
    assert.ok(clip > 0, 'a clip is applied');
    const rect = g.log.slice(0, clip).findLast(e => e.op === 'rect');
    assert.ok(rect, 'a rect is set up before the clip');
    assert.deepEqual(rect.a, [OPEN.x0, OPEN.y0, OPEN.x1 - OPEN.x0, APRON + 10 - OPEN.y0]);
    assert.ok(g.log.slice(0, clip).every(e => e.op === 'save' || e.op === 'beginPath' || e.op === 'rect'), 'nothing is drawn before the clip');
    assert.ok(g.log.length > clip + 20, 'and the set is painted after it');
  });
}

test('red control: the unclipped set painter does not clip to the opening', () => {
  const g = recorder();
  SET_PAINTERS[0](g);
  const rects = g.log.filter(e => e.op === 'rect' && e.a[0] === OPEN.x0 && e.a[1] === OPEN.y0 && e.a[2] === OPEN.x1 - OPEN.x0);
  assert.equal(rects.length, 0);
});
