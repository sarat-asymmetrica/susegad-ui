// Bunting, the drawing half: the carriers in the house hand. Ink outlines, hatching for form from the one sun,
// washes under the ink, grain over the cloth. The words are printed on the cloth: each glyph is a small bitmap
// drawn through the affine map of its own patch of the cloth, so it turns, foreshortens and shades with the
// cloth and never comes loose.
//
// Techniques copied from the palm sketch's draw.js (sunVec, the palette) and the engine (ink, grainPattern).
// Round 2: the shading is painted into a small bitmap and stretched back up (so it is a soft wash, not tiles),
// a wind-swept sea-sweep transition carries the cloth toward the horizon between captions, cloth casts shadows,
// and the wraps at the trunks are bold.

import { ink, grainPattern, hexToRgb, rng, lerp, clamp, rgba, TAU } from '../engine/index.js';
import { PAPER, INK, WARM } from '../palm/draw.js';
import { printAlpha, pennantAt, pennantWorld, pennantTextAt, bannerAt, SP, sunDir, toneOfNormal, FLAT, TONES } from './bunting.js';

export { PAPER, INK, WARM };

// ── Colour ────────────────────────────────────────────────────────────────

const hx = v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
const mixMemo = new Map();
export const mixHex = (a, b, t) => {
  const k = `${a}|${b}|${t.toFixed(3)}`; let v = mixMemo.get(k);
  if (!v) { const A = hexToRgb(a), B = hexToRgb(b); v = `#${hx(lerp(A[0], B[0], t))}${hx(lerp(A[1], B[1], t))}${hx(lerp(A[2], B[2], t))}`; mixMemo.set(k, v); }
  return v;
};

/** Cloth colours by register: [cream, saffron, coral], the hem, the banner border, and how deep the shade and the light go. */
const CLOTH = {
  quiet: { base: ['#f3ead3', '#f3ead3', '#f3ead3'], hem: '#e9dfc4', border: '#eadfc2', shade: INK, shadeMax: 0.15, light: 0.12 },
  warm: { base: ['#f4e8c8', '#e8b040', '#e49a72'], hem: '#b97a24', border: '#e3a338', shade: '#7b4a2c', shadeMax: 0.2, light: 0.3 },
  playful: { base: ['#f8ecc6', '#f2b422', '#ea7c56'], hem: '#c47a1c', border: '#f0a91e', shade: '#84402a', shadeMax: 0.22, light: 0.36 },
};
const shadeMemo = new Map();
/** The wash for one shading tone (0 darkest, 12 flat, 24 lightest): the shade colour or the light, with an alpha. null when flat. */
function shadeColor(reg, tone) {
  const k = `${reg}|${tone}`; let v = shadeMemo.get(k);
  if (v === undefined) {
    const C = CLOTH[reg];
    v = tone === FLAT ? null : tone < FLAT ? rgba(C.shade, ((FLAT - tone) / FLAT) * C.shadeMax) : rgba('#fffaf0', ((tone - FLAT) / (TONES - 1 - FLAT)) * C.light);
    shadeMemo.set(k, v);
  }
  return v;
}
const sunMemo = new Map();
const sunOf = side => { let v = sunMemo.get(side); if (!v) sunMemo.set(side, v = sunDir(side)); return v; };

// ── The shading wash: painted small, stretched up ─────────────────────────

/**
 * Cells of a cloth by tone, painted into a small bitmap (a fraction of the stage's size) and stretched back over the cloth,
 * clipped to its outline. The stretch is a bilinear blur for free: the wash is soft and the cells never show as tiles.
 */
class ShadeBuf {
  constructor() { this.cv = null; this.paths = new Map(); this.x0 = 1e9; this.y0 = 1e9; this.x1 = -1e9; this.y1 = -1e9; }
  begin() { this.paths.clear(); this.x0 = this.y0 = 1e9; this.x1 = this.y1 = -1e9; }
  add(tone, ax, ay, bx, by, cx, cy, dx, dy) {
    this.grow(ax, ay); this.grow(bx, by); this.grow(cx, cy); this.grow(dx, dy);
    if (tone === FLAT) return;
    let p = this.paths.get(tone); if (!p) this.paths.set(tone, p = new Path2D());
    p.moveTo(ax, ay); p.lineTo(bx, by); p.lineTo(cx, cy); p.lineTo(dx, dy); p.closePath();
  }
  grow(x, y) { if (x < this.x0) this.x0 = x; if (y < this.y0) this.y0 = y; if (x > this.x1) this.x1 = x; if (y > this.y1) this.y1 = y; }
  flush(g, reg, clip, scale) {
    if (!this.paths.size || this.x1 < this.x0) return;
    const x0 = Math.floor(this.x0 - 3), y0 = Math.floor(this.y0 - 3), w = Math.ceil(this.x1 + 3 - x0), h = Math.ceil(this.y1 + 3 - y0);
    const bw = Math.max(2, Math.ceil(w * scale)), bh = Math.max(2, Math.ceil(h * scale));
    if (!this.cv) this.cv = document.createElement('canvas');
    if (this.cv.width < bw || this.cv.height < bh) { this.cv.width = Math.max(this.cv.width, bw); this.cv.height = Math.max(this.cv.height, bh); }
    const o = this.cv.getContext('2d');
    o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, this.cv.width, this.cv.height);
    o.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
    for (const [tone, p] of this.paths) { o.fillStyle = shadeColor(reg, tone); o.fill(p); }
    g.save(); g.clip(clip); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(this.cv, 0, 0, bw, bh, x0, y0, bw / scale, bh / scale);
    g.restore();
  }
}
const shadeBuf = new ShadeBuf();

