// Legibility gauges: reusable, pure, node-tested. Each one reads a carrier (carrier.js) and the glyph boxes laid in its UV
// (carrier-text.js) and says, in numbers, whether the words can still be read. Each has a red control in carrier-controls.js that makes it
// fail on purpose; a gauge that cannot fail is not a gauge (the lab's "measured, not assumed" bar).
//
//   glyphMetrics   per glyph: smin (scale), cond (shear and squash), tilt, sx, sy       lifted from bunting.js glyphJacobians
//   edgeOnDeg      per glyph: how far the surface leans away from the viewer (needs carrier.world)
//   outsideOf      the share of printed area that lies outside the carrier's outline, and glyphs facing away
//                                                                                    lifted from bunting tools/outside.mjs
//   wobbleOf       how far glyphs move relative to each other in a line between two instants (px)
//   bendOf         how far a line of glyphs departs from straight (px)
//   Tally          collects frames and gives the summary figures bunting's tools print; verdict() holds them to LIMITS
//
// Thresholds (LIMITS) are bunting's own where it had them: scale >= 0.6 and cond <= 2 over every phase and every gust,
// the tighter dwell figures (scale >= 0.70, cond <= 1.5, |tilt| <= 15 deg), outside area exactly 0. The edge-on and the wobble
// limits are new here, set from measurements of bunting (README, 'Gauges') and PROVISIONAL (nobody has tested them against readers): edge-on 45 deg (cos = 0.71, the dwell's scale floor);
// wobble and bend with at least three times the headroom over bunting's dwell (0.77 px per 1/30 s and 3.3 px), judged in the dwell only.

import { svd2, inPoly, distToPoly } from './carrier.js';

// PROVISIONAL: edgeOnMax 45 deg, wobbleMax 2.5 px per step, bendMax 10 px (dwell) and 14 px (all phases). Bunting's measured
// ones are scaleMin, widthMin, condMax, tiltMax, outside and away.
export const LIMITS = {
  all: { scaleMin: 0.6, condMax: 2, edgeOnMax: 45, outside: 0, away: 0, bendMax: 14 }, // wobble is judged in the dwell only: a gust frame is not a reading frame
  dwell: { scaleMin: 0.7, widthMin: 0.7, condMax: 1.5, tiltMax: 15, edgeOnMax: 45, outside: 0, away: 0, wobbleMax: 2.5, bendMax: 10 },
};
const DEG = 180 / Math.PI;
/** The pad round a glyph's bitmap (layout px), shared by drawing and checks. Lifted from bunting.js GLYPH_PAD. */
export const GLYPH_PAD = 3;

/** Per glyph box (UV px): the Jacobian of the UV -> screen map over the box. Lifted from bunting.js glyphJacobians. */
export function glyphMetrics(c, glyphs) {
  const p00 = [0, 0], p10 = [0, 0], p01 = [0, 0], { w, h } = c.dims, out = [];
  for (const g of glyphs) {
    const cx = (g.x0 + g.x1) / 2, cy = (g.y0 + g.y1) / 2, hx = Math.max(2, (g.x1 - g.x0) / 2), hy = Math.max(2, (g.y1 - g.y0) / 2);
    if (c.jac) { const j = c.jac(cx / w, cy / h); out.push(svd2(j[0], j[1], j[2], j[3])); continue; }
    c.at((cx - hx) / w, (cy - hy) / h, p00); c.at((cx + hx) / w, (cy - hy) / h, p10); c.at((cx - hx) / w, (cy + hy) / h, p01);
    out.push(svd2((p10[0] - p00[0]) / (2 * hx), (p10[1] - p00[1]) / (2 * hx), (p01[0] - p00[0]) / (2 * hy), (p01[1] - p00[1]) / (2 * hy)));
  }
  return out;
}

/**
 * The slope of the surface under each glyph, in degrees: the angle between the surface normal and the direction to the viewer
 * (the z axis). 0 = facing us, 90 = edge on. Needs c.world; a carrier without it is flat to the viewer by definition (returns zeros).
 */
