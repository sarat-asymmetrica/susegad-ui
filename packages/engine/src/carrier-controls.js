// Red controls: carriers and glyph sets broken on purpose, one per gauge. A gauge is only believed if its control goes red
// while the honest carrier stays green (test/carrier.test.js runs every pair).
// Each wrapper takes any carrier and returns a carrier of the same contract, so the same gauges read it.
//
//   pullInOutline(c, px)   the drawn edge taken in by px at the left            -> outside area > 0   (bunting's own control)
//   shiftGlyphs(g, dx)     the words slid sideways past the UV rectangle        -> outside area > 0
//   squash(c, k)           the picture squashed to k of its height              -> min scale = k
//   squashX(c, k)          the picture squeezed to k of its width               -> min width = k (scale too; the width row names it)
//   rotate(c, deg)         the whole picture turned by deg about its centre     -> baseline tilt = deg (scale, shear, outside stay green)
//   shearX(c, s)           the picture sheared sideways by s                    -> max shear (cond) up
//   leanZ(c, deg)          the surface leaned away from the viewer by deg, with no change in x: under the oblique camera
//                          it barely shows in the scale (a shear of tan(deg) * sp) but it is edge-on           -> edge-on slope
//   waveY(c, px, k, rate)  a travelling ripple along every line of text         -> glyph wobble and line bend
//   bowY(c, px)            every line bowed by px at its middle                 -> line bend
// flatCarrier is the honest reference: a rigid sign.

import { defineCarrier, SP } from './carrier.js';

/** A rigid sign: the UV rectangle laid on the screen at (x, y), scaled by s, with an optional uniform sway. */
export function flatCarrier({ w = 800, h = 160, x = 100, y = 100, s = 1, t = 0, tautness = () => 1 } = {}) {
  return defineCarrier({
    name: 'flat', dims: { w, h }, t, tautness,
    at: (a, b, out) => { out[0] = x + a * w * s; out[1] = y + b * h * s; return out; },
    world: (a, b, out = [0, 0, 0]) => { out[0] = x + a * w * s; out[1] = y + b * h * s; out[2] = 0; return out; },
    outline: [[x, y], [x + w * s, y], [x + w * s, y + h * s], [x, y + h * s]],
  });
}

const centre = c => { const p = c.at(0.5, 0.5, [0, 0]); return [p[0], p[1]]; };
const rebuild = (c, name, at, extra = {}) => defineCarrier({ name: `${c.name}/${name}`, dims: c.dims, t: c.t, print: c.print, sp: c.sp, tautness: c.tautness, outline: () => c.outline(), world: c.world, at, ...extra });

export function pullInOutline(c, px = 45, edgeX = null) {
  const poly = c.outline(), x0 = edgeX ?? Math.min(...poly.map(p => p[0]));
  return rebuild(c, `pull-in-${px}`, (a, b, out) => c.at(a, b, out), { outline: () => poly.map(([x, y]) => [x < x0 + 60 ? x + px : x, y]) });
}
export const shiftGlyphs = (glyphs, dx) => glyphs.map(g => ({ ...g, x0: g.x0 + dx, x1: g.x1 + dx }));

export function squash(c, k = 0.4) {
  const [, cy] = centre(c);
  return rebuild(c, `squash-${k}`, (a, b, out) => { c.at(a, b, out); out[1] = cy + (out[1] - cy) * k; return out; }, { world: null });
}
export function squashX(c, k = 0.5) {
  const [cx] = centre(c);
  return rebuild(c, `squash-x-${k}`, (a, b, out) => { c.at(a, b, out); out[0] = cx + (out[0] - cx) * k; return out; }, { world: null });
}
/** Turns the picture and its outline together about the centre, so only the baseline tilt gauge has anything to say. */
export function rotate(c, deg = 25) {
  const [cx, cy] = centre(c), r = (deg * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r);
  const turn = (x, y) => [cx + (x - cx) * co - (y - cy) * si, cy + (x - cx) * si + (y - cy) * co];
  return rebuild(c, `rotate-${deg}`, (a, b, out) => { c.at(a, b, out); const [x, y] = turn(out[0], out[1]); out[0] = x; out[1] = y; return out; }, { world: null, outline: () => c.outline().map(([x, y]) => turn(x, y)) });
}
export function shearX(c, s = 1.2) {
  const [, cy] = centre(c);
  return rebuild(c, `shear-${s}`, (a, b, out) => { c.at(a, b, out); out[0] += s * (out[1] - cy); return out; }, { world: null });
}
export function leanZ(c, deg = 60) {
  const k = Math.tan((deg * Math.PI) / 180), [cx] = centre(c), w3 = [0, 0, 0];
  const dz = x => k * (x - cx);
  const world = (a, b, out = [0, 0, 0]) => { c.world ? c.world(a, b, out) : (c.at(a, b, out), out[2] = 0); out[2] += dz(out[0]); return out; };
  return rebuild(c, `lean-${deg}`, (a, b, out) => { world(a, b, w3); out[0] = w3[0]; out[1] = w3[1] + c.sp * w3[2]; return out; }, { world });
}
export function waveY(c, px = 6, k = 30, rate = 5) {
  return rebuild(c, `wave-${px}`, (a, b, out) => { c.at(a, b, out); out[1] += px * Math.sin(2 * Math.PI * k * a + rate * c.t); return out; }, { world: null });
}
export function bowY(c, px = 30) {
  return rebuild(c, `bow-${px}`, (a, b, out) => { c.at(a, b, out); out[1] += px * Math.sin(Math.PI * a); return out; }, { world: null });
}
export { SP };