/** A closed Path2D from points. */
const polyPath = pts => { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); return p; };
/** The normal of a quad's two diagonals, as a tone. */
function quadTone(A, B, D, E, sun) {
  const d1x = E[0] - A[0], d1y = E[1] - A[1], d1z = E[2] - A[2], d2x = D[0] - B[0], d2y = D[1] - B[1], d2z = D[2] - B[2];
  return toneOfNormal(d1y * d2z - d1z * d2y, d1z * d2x - d1x * d2z, d1x * d2y - d1y * d2x, sun);
}

// ── Printed glyphs: sprites drawn through the cloth ───────────────────────

const spriteMemo = new Map();
const PAD = 3;
/** One cluster of text as a bitmap at `ss` bitmap pixels per layout pixel; its box is [x0 - PAD, x1 + PAD] x [0, lh]. */
function glyphSprite(ch, w, lh, size, fontOf, color, ss) {
  const key = `${ch}|${Math.round(w)}|${Math.round(lh)}|${size}|${color}|${ss.toFixed(2)}|${fontOf(size)}`;
  let c = spriteMemo.get(key);
  if (!c) {
    if (spriteMemo.size > 900) spriteMemo.clear();
    c = document.createElement('canvas');
    c.width = Math.max(2, Math.ceil((w + 2 * PAD) * ss)); c.height = Math.max(2, Math.ceil(lh * ss));
    const g = c.getContext('2d');
    g.scale(ss, ss); g.font = fontOf(size); g.fillStyle = color; g.textBaseline = 'alphabetic';
    const m = g.measureText('Hg'), asc = m.fontBoundingBoxAscent ?? size * 0.8, desc = m.fontBoundingBoxDescent ?? size * 0.2;
    g.fillText(ch, PAD, (lh - (asc + desc)) / 2 + asc);
    spriteMemo.set(key, c);
  }
  return c;
}

const P00 = [0, 0], P10 = [0, 0], P01 = [0, 0];
/** Print a run of glyph boxes (carrier px) onto a carrier whose map is `at(a, b, out)`. */
function printGlyphs(g, glyphs, dims, at, { size, lh, fontOf, color, ss, px, alpha = 0.92 }) {
  g.globalAlpha = alpha;
  for (const gl of glyphs) {
    const w = gl.x1 - gl.x0, sp = glyphSprite(gl.ch, w, lh, size, fontOf, color, ss);
    const xa = (gl.x0 - PAD) / dims.w, xb = (gl.x1 + PAD) / dims.w, ya = gl.y0 / dims.h, yb = gl.y1 / dims.h;
    at(xa, ya, P00); at(xb, ya, P10); at(xa, yb, P01);
    const sw = w + 2 * PAD, sh = lh;
    g.setTransform(px * (P10[0] - P00[0]) / sw, px * (P10[1] - P00[1]) / sw, px * (P01[0] - P00[0]) / sh, px * (P01[1] - P00[1]) / sh, px * P00[0], px * P00[1]);
    g.drawImage(sp, 0, 0, sw, sh);
  }
  g.setTransform(px, 0, 0, px, 0, 0);
  g.globalAlpha = 1;
}
// ── Rope and the wrap round the trunk ─────────────────────────────────────

// [fill, dark lay, outline alpha, outline extra width]: the quiet rope is drawn as a bold outlined line (it has no colour to lean on)
const ROPE = { quiet: ['#ece0bd', INK, 1, 2.6], warm: ['#ecd48e', '#3a2f22', 0.92, 1.8], playful: ['#f2d98c', '#3a2f22', 0.92, 1.8] };