export function edgeOnDeg(c, glyphs) {
  if (!c.world) return glyphs.map(() => 0);
  const { w, h } = c.dims, P = [0, 0, 0], U = [0, 0, 0], V = [0, 0, 0], out = [];
  for (const g of glyphs) {
    const cx = (g.x0 + g.x1) / 2, cy = (g.y0 + g.y1) / 2, hx = Math.max(2, (g.x1 - g.x0) / 2), hy = Math.max(2, (g.y1 - g.y0) / 2);
    c.world((cx - hx) / w, (cy - hy) / h, P); c.world((cx + hx) / w, (cy - hy) / h, U); c.world((cx - hx) / w, (cy + hy) / h, V);
    const ux = U[0] - P[0], uy = U[1] - P[1], uz = U[2] - P[2], vx = V[0] - P[0], vy = V[1] - P[1], vz = V[2] - P[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    out.push(Math.acos(Math.min(1, Math.abs(nz) / l)) * DEG);
  }
  return out;
}

/**
 * Where each glyph is drawn, exactly as a renderer places it: the affine through the carrier's points at three corners of the
 * glyph's padded box. Returns { i, det, pt(a, b) } per glyph, pt giving the screen point at fractions (a, b) of the glyph's own
 * box. Lifted from bunting.js glyphMap, with bannerAt replaced by the carrier's at().
 */
export function glyphAffines(c, glyphs, pad = GLYPH_PAD) {
  const p00 = [0, 0], p10 = [0, 0], p01 = [0, 0], { w, h } = c.dims;
  return glyphs.map((g, i) => {
    const xa = (g.x0 - pad) / w, xb = (g.x1 + pad) / w, ya = g.y0 / h, yb = g.y1 / h;
    c.at(xa, ya, p00); c.at(xb, ya, p10); c.at(xa, yb, p01);
    const ox = p00[0], oy = p00[1], ex = p10[0] - ox, ey = p10[1] - oy, fx = p01[0] - ox, fy = p01[1] - oy, gw = g.x1 - g.x0 + 2 * pad;
    return { i, det: ex * fy - ey * fx, pt: (a, b) => { const s = (pad + a * (g.x1 - g.x0)) / gw; return [ox + ex * s + fx * b, oy + ey * s + fy * b]; } };
  });
}

/**
 * The share of printed area outside the carrier's outline (5 x 3 samples per glyph box), and the glyphs that face away (det < 0).
 * `outline` defaults to c.outline(). A carrier whose print is 0 (folded away) has nothing printed, so nothing outside.
 * @returns {{ samples:number, outside:number, frac:number, away:number, glyphs:number, maxD:number }}
 */
export function outsideOf(c, glyphs, { outline = null, nx = 5, ny = 3, pad = GLYPH_PAD } = {}) {
  if (!(c.print > 0)) return { samples: 0, outside: 0, frac: 0, away: 0, glyphs: 0, maxD: 0 };
  const poly = outline ?? c.outline(), maps = glyphAffines(c, glyphs, pad);
  let samples = 0, outside = 0, away = 0, maxD = 0;
  for (const gm of maps) {
    if (gm.det < 0) away++;
    for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) {
      const [x, y] = gm.pt((a + 0.5) / nx, (b + 0.5) / ny); samples++;
      if (!inPoly(poly, x, y)) { outside++; maxD = Math.max(maxD, distToPoly(poly, x, y)); }
    }
  }
  return { samples, outside, frac: samples ? outside / samples : 0, away, glyphs: maps.length, maxD };
}

/** Glyph centres on the screen, grouped by line (glyphs sharing a top edge). */
function linesOf(c, glyphs) {
  const { w, h } = c.dims, p = [0, 0], lines = new Map();
  glyphs.forEach(g => {
    c.at(((g.x0 + g.x1) / 2) / w, ((g.y0 + g.y1) / 2) / h, p);
    const k = g.y0.toFixed(2); if (!lines.has(k)) lines.set(k, []);
    lines.get(k).push([p[0], p[1]]);
  });
  return [...lines.values()].filter(l => l.length >= 2);
}

/**
 * Glyph wobble in px: carriers cA and cB are the same carrier at two instants (dt apart). The line of glyph centres in cA is fitted
 * onto cB by the best similarity (a shift, a turn and a scale: the carrier moving as one piece); what is left over is the glyphs
 * moving relative to each other, which the eye reads as the word wobbling. RMS and max over glyphs, px per step.
 */
export function wobbleOf(cA, cB, glyphs) {
  const LA = linesOf(cA, glyphs), LB = linesOf(cB, glyphs);
  let s2 = 0, n = 0, mx = 0;
  LA.forEach((A, k) => {
    const B = LB[k], m = A.length;
    let ax = 0, ay = 0, bx = 0, by = 0;
    for (let i = 0; i < m; i++) { ax += A[i][0]; ay += A[i][1]; bx += B[i][0]; by += B[i][1]; }
    ax /= m; ay /= m; bx /= m; by /= m;
    let num_r = 0, num_i = 0, den = 0; // complex z = sum conj(p) q / sum |p|^2
    for (let i = 0; i < m; i++) { const px = A[i][0] - ax, py = A[i][1] - ay, qx = B[i][0] - bx, qy = B[i][1] - by; num_r += px * qx + py * qy; num_i += px * qy - py * qx; den += px * px + py * py; }
    const zr = den ? num_r / den : 1, zi = den ? num_i / den : 0;
    for (let i = 0; i < m; i++) {
      const px = A[i][0] - ax, py = A[i][1] - ay, qx = B[i][0] - bx, qy = B[i][1] - by;
      const r = Math.hypot(qx - (zr * px - zi * py), qy - (zr * py + zi * px));
      s2 += r * r; n++; mx = Math.max(mx, r);
    }
  });
  return { rms: n ? Math.sqrt(s2 / n) : 0, max: mx, glyphs: n };
}

