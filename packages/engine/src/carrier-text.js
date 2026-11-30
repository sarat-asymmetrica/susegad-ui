// Text in UV: laying a phrase into a carrier's calm rectangle, where the carrier is taut.
//
// The measuring kit `m` is injected: { oracle, fontOf(px), width(text, px) }, where `oracle` is a packages/type oracle
// (prepare / nextLine / stats / start), so a scene passes the type tier's oracle straight in. This file imports only
// type/layout.core.js, which imports nothing: no Pretext, no canvas. In Node, packages/type/oracle.fake.js is the oracle (every
// grapheme half the font size), enough for layout arithmetic and the gauges. Devanagari and Romi Konkani go through the same code: lines break by Pretext, glyph boxes are
// grapheme clusters (Intl.Segmenter), so a conjunct or a letter with its vowel sign is never cut.
//
// Lifted from the bunting sketch: clustersOf, glyphBoxes, layoutBanner. layText is layoutBanner generalised in two ways: it
// can lay into a READING RECT chosen from the carrier's tautness field (readingRect), and it returns the rectangle it used.
// With no reading rect it is layoutBanner exactly (proved in the lab over all three scripts; here a flat identity carrier is
// tested to lay as a plain row layout).

import { createLayout, rect } from '../../type/layout.core.js';

const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
export const clustersOf = s => (seg ? [...seg.segment(s)].map(x => x.segment) : [...s]);

/** Glyph boxes: one per non-space cluster, x from the prefix width so kerning is honoured. Lifted from bunting.js. */
export function glyphBoxes(m, text, px, x0, y0, lh) {
  const out = [];
  let prefix = '';
  for (const c of clustersOf(text)) {
    const xa = m.width(prefix, px);
    prefix += c;
    if (/^\s+$/u.test(c)) continue;
    out.push({ ch: c, x0: x0 + xa, x1: x0 + m.width(prefix, px), y0, y1: y0 + lh });
  }
  return out;
}

const range = (a, b, s) => { const o = []; for (let v = a; s > 0 ? v <= b : v >= b; v += s) o.push(v); return o; };
export const SIZES = range(50, 22, -2);

/**
 * Lay a phrase into a rectangle of the UV: the largest size from the list that fits, centred in the rectangle.
 * @param {{x:number,y:number,w:number,h:number}} r the rectangle, in UV px
 * @returns {{ size:number, lh:number, lines:object[], fits:boolean, glyphs:object[], rect:object }}
 */
export function layInRect(m, text, r, { sizes = SIZES, lead = 1.2 } = {}) {
  if (!sizes?.length) throw new RangeError('layInRect: sizes must list at least one size');
  const L = createLayout(m.oracle);
  let best = null;
  for (const size of sizes) {
    const prepared = L.prepare(text, m.fontOf(size));
    const res = L.layIntoShape([{ prepared, lineHeight: size * lead, align: 'center' }], rect(r.x, r.y, r.w, r.h), { top: r.y, bottom: r.y + r.h });
    best = { size, res };
    if (res.fits) break;
  }
  const { size, res } = best, lh = size * lead, used = res.lines.length * lh, dy = (r.h - used) / 2;
  const lines = res.lines.map(l => ({ text: l.text.replace(/\s+$/u, ''), x: l.x, y: l.y + dy, w: l.w, h: lh }));
  for (const l of lines) l.glyphs = glyphBoxes(m, l.text, size, l.x, l.y, lh);
  return { size, lh, lines, fits: res.fits, glyphs: lines.flatMap(l => l.glyphs), rect: r };
}

/**
 * The phrase on a carrier: the largest size that lays it inside the rectangle, centred. With `reading` (a rect in UV px, from
 * readingRect) the phrase goes there and the carrier keeps its size. Without it the carrier is as tall as the phrase needs
 * (`h` its least height, `hMax` its greatest; the biggest size wins, then the shortest height that holds the lines, in steps
 * of 8) inside padX/padY, which is bunting's layoutBanner.
 */
export function layText(m, text, { w, h, hMax = h, padX = 30, padY = 30, reading = null, sizes = SIZES, lead = 1.2 } = {}) {
  if (reading) { const r = layInRect(m, text, reading, { sizes, lead }); return { ...r, w, h }; }
  if (!sizes?.length) throw new RangeError('layText: sizes must list at least one size');
  const L = createLayout(m.oracle);
  let best = null, H = h;
  outer: for (const size of sizes) {
    const prepared = L.prepare(text, m.fontOf(size));
    for (let hh = h; hh <= hMax + 1e-6; hh += 8) {
      const r = L.layIntoShape([{ prepared, lineHeight: size * lead, align: 'center' }], rect(padX, padY, w - 2 * padX, hh - 2 * padY), { top: padY, bottom: hh - padY });
      best = { size, r }; H = hh;
      if (r.fits) break outer;
    }
  }
  const { size, r } = best, lh = size * lead;
  const used = r.lines.length * lh, dy = (H - 2 * padY - used) / 2;
  const lines = r.lines.map(l => ({ text: l.text.replace(/\s+$/u, ''), x: l.x, y: l.y + dy, w: l.w, h: lh }));
  for (const l of lines) l.glyphs = glyphBoxes(m, l.text, size, l.x, l.y, lh);
  return { size, lh, lines, fits: r.fits, w, h: H, glyphs: lines.flatMap(l => l.glyphs), rect: { x: padX, y: padY, w: w - 2 * padX, h: H - 2 * padY } };
}

/**
 * Where on a carrier to put the words: the largest rectangle, grown from the middle of the carrier's UV, inside which the
 * tautness field is at least `level` everywhere (sampled on an n x n grid). Shrinks greedily from the side whose strip is
 * least taut. Returns a rect in UV px, or null when even a small middle patch is not taut enough.
 * @param {(a:number,b:number)=>number} tautness the carrier's field at this t (0..1)
 */
export function readingRect(tautness, dims, { level = 0.6, n = 28, minFrac = 0.25, pad = 0 } = {}) {
  const T = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => tautness(i / n, j / n)));
  let i0 = 0, i1 = n, j0 = 0, j1 = n;
  const strip = (side) => {
    let s = 0, c = 0, lo = 1;
    if (side === 'l' || side === 'r') { const i = side === 'l' ? i0 : i1; for (let j = j0; j <= j1; j++) { s += T[j][i]; c++; lo = Math.min(lo, T[j][i]); } }
    else { const j = side === 't' ? j0 : j1; for (let i = i0; i <= i1; i++) { s += T[j][i]; c++; lo = Math.min(lo, T[j][i]); } }
    return { mean: s / c, lo };
  };
  const ok = () => { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (T[j][i] < level) return false; return true; };
  let guard = 4 * n;
  while (!ok() && guard-- > 0) {
    if ((i1 - i0) < minFrac * n || (j1 - j0) < minFrac * n) return null;
    let worst = null, wv = 2;
    for (const side of ['l', 'r', 't', 'b']) { const s = strip(side); if (s.lo >= level) continue; if (s.mean < wv) { wv = s.mean; worst = side; } }
    if (!worst) break;
    if (worst === 'l') i0++; else if (worst === 'r') i1--; else if (worst === 't') j0++; else j1--;
  }
  if (!ok()) return null;
  const x0 = (i0 / n) * dims.w + pad, x1 = (i1 / n) * dims.w - pad, y0 = (j0 / n) * dims.h + pad, y1 = (j1 / n) * dims.h - pad;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