/** A rope along a polyline: a dark lay, a tan lay and the twist ticks. */
export function drawRope(g, pts, reg, boil, width = 2.8) {
  if (pts.length < 2) return;
  const [fill, dark, oa, ow] = ROPE[reg];
  const path = new Path2D(); pts.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])));
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.globalAlpha = oa; g.lineWidth = width + ow; g.stroke(path);
  g.globalAlpha = 1; g.strokeStyle = fill; g.lineWidth = width; g.stroke(path);
  // twist: short slanted ticks along the lay
  const tw = new Path2D(); let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    for (; acc < L; acc += 4.2) { const x = pts[i - 1][0] + ux * acc, y = pts[i - 1][1] + uy * acc; tw.moveTo(x - uy * width * 0.42 - ux * 0.9, y + ux * width * 0.42 - uy * 0.9); tw.lineTo(x + uy * width * 0.42 + ux * 0.9, y - ux * width * 0.42 + uy * 0.9); }
    acc -= L;
  }
  g.strokeStyle = dark; g.globalAlpha = reg === 'quiet' ? 0.75 : 0.55; g.lineWidth = 0.8; g.stroke(tw);
  g.restore(); void boil;
}

/**
 * The rope wound round the trunk where the carrier is tied: six turns, each bowed up as the palm's own leaf scars are and
 * laid fat (a rope's own thickness, with an ink outline, a light lay and a shaded underside), a reef knot of two loops on
 * the side the rope leaves by, and two frayed ends hanging. Bold on purpose: in the quiet register the outline carries it.
 */
export function drawTie(g, tie, reg, boil, seed = 1) {
  const { x, y, hw, tx, ty, nx, ny, side } = tie, [fill, dark, oa] = ROPE[reg], turns = 6, sp = 6.8, lay = 6.2, K = 1.4; // K: the knot and the ends, in proportion
  const r = rng(`tie:${seed}:${boil >> 2}`), q = reg === 'quiet';
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (let k = 0; k < turns; k++) {
    const off = (k - (turns - 1) / 2) * sp, cx = x + tx * off, cy = y + ty * off, wob = r.range(-0.6, 0.6);
    const lx = cx - nx * hw * 1.3, ly = cy - ny * hw * 1.3, rx = cx + nx * hw * 1.3, ry = cy + ny * hw * 1.3;
    const bow = hw * 0.36 + wob;
    const qx = cx + tx * bow * 2, qy = cy + ty * bow * 2;
    const p = new Path2D(); p.moveTo(lx, ly); p.quadraticCurveTo(qx, qy, rx, ry);
    g.strokeStyle = INK; g.globalAlpha = oa; g.lineWidth = lay + (q ? 2.4 : 1.8); g.stroke(p);
    g.strokeStyle = fill; g.globalAlpha = 1; g.lineWidth = lay; g.stroke(p);
    // the underside in shade (the side away from the sun), the lit lay along the top, the twist across
    g.strokeStyle = dark; g.globalAlpha = q ? 0.5 : 0.4; g.lineWidth = lay * 0.4; g.save(); g.translate(0, lay * 0.28); g.stroke(p); g.restore();
    g.strokeStyle = '#fffaf0'; g.globalAlpha = q ? 0.9 : 0.55; g.lineWidth = lay * 0.22; g.save(); g.translate(0, -lay * 0.26); g.stroke(p); g.restore();
    g.strokeStyle = dark; g.globalAlpha = q ? 0.75 : 0.55; g.lineWidth = 0.8; g.setLineDash([1.4, 2.8]); g.stroke(p); g.setLineDash([]);
  }
  // the knot on the side the rope leaves by: two loops, a bight across them, and two ends
  const kx = x + side * nx * hw * 0.62 - tx * 0.5, ky = y + side * ny * hw * 0.62 - ty * 0.5, ang = Math.atan2(ty, tx);
  g.globalAlpha = 1;
  for (const e of [-1, 1]) { // the loops
    g.save(); g.translate(kx + side * nx * 2 + e * tx * 4.2 * K, ky + side * ny * 2 + e * ty * 4.2 * K); g.rotate(ang + e * 0.5);
    g.beginPath(); g.ellipse(0, 0, 5.4 * K, 3.4 * K, 0, 0, TAU);
    g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.globalAlpha = oa; g.lineWidth = q ? 2.2 : 1.8; g.stroke();
    g.globalAlpha = q ? 0.7 : 0.5; g.strokeStyle = dark; g.lineWidth = 0.9; g.beginPath(); g.ellipse(0, 0, 2.4 * K, 1.2 * K, 0, 0, TAU); g.stroke();
    g.restore();
  }
  g.globalAlpha = 1; g.fillStyle = fill; g.strokeStyle = INK; g.lineWidth = q ? 2.2 : 1.8; g.beginPath(); g.ellipse(kx + side * nx * 2, ky + side * ny * 2, 4.3 * K, 4.3 * K, ang, 0, TAU); g.fill(); g.stroke(); // the hard knot
  g.strokeStyle = dark; g.globalAlpha = 0.7; g.lineWidth = 0.9; g.beginPath(); g.moveTo(kx + side * nx * 2 - 2.4, ky + side * ny * 2 - 1); g.lineTo(kx + side * nx * 2 + 2.4, ky + side * ny * 2 + 1.2); g.stroke();
  for (const e of [-1, 1]) { // two ends, hanging and frayed
    const sx = kx + side * nx * 2 + e * 2.2 * K, sy = ky + side * ny * 2 + 3.2 * K, L = (17 + r.range(0, 5)) * 1.3;
    const p = new Path2D(); p.moveTo(sx, sy); p.quadraticCurveTo(sx + e * 5, sy + L * 0.5, sx + e * 2 + side * 3, sy + L);
    g.globalAlpha = oa; g.strokeStyle = INK; g.lineWidth = lay + (q ? 1.8 : 1.2); g.stroke(p);
    g.globalAlpha = 1; g.strokeStyle = fill; g.lineWidth = lay - 0.8; g.stroke(p);
    g.globalAlpha = 0.8; g.strokeStyle = INK; g.lineWidth = 0.7; g.beginPath(); // the frayed tip: three hairs
    const ex = sx + e * 2 + side * 3, ey = sy + L; for (let h = -1; h <= 1; h++) { g.moveTo(ex, ey); g.lineTo(ex + h * 1.6, ey + 3.2); }
    g.stroke();
  }
  g.restore();
}