/** How far each line of glyph centres is from straight (px): the largest distance to the best-fit line, over lines. */
export function bendOf(c, glyphs) {
  let mx = 0;
  for (const L of linesOf(c, glyphs)) {
    const m = L.length; let cx = 0, cy = 0;
    for (const p of L) { cx += p[0]; cy += p[1]; }
    cx /= m; cy /= m;
    let sxx = 0, sxy = 0, syy = 0;
    for (const p of L) { const dx = p[0] - cx, dy = p[1] - cy; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), nx = -Math.sin(th), ny = Math.cos(th);
    for (const p of L) mx = Math.max(mx, Math.abs((p[0] - cx) * nx + (p[1] - cy) * ny));
  }
  return mx;
}

const minOf = a => { let m = Infinity; for (const v of a) if (v < m) m = v; return m; };
const maxOf = a => { let m = -Infinity; for (const v of a) if (v > m) m = v; return m; };
const pct = (a, q) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];

/**
 * Collects frames. `add(c, glyphs, { next })` takes the carrier at one instant (and, for wobble, the same carrier a step later as
 * `next`), and `summary()` returns the figures bunting's legibility and outside tools print, plus edge-on, wobble and bend.
 */
export class Tally {
  constructor() { this.scale = []; this.width = []; this.cond = []; this.tilt = []; this.edge = []; this.frames = 0; this.o = { samples: 0, outside: 0, away: 0, glyphs: 0, worst: 0, maxD: 0 }; this.wob = []; this.wobMax = 0; this.bend = []; }
  add(c, glyphs, { next = null, skipOutside = false } = {}) {
    const J = glyphMetrics(c, glyphs), E = edgeOnDeg(c, glyphs);
    for (let i = 0; i < J.length; i++) { const j = J[i]; this.scale.push(j.smin); this.width.push(j.sx); this.cond.push(j.cond); this.tilt.push(Math.abs(j.tilt) * DEG); this.edge.push(E[i]); }
    if (!skipOutside) {
      const o = outsideOf(c, glyphs);
      this.o.samples += o.samples; this.o.outside += o.outside; this.o.away += o.away; this.o.glyphs += o.glyphs; this.o.worst = Math.max(this.o.worst, o.frac); this.o.maxD = Math.max(this.o.maxD, o.maxD);
    }
    if (next) { const w = wobbleOf(c, next, glyphs); this.wob.push(w.rms); this.wobMax = Math.max(this.wobMax, w.max); }
    this.bend.push(bendOf(c, glyphs));
    this.frames++;
    return J;
  }
  summary() {
    const S = this.scale, f1 = x => +x.toFixed(1), f3 = x => +x.toFixed(3);
    if (!S.length) return { frames: this.frames, glyphSamples: 0 };
    return {
      frames: this.frames, glyphSamples: S.length,
      scaleMin: f3(minOf(S)), scaleP1: f3(pct(S, 0.01)), widthMin: f3(minOf(this.width)),
      condMax: f3(maxOf(this.cond)), condP99: f3(pct(this.cond, 0.99)),
      tiltMax: f1(maxOf(this.tilt)), tiltP99: f1(pct(this.tilt, 0.99)),
      edgeOnMax: f1(maxOf(this.edge)), edgeOnP99: f1(pct(this.edge, 0.99)),
      outsideFrac: this.o.samples ? this.o.outside / this.o.samples : 0, outsideWorstFrame: this.o.worst, outsideMaxPx: +this.o.maxD.toFixed(1), away: this.o.away, awayOf: this.o.glyphs,
      wobbleRms: this.wob.length ? f3(Math.sqrt(this.wob.reduce((a, b) => a + b * b, 0) / this.wob.length)) : null, wobbleMax: this.wob.length ? f3(this.wobMax) : null,
      bendMax: f1(maxOf(this.bend)),
    };
  }
}

/**
 * Hold a summary to limits (LIMITS.all or LIMITS.dwell). Each line says which gauge, the value, the limit and whether it passes.
 * A gauge with no data (wobble when no `next` was given) is reported as 'n/a', not as a pass. A run in which every gauge is
 * n/a (no frames, or text that laid no glyphs) measured nothing: it is `measured: false` and `pass: false`, never a green.
 */
export function verdict(sum, lim = LIMITS.all) {
  const rows = [];
  const lo = (name, v, l) => l != null && rows.push({ gauge: name, value: v, limit: `>= ${l}`, pass: v == null ? null : v >= l });
  const hi = (name, v, l) => l != null && rows.push({ gauge: name, value: v, limit: `<= ${l}`, pass: v == null ? null : v <= l });
  lo('min scale', sum.scaleMin, lim.scaleMin); lo('min width', sum.widthMin, lim.widthMin);
  hi('max shear (cond)', sum.condMax, lim.condMax); hi('baseline tilt deg', sum.tiltMax, lim.tiltMax);
  hi('edge-on slope deg', sum.edgeOnMax, lim.edgeOnMax);
  hi('outside area', sum.outsideFrac, lim.outside); hi('facing away', sum.away, lim.away);
  hi('glyph wobble px (max)', sum.wobbleMax, lim.wobbleMax); hi('line bend px', sum.bendMax, lim.bendMax);
  const measured = rows.some(r => r.pass !== null);
  return { rows, measured, pass: measured && rows.every(r => r.pass !== false), failed: rows.filter(r => r.pass === false).map(r => r.gauge) };
}