// ── Mode A: the pennants ──────────────────────────────────────────────────

const PEN_B = [0, 0.06, 0.14, 0.23, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.92, 1], PEN_ROWS = PEN_B.length - 1, PEN_COLS = 5;
const scr = P => [P[0], P[1] + SP * P[2]];

/**
 * Draw the string: cord, pennants (cloth, shading wash, hatching, printed words, ink), returns nothing.
 * ctx: { reg, sunSide, boil, px, fontOf, seed }
 */
export function drawPennants(g, fr, rig, ctx) {
  const { reg, sunSide, boil, px, fontOf } = ctx, C = CLOTH[reg], sun = sunOf(sunSide);
  drawRope(g, fr.cord, reg, boil, 2.8);
  const order = fr.pennants.slice().sort((a, b) => a.psi - b.psi); // those flung nearer the viewer on top
  for (const pn of order) {
    const pts = [], hatchPn = new Path2D();
    // a grid of cloth points: row j is at b = j / ROWS, columns spread across the width the triangle has there
    for (let j = 0; j <= PEN_ROWS; j++) {
      const b = PEN_B[j], row = [];
      for (let i = 0; i <= PEN_COLS; i++) { const a = lerp(b / 2, 1 - b / 2, i / PEN_COLS); row.push(pennantWorld(pn, a, b, [0, 0, 0])); }
      pts.push(row);
    }
    // the cloth: the whole triangle in its colour, the hem band over it
    const outline = polyPath([...pts.map(r => scr(r[0])), ...pts.map(r => scr(r[PEN_COLS])).reverse()]);
    g.fillStyle = C.base[pn.color]; g.fill(outline);
    g.fillStyle = C.hem; g.fill(polyPath([scr(pts[0][0]), scr(pts[0][PEN_COLS]), scr(pts[1][PEN_COLS]), scr(pts[1][0])]));
    // the shading: tones per cell into a small bitmap, stretched back
    shadeBuf.begin();
    for (let j = 0; j < PEN_ROWS; j++) for (let i = 0; i < PEN_COLS; i++) {
      const A = pts[j][i], B = pts[j][i + 1], D = pts[j + 1][i], E = pts[j + 1][i + 1];
      let tone;
      if (j === PEN_ROWS - 1) { // the last row is a triangle: use the triangle's own normal
        const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        tone = toneOfNormal(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0], sun);
      } else tone = quadTone(A, B, D, E, sun);
      if (j === PEN_ROWS - 1) tone = Math.max(tone, FLAT - 2); // the tip is a sliver: its normal is noise, never a dark smudge
      const sA = scr(A), sB = scr(B), sD = scr(D), sE = scr(E);
      shadeBuf.add(tone, sA[0], sA[1], sB[0], sB[1], sE[0], sE[1], sD[0], sD[1]);
      if (tone <= (reg === 'quiet' ? 9 : 7)) hatchCell(hatchPn, sA, sB, sD, sE, tone);
    }
    shadeBuf.flush(g, reg, outline, 0.5);
    // the printed word, or an ornament on the pennants that carry none
    const dims = { w: pn.w, h: pn.h }, at = (a, b, o) => pennantTextAt(pn, a, b, o);
    g.save();
    g.globalCompositeOperation = 'multiply';
    if (pn.token && !ctx.noPrint) printGlyphs(g, pn.token.glyphs, dims, at, { size: pn.token.size, lh: pn.token.lh, fontOf, color: INK, ss: px * 1.5, px });
    g.restore();
    if (!pn.token) ornament(g, pn, reg);
    g.strokeStyle = INK; g.globalAlpha = reg === 'quiet' ? 0.5 : 0.42; g.lineWidth = 0.7; g.lineCap = 'round'; g.stroke(hatchPn); g.globalAlpha = 1;
    // ink: the three edges, a little wavering
    const edge = f => { const o = []; for (let k = 0; k <= 10; k++) o.push(f(k / 10)); return o; };
    const sd = ctx.seed * 17 + pn.slot * 5 + boil * 3;
    ink(g, edge(u => pennantAt(pn, 0.5 * u, u)), { width: 1.8, color: INK, alpha: 0.92, jitter: 0.5, seed: sd + 1, taper: 6, step: 3 });
    ink(g, edge(u => pennantAt(pn, 1 - 0.5 * u, u)), { width: 1.8, color: INK, alpha: 0.92, jitter: 0.5, seed: sd + 2, taper: 6, step: 3 });
    ink(g, edge(u => pennantAt(pn, u, 0)), { width: 1.5, color: INK, alpha: 0.85, jitter: 0.4, seed: sd + 3, taper: 0, step: 3 });
    // the seam under the hem
    const hb = PEN_B[1];
    ink(g, edge(u => pennantAt(pn, lerp(hb / 2, 1 - hb / 2, u), hb)), { width: 0.8, color: INK, alpha: 0.55, jitter: 0.3, seed: sd + 4, taper: 4, step: 3 });
  }
}

/** Short hatching strokes on a shaded cell, across it, a hand's few. (Screen points.) */
function hatchCell(p, A, B, D, E, tone) {
  const n = tone <= 3 ? 3 : tone <= 5 ? 2 : 1, dark = (8 - tone) / 2;
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n;
    const x0 = lerp(A[0], B[0], u), y0 = lerp(A[1], B[1], u), x1 = lerp(D[0], E[0], u), y1 = lerp(D[1], E[1], u);
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, hx2 = (x1 - x0) * 0.5 * (0.7 + 0.1 * dark), hy2 = (y1 - y0) * 0.5 * (0.7 + 0.1 * dark);
    p.moveTo(mx - hx2 - 1.2, my - hy2); p.lineTo(mx + hx2 + 1.2, my + hy2);
  }
}

/** A small printed marigold on a pennant with no word. */
function ornament(g, pn, reg) {
  const c = pennantAt(pn, 0.5, 0.2, [0, 0]);
  const at = (a, b) => pennantAt(pn, a, b, [0, 0]);
  g.save();
  const petals = 8;
  g.fillStyle = INK; g.globalAlpha = reg === 'quiet' ? 0.6 : 0.85;
  for (let k = 0; k < petals; k++) {
    const a0 = (k / petals) * TAU, a1 = a0 + TAU / petals * 0.5, r0 = 0.045, r1 = 0.15;
    const p0 = at(0.5 + Math.cos(a0) * r0, 0.2 + Math.sin(a0) * r0 * 1.2), p1 = at(0.5 + Math.cos(a0 + 0.2) * r1, 0.2 + Math.sin(a0 + 0.2) * r1 * 1.2), p2 = at(0.5 + Math.cos(a1) * r0, 0.2 + Math.sin(a1) * r0 * 1.2);
    g.beginPath(); g.moveTo(p0[0], p0[1] + 0); g.lineTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.closePath(); g.fill();
  }
  g.globalAlpha = 1; g.fillStyle = reg === 'quiet' ? PAPER : WARM; g.beginPath(); g.arc(c[0], c[1], 2.2, 0, TAU); g.fill();
  g.restore();
}

// ── Printed borders: a strip of artwork drawn through the cloth in slices ──

const BORDER_H = 26, TOP_BAND = 12;
const stripMemo = new Map();
/** The banner's lower border, painted once: a saffron rule, then a row of hanging triangles, coral and saffron, inked. */
function borderSprite(reg, w, ss) {
  const key = `${reg}|${Math.round(w)}|${ss.toFixed(2)}`; let c = stripMemo.get(key);
  if (!c) {
    if (stripMemo.size > 8) stripMemo.clear();
    c = document.createElement('canvas'); c.width = Math.ceil(w * ss); c.height = Math.ceil(BORDER_H * ss);
    const g = c.getContext('2d'); g.scale(ss, ss);
    const C = CLOTH[reg], n = Math.round(w / 26), tw = w / n, cols = reg === 'quiet' ? [PAPER, PAPER] : [C.base[2], C.base[1]];
    g.fillStyle = C.border; g.fillRect(0, 0, w, 5);
    g.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      g.fillStyle = cols[i & 1]; g.strokeStyle = INK; g.lineWidth = 1;
      g.beginPath(); g.moveTo(i * tw + 0.5, 5); g.lineTo((i + 1) * tw - 0.5, 5); g.lineTo((i + 0.5) * tw, BORDER_H - 2); g.closePath(); g.fill(); g.globalAlpha = 0.85; g.stroke(); g.globalAlpha = 1;
      g.fillStyle = INK; g.globalAlpha = 0.7; g.beginPath(); g.arc((i + 0.5) * tw, 10.5, 1.5, 0, TAU); g.fill(); g.globalAlpha = 1;
    }
    g.strokeStyle = INK; g.globalAlpha = 0.7; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 5); g.lineTo(w, 5); g.stroke();
    stripMemo.set(key, c);
  }
  return c;
}
/** Print a strip sprite onto the cloth rows v in [v0, 1], in slices so it bends with the cloth. */
function printStrip(g, sprite, at, { w, h, v0, px, ss, slices = 18 }) {
  const sw = sprite.width / slices, sh = sprite.height, du = 1 / slices;
  for (let k = 0; k < slices; k++) {
    const ua = k * du, ub = (k + 1) * du;
    at(ua, v0, P00); at(ub, v0, P10); at(ua, 1, P01);
    const wl = (ub - ua) * w, hl = (1 - v0) * h;
    g.setTransform(px * (P10[0] - P00[0]) / wl, px * (P10[1] - P00[1]) / wl, px * (P01[0] - P00[0]) / hl, px * (P01[1] - P00[1]) / hl, px * P00[0], px * P00[1]);
    g.drawImage(sprite, k * sw, 0, sw + 0.6, sh, 0, 0, wl + 0.6 / ss, hl);
  }
  g.setTransform(px, 0, 0, px, 0, 0);
}
// ── Mode B: the banner ────────────────────────────────────────────────────

/**
 * Draw the banner: two ropes, the cloth (colour, a soft shading wash, wind-swept sea-sweep between captions), the printed phrase,
 * hatching, grain, ink and the weights.
 * ctx: { reg, sunSide, boil, px, fontOf, seed, grain?, noPrint? } (noPrint leaves the words off: the print-check's base picture)
 */
export function drawBanner(g, fr, rig, ctx) {
  const lap = ctx.lap ?? (() => {});
  const { reg, sunSide, boil, px, fontOf } = ctx, C = CLOTH[reg], sun = sunOf(sunSide);
  for (const r of fr.ropes) drawRope(g, r.pts, reg, boil, 2.8);
  lap('b.ropes');
  const { cols, rows, X, Y, Z } = fr.mesh, N1 = cols + 1, jb = Math.round((rows * TOP_BAND) / fr.mesh.h);
  const blow = fr.blow ?? clamp((1 - fr.c) / 0.78);
  // the outline, in screen px
  const top = [], bottom = [], left = [], right = [];
  for (let i = 0; i <= cols; i++) { top.push(sp(fr.mesh, i, 0)); bottom.push(sp(fr.mesh, i, rows)); }
  for (let j = 0; j <= rows; j++) { left.push(sp(fr.mesh, 0, j)); right.push(sp(fr.mesh, cols, j)); }
  const outline = polyPath([...top, ...right.slice(1), ...bottom.slice().reverse().slice(1), ...left.slice().reverse().slice(1)]);
  // the cloth: its colour, the saffron band along the top, then the shading wash and natural billow hatching
  g.fillStyle = C.base[0]; g.fill(outline);
  g.fillStyle = C.border; g.fill(polyPath([...top, ...Array.from({ length: cols + 1 }, (_, i) => sp(fr.mesh, cols - i, jb))]));
  shadeBuf.begin();
  const hatchP = new Path2D(), dark = (reg === 'quiet' ? 10 : 9) - Math.round(4 * blow);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * N1 + i, b = a + 1, d = a + N1, e = d + 1;
      const d1x = X[e] - X[a], d1y = Y[e] - Y[a], d1z = Z[e] - Z[a], d2x = X[d] - X[b], d2y = Y[d] - Y[b], d2z = Z[d] - Z[b];
      const tone = toneOfNormal(d1y * d2z - d1z * d2y, d1z * d2x - d1x * d2z, d1x * d2y - d1y * d2x, sun);
      const sa = sp(fr.mesh, i, j), sb = sp(fr.mesh, i + 1, j), se = sp(fr.mesh, i + 1, j + 1), sd = sp(fr.mesh, i, j + 1);
      shadeBuf.add(tone, sa[0], sa[1], sb[0], sb[1], se[0], se[1], sd[0], sd[1]);
      if (tone <= dark) {
        const mx = (sa[0] + se[0]) / 2, my = (sa[1] + se[1]) / 2, w = (sb[0] - sa[0]) * 0.8, h = (sd[1] - sa[1]) * 0.8;
        hatchP.moveTo(mx - w / 2, my - h / 2); hatchP.lineTo(mx + w / 2, my + h / 2);
        if (tone <= 4) { hatchP.moveTo(mx - w / 2, my + h / 2 - 3); hatchP.lineTo(mx + w / 2, my + h / 2 - 3 + h * 0.6); }
      }
    }
  }
  lap('b.cells');
  shadeBuf.flush(g, reg, outline, 0.3);
  lap('b.fill');
  // a woven look: faint threads across the cloth, fading softly as the cloth tilts away into depth
  if (blow < 0.7) threads(g, fr.mesh, reg, 1 - blow);
  lap('b.threads');
  // the printed phrase
  const lay = rig.phrases[fr.phraseIndex].layout, dims = { w: fr.mesh.w, h: fr.mesh.h };
  const at = (a, b, o) => bannerAt(fr.mesh, a, b, o);
  // words are printed ON the cloth: nothing of the print may leave its outline, whatever the sprites' affine does at a steep edge
  g.save(); g.clip(outline);
  printStrip(g, borderSprite(reg, fr.mesh.w, px * 1.4), at, { w: dims.w, h: dims.h, v0: 1 - BORDER_H / dims.h, px, ss: px * 1.4 });
  const pa = printAlpha(fr.c); // fades out naturally as the cloth blows oblique away toward the sea
  if (pa > 0.01 && !ctx.noPrint) {
    g.globalCompositeOperation = 'multiply';
    printGlyphs(g, lay.glyphs, dims, at, { size: lay.size, lh: lay.lh, fontOf, color: INK, ss: px * 1.4, px, alpha: 0.92 * pa });
  }
  // Subtle sea-air depth haze along the far trailing half as the banner blows away toward the horizon.
  if (blow > 0.06 && reg !== 'quiet') {
    const topMidY = top[cols >> 1][1], botMidY = bottom[cols >> 1][1];
    if (botMidY > topMidY + 4) {
      const grd = g.createLinearGradient(0, topMidY, 0, botMidY);
      grd.addColorStop(0, rgba(PAPER, 0));
      grd.addColorStop(0.55, rgba(PAPER, 0.06 * blow));
      grd.addColorStop(1, rgba(PAPER, 0.22 * blow));
      g.fillStyle = grd;
      g.fill(outline);
    }
  }
  g.restore();
  lap('b.print');
  g.save(); g.strokeStyle = INK; g.globalAlpha = reg === 'quiet' ? 0.5 : 0.42; g.lineWidth = 0.7; g.lineCap = 'round'; g.stroke(hatchP); g.restore();
  lap('b.hatch');
  lap('b.folds');
  // grain over the cloth
  if (reg !== 'quiet') { g.save(); g.globalAlpha = 0.28; g.fillStyle = grainPattern(g, '#6a5a38', { lo: 0.0, hi: 0.5 }); g.fill(outline); g.restore(); }
  lap('b.grain');
  // ink
  const sd = ctx.seed * 13 + boil * 3;
  ink(g, top, { width: 1.9, color: INK, alpha: 0.92, jitter: 0.5, seed: sd + 1, taper: 8, step: 3 });
  ink(g, bottom, { width: 1.9, color: INK, alpha: 0.92, jitter: 0.6, seed: sd + 2, taper: 8, step: 3 });
  ink(g, left, { width: 1.6, color: INK, alpha: 0.88, jitter: 0.4, seed: sd + 3, taper: 6, step: 3 });
  ink(g, right, { width: 1.6, color: INK, alpha: 0.88, jitter: 0.4, seed: sd + 4, taper: 6, step: 3 });
  // the border seams, drawn in the cloth
  { const seam = []; for (let i = 0; i <= cols; i += 1) seam.push(sp(fr.mesh, i, jb)); ink(g, seam, { width: 0.8, color: INK, alpha: 0.5, jitter: 0.3, seed: sd + 5 + jb, taper: 8, step: 3 }); }
  lap('b.ink');
  // the weights, one in each lower corner, trailing subtly inward and scaling with depth as the cloth blows toward the sea
  const wtScale = 1 - 0.16 * blow;
  for (const k of [0, 1]) {
    const col = k ? cols : 0;
    const cx = bottom[col][0], cy = bottom[col][1];
    const prev = sp(fr.mesh, col, Math.max(0, rows - 2));
    let dx = cx - prev[0], dy = cy - prev[1];
    const dl = Math.hypot(dx, dy) || 1;
    // Blend cloth tangent with gravity so weights hang plumb at rest and trail naturally in a sea-bound gust
    dx = lerp(0, dx / dl, 0.7 * blow);
    dy = lerp(1, Math.max(0.25, dy / dl), 0.7 * blow);
    const norm = Math.hypot(dx, dy) || 1; dx /= norm; dy /= norm;
    const cordL = 7 * wtScale, wDist = 12 * wtScale, ang = Math.atan2(dy, dx) - Math.PI / 2;
    g.save(); g.lineCap = 'round';
    g.strokeStyle = INK; g.lineWidth = 1.3 * wtScale; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + dx * cordL, cy + dy * cordL); g.stroke();
    g.fillStyle = reg === 'quiet' ? PAPER : WARM; g.strokeStyle = INK; g.lineWidth = 1.3 * wtScale;
    g.beginPath(); g.ellipse(cx + dx * wDist, cy + dy * wDist, 4.2 * wtScale, 5.4 * wtScale, ang, 0, TAU); g.fill(); g.stroke();
    g.restore();
  }
}
const sp = (mesh, i, j) => { const k = j * (mesh.cols + 1) + i; return [mesh.X[k], mesh.Y[k] + SP * mesh.Z[k]]; };

/** Faint weave: a few thread lines along the rows, following the cloth. */
function threads(g, mesh, reg, fade = 1) {
  const { cols, rows } = mesh, p = new Path2D();
  for (let j = 2; j < rows - 1; j += 2) { for (let i = 0; i <= cols; i++) { const q = sp(mesh, i, j); i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]); } }
  g.save(); g.strokeStyle = INK; g.globalAlpha = (reg === 'quiet' ? 0.06 : 0.07) * fade; g.lineWidth = 0.6; g.stroke(p); g.restore();
}

// ── Shadows from the one sun ──────────────────────────────────────────────

/**
 * What the carrier throws on the sand, painted on the layer between the backdrop and the palms: a soft wash with a few
 * hatching strokes along the sand, as the palms' own foot shadows are drawn. `sh` is bunting.js shadowOf().
 */
export function drawGroundShadow(g, sh, reg, boil) {
  const a = reg === 'quiet' ? 0.12 : 0.2;
  g.save(); g.lineCap = 'round';
  for (const poly of sh.ground) {
    if (poly.length < 3) continue;
    const path = polyPath(poly);
    g.fillStyle = rgba(INK, a); g.fill(path);
    // hatching along the sand, clipped to the shape
    let y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9;
    for (const p of poly) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
    g.save(); g.clip(path); g.strokeStyle = INK; g.globalAlpha = reg === 'quiet' ? 0.2 : 0.24; g.lineWidth = 0.7;
    const hp = new Path2D(), step = 3.2, jit = (boil % 3) * 0.4;
    for (let y = y0 + 1 + jit; y < y1; y += step) { for (let x = x0 - 6; x < x1; x += 24 + ((y * 7) % 9)) { hp.moveTo(x, y); hp.lineTo(x + 15 + ((x * 3) % 7), y + 0.2); } }
    g.stroke(hp); g.restore();
  }
  if (sh.cord) {
    g.strokeStyle = INK; g.globalAlpha = reg === 'quiet' ? 0.2 : 0.3; g.lineWidth = 1.3;
    g.beginPath(); sh.cord.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
  }
  g.restore();
}

/**
 * The cloth's shadow where it falls on the first palm's sunward side: a band on the trunk, below the tie, with hatching.
 * Drawn on top of the palm bitmaps, clipped to the trunk's half (centre to edge) so it never spills over the sky.
 */
export function drawTrunkShadow(g, tr, reg, boil) {
  if (!tr || tr.reach <= 0) return;
  const { tie, s0, s1 } = tr, { x, y, hw, tx, ty, nx, ny, side } = tie;
  const P = (s, o) => [x + tx * s + nx * o * side, y + ty * s + ny * o * side];
  const quad = [P(s0, -hw * 0.1), P(s0, hw * 0.98), P(s1, hw * 0.98), P(s1, -hw * 0.1)];
  const path = polyPath(quad), a = (reg === 'quiet' ? 0.32 : 0.45) * tr.reach;
  g.save();
  g.fillStyle = rgba(reg === 'quiet' ? INK : '#1d2a52', a); g.fill(path);
  g.clip(path); g.strokeStyle = INK; g.globalAlpha = (reg === 'quiet' ? 0.35 : 0.4) * tr.reach; g.lineWidth = 0.7; g.lineCap = 'round';
  const hp = new Path2D(), lo = Math.min(s0, s1), hi = Math.max(s0, s1), jit = (boil % 3) * 0.5;
  for (let s = lo + 1 + jit; s < hi; s += 3.4) { const A = P(s, hw * 0.98), B = P(s + 1.4, -hw * 0.1); hp.moveTo(A[0], A[1]); hp.lineTo(B[0], B[1]); }
  g.stroke(hp);
  g.restore();
}

