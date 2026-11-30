// Words in the free space round obstacles that move, held still for a window of time.
//
// layZones fits words into ONE shape. This is the other half of the page: a band of
// text with things standing in it (a palm, a lantern, a boat, a hand), where the words
// flow into the room left on either side, and where the things sway, so the room has to
// be the room that stays free for the whole time the words are on screen.
//
//   obstacleOfShape(shape)                  a library shape (rect, ellipse, polygon...) as an obstacle
//   envelopeOf(obstacleAt, t0, t1, opts)    the union of an obstacle over a window of time
//   slotsOf(container, obstacles, a, b)     one band becomes several slots (>= minSlot wide)
//   layAround(oracle, blocks, opts)         words flow into those slots, 'column' or 'row' order
//   dwellPlan / planAt / planPeriod         when each caption shows, from its word count
//   linesTouching(lines, obstacleAt, ...)   the check: which lines meet an obstacle, sampled over time
//
// An OBSTACLE is plain data behind a function: (top, bottom) -> { l, r } | [{ l, r }] | null,
// the intervals of that band it blocks, in the same units as the container. A moving obstacle
// is a function of time returning one: obstacleAt(t). Nothing here knows what a palm is; a
// palm package (or a lantern, or a boat) turns its pose into intervals and hands them over.
//
// Pure: no DOM, no canvas, no vendor. Text is measured by an injected oracle
// ({ start, nextLine }, as in layout.core.js), so Node tests use oracle.fake.js and the page
// uses the library's Pretext oracle. Harvested from lab/sketches/words-palms/core.js.
// Import it by its own door: '../../type/layout.around.js' (index.js does not re-export it).

import { crossing, NUDGE } from './layout.core.js';

const asList = v => (!v ? [] : Array.isArray(v) ? v : [v]);

function mergeIntervals(list, gap = 0) {
  const sorted = [...list].sort((p, q) => p.l - q.l), out = [];
  for (const iv of sorted) {
    const m = out[out.length - 1];
    if (m && iv.l <= m.r + gap) { if (iv.r > m.r) m.r = iv.r; } else out.push({ l: iv.l, r: iv.r });
  }
  return out;
}

/**
 * A library shape (layout.core.js: rect, arch, ellipse, polygon, shapeOf(...)) as an obstacle: where it stands, it blocks.
 *
 * A POLYGON is read from its outline, so a notched or many-limbed silhouette (a boat with a mast, a palm with its
 * fronds) keeps every stretch of every row: the cross-section is taken at the band's two edges and at each vertex
 * between them, and between two such rows the stretches are joined, which is exact for straight sides. `pad` widens it.
 *
 * Any other shape answers only the room INSIDE a band (the width common to its top and bottom edges), which is the
 * right sense for words and the wrong one for a thing words must keep out of: across a curved edge the inside
 * under-covers. So it is asked along `slices + 1` lines across the band (the two edges included) and the chords are
 * united, and `pad` covers what lies between the lines. The shape must be one stretch per row (convex, or at least
 * without notches; a shape that answers one chord per row cannot say more, and a notched shape that is not a
 * polygon should be handed over as intervals instead). How big a `pad`: the most an edge moves between two
 * neighbouring lines, that is `gap * steepest slope` of the edge, where `gap = (bottom - top) / slices`. For a CONVEX
 * shape the width is unimodal in y, so only the one gap that holds its widest row can under-cover, and by the dip of
 * the edge inside that gap: for an ellipse about `rx * (gap / (2 * ry)) ** 2 / 2`, 0.2 px for rx 100, ry 50 and a
 * 6 px gap. A rect is exact with neither.
 */
export const obstacleOfShape = (shape, { slices = 16, pad = 0 } = {}) => (top, bottom) => {
  const out = shape.points ? polygonStretches(shape.points, top, bottom) : [];
  if (!shape.points) {
    for (let i = 0; i <= slices; i++) {
      const y = top + ((bottom - top) * i) / slices, r = shape(y, y);
      if (r && r.w > 0) out.push({ l: r.x, r: r.x + r.w });
    }
  }
  return out.length ? mergeIntervals(out.map(iv => ({ l: iv.l - pad, r: iv.r + pad }))) : null;
};

/**
 * Every stretch of a polygon's interior in a band. Cross-sections are taken just inside the band's edges and each
 * vertex row between them (a polygon changes its number of stretches only at a vertex); between two such rows the sides
 * are straight, so each stretch is the hull of itself at the two ends, found by running the straight sides out to the row.
 */
function polygonStretches(points, top, bottom) {
  const ys = [...new Set(points.map(p => p[1]))].sort((p, q) => p - q).filter(y => y > top + 2 * NUDGE && y < bottom - 2 * NUDGE);
  if (!(bottom - top > 2 * NUDGE)) return crossing(points, (top + bottom) / 2).map(([l, r]) => ({ l, r }));
  const marks = [top, ...ys, bottom], out = [];
  for (let i = 0; i + 1 < marks.length; i++) {
    const ya = marks[i] + NUDGE, yb = marks[i + 1] - NUDGE, a = crossing(points, ya), b = crossing(points, yb);
    if (a.length !== b.length || yb <= ya) { for (const [l, r] of [...a, ...b]) out.push({ l, r }); continue; }
    const along = (p, q, y) => p + ((q - p) * (y - ya)) / (yb - ya); // the side through (ya, p) and (yb, q), at y
    a.forEach((p, k) => {
      const ends = [marks[i], marks[i + 1]];
      out.push({ l: Math.min(...ends.map(y => along(p[0], b[k][0], y))), r: Math.max(...ends.map(y => along(p[1], b[k][1], y))) });
    });
  }
  return out;
}

// ── The time problem: an envelope over a window ───────────────────────────

/**
 * The obstacle that holds for the whole of [t0, t1]: the union, band by band, of
 * `obstacleAt(t)` at `samples` times (or every `step` seconds, both ends included).
 *
 * The guarantee is for the SAMPLED moments, plus `pad`: between two samples the obstacle can reach past the union
 * by as much as it moves in half a step, and only `pad` covers that. Say how fast it can go with `maxSpeed` (units
 * per second, the fastest any edge moves, in x or in y) and the pad is derived: `maxSpeed * step / 2`, because no
 * moment is more than half a step from a sample (with one sample, the whole window). An explicit `pad` or `padY` only ever
 * adds to it. There is no default pad: a sway and a gust are different problems, and a number picked for one
 * hides the other. A bare call has no margin.
 *
 * `obstacleAt` must be a pure function of time: it is called at many times, in order, and again. `pad` widens every
 * interval and `padY` widens the band, which smooths the edge down the page. `samples` is at least 1; a `step`
 * that is not above zero throws a TypeError (an envelope of infinitely many samples cannot be made).
 * @param {(t: number) => (top: number, bottom: number) => object} obstacleAt
 */
export function envelopeOf(obstacleAt, t0, t1, { step = 0.3, samples, pad = 0, padY = 0, maxSpeed = 0 } = {}) {
  if (samples === undefined && !(step > 0)) throw new TypeError(`envelopeOf: step must be above zero (got ${step})`);
  const n = Math.max(1, Math.floor(samples ?? Math.max(2, Math.ceil((t1 - t0) / step) + 1)));
  const reach = maxSpeed * (n === 1 ? Math.abs(t1 - t0) : Math.abs(t1 - t0) / (n - 1) / 2);
  const px = Math.max(pad, reach), py = Math.max(padY, reach);
  const at = Array.from({ length: n }, (_, i) => obstacleAt(n === 1 ? t0 : t0 + ((t1 - t0) * i) / (n - 1)));
  const fn = (top, bottom) => mergeIntervals(at.flatMap(ob => asList(ob(top - py, bottom + py)).map(iv => ({ l: iv.l - px, r: iv.r + px }))));
  fn.samples = n;
  return fn;
}

// ── Slots: a band, minus what is blocked ───────────────────────────────────

/**
 * The stretches of a band left once the obstacles are taken out, left to right, each at least `minSlot` wide.
 * `container` is a library shape ((top, bottom) -> { x, w } | null).
 * @returns {Array<{ x: number, w: number }>}
 */
export function slotsOf(container, obstacles, top, bottom, { minSlot = 0 } = {}) {
  const room = container(top, bottom);
  if (!room || room.w <= 0) return [];
  const blocked = [];
  for (const ob of asList(obstacles)) for (const iv of asList(ob(top, bottom))) if (iv.r > room.x && iv.l < room.x + room.w) blocked.push(iv);
  const out = [];
  let x = room.x;
  const end = room.x + room.w;
  for (const iv of mergeIntervals(blocked)) {
    if (iv.l - x >= minSlot - 1e-9) out.push({ x, w: iv.l - x });
    x = Math.max(x, iv.r);
  }
  if (end - x >= minSlot - 1e-9) out.push({ x, w: end - x });
  return out;
}

// ── Laying words round: reading order and the fill ─────────────────────────

/**
 * Give every slot a chain: the same column carried down the bands. A slot continues the chain of a
 * slot above it that it overlaps; when one slot splits in two (above a crown, then either side of
 * it) the left one continues and the right one starts a new chain.
 */
function chainSlots(bands) {
  const chains = [];
  let prev = [];
  bands.forEach((slots, k) => {
    const taken = new Set(), now = [];
    for (const s of slots) {
      s.band = k;
      let id = -1;
      for (const p of prev) {
        const ov = Math.min(s.x + s.w, p.x + p.w) - Math.max(s.x, p.x);
        if (ov > 0.25 * Math.min(s.w, p.w) && !taken.has(p.chain) && (id < 0 || p.chain < id)) id = p.chain;
      }
      if (id < 0) { id = chains.length; chains.push({ id, start: k, slots: [] }); }
      taken.add(id); s.chain = id; chains[id].slots.push(s); now.push(s);
    }
    prev = now;
  });
  return chains;
}

/**
 * Lay blocks of text round obstacles.
 *
 * The page is a baseline grid of bands one line high. Each band has its slots (slotsOf); the slots are put in
 * reading order and the words are poured into them one line at a time, each at its own width (the
 * oracle chooses every break).
 *   mode 'column'  read down each side: a column is carried down the bands and filled before the next one,
 *                  as a newspaper treats a photograph in the middle of its text (the default for reading at a distance)
 *   mode 'row'     read across each band, left slot then right slot, jumping the obstacle (editorial)
 * A slot where a word would have to break in the middle is skipped, never squeezed, so no word is cut and a
 * Devanagari conjunct is never split. Blocks are poured one after another, each starting on a fresh line; they
 * share the first block's line height.
 *
 * @param {object} oracle  { start, nextLine(prepared, cursor, width) }
 * @param {Array<{ prepared, lineHeight, align? }>} blocks  prepared at the size they will be seen, lineHeight in CSS px
 * @param {{ container, obstacles, top, bottom, scale?, minSlot?, maxSlot?, mode?, maxSlots?, minChain?, balance?, minCap?, cap?, minLast? }} o
 *   balance: shortest chains that still hold the text (columns come out even, none shorter than minCap lines); cap: most lines in one chain
 *   minLast: when the words run over into a second column, that last column must hold at least this many lines (no orphan in a far pocket)
 *   maxSlot: a slot wider than this is trimmed to it (a measure that reads); the trimmed slot keeps to the container wall it touches, centred when it touches both walls or neither
 *   fits: false means the pour stopped early (a word fit no slot, or the room ran out): `lines` then holds only the part that fit
 * @returns {{ lines, fits, bottom, slots, chains, cap }}
 *   lines: [{ block, text, x, y, w, h, room, slot, chain }]; slots: every slot in reading order
 */
export function layAround(oracle, blocks, o) {
  const { container, obstacles = [], top, bottom, scale = 1, minSlot = 0, maxSlot = Infinity, mode = 'column', maxSlots = 3, minChain = 2, balance = false, minCap = 1, minLast = 0 } = o;
  if (!blocks.length) return { lines: [], fits: true, bottom: top, slots: [], chains: [], cap: o.cap ?? Infinity }; // nothing to lay
  const lh = blocks[0].lineHeight / scale, nb = Math.floor((bottom - top) / lh + 1e-9);
  const bands = [];
  const edges = asList(obstacles).length;
  for (let k = 0; k < nb; k++) {
    const y = top + k * lh;
    let slots = slotsOf(container, obstacles, y, y + lh, { minSlot });
    if (slots.length > maxSlots) slots = [...slots].sort((a, b) => b.w - a.w).slice(0, maxSlots).sort((a, b) => a.x - b.x);
    const room = container(y, y + lh);
    bands.push(slots.map(s => {
      let { x, w } = s;
      if (w > maxSlot) { // trim to a readable measure, toward the side that touches an obstacle
        const atLeft = room && x <= room.x + 1e-6, atRight = room && x + w >= room.x + room.w - 1e-6;
        x = atLeft && !atRight ? x : !atLeft && atRight ? x + w - maxSlot : x + (w - maxSlot) / 2;
        w = maxSlot;
      }
      return { x, w, y, h: lh };
    }));
  }
  const chains = chainSlots(bands);
  // chains with fewer than minChain lines are orphans: left empty
  const live = chains.filter(c => c.slots.length >= minChain || mode === 'row');
  let ordered;
  if (mode === 'row') ordered = bands.flat();
  else {
    const meanX = c => c.slots.reduce((s, q) => s + q.x + q.w / 2, 0) / c.slots.length;
    const first = live.filter(c => c.start === 0).sort((a, b) => meanX(a) - meanX(b));
    const later = live.filter(c => c.start !== 0).sort((a, b) => meanX(a) - meanX(b));
    ordered = [...first, ...later].flatMap(c => c.slots);
    if (!edges) ordered = bands.flat(); // no obstacles: one chain, same thing
  }
  ordered.forEach((s, i) => { s.order = i; });

  const pour = cap => {
    const lines = [], used = new Map();
    let bi = 0, cursor = oracle.start, si = 0;
    while (bi < blocks.length && si < ordered.length) {
      const b = blocks[bi], s = ordered[si];
      if ((used.get(s.chain) ?? 0) >= cap && mode === 'column') { si++; continue; }
      const line = oracle.nextLine(b.prepared, cursor, s.w * scale);
      if (line === null) { bi++; cursor = oracle.start; continue; }
      if (line.brokeWord) { si++; continue; }
      const w = line.width / scale;
      const x = b.align === 'center' ? s.x + (s.w - w) / 2 : s.x;
      lines.push({ block: bi, text: line.text, x, y: s.y, w, h: s.h, room: s.w, slot: s.order, chain: s.chain });
      used.set(s.chain, (used.get(s.chain) ?? 0) + 1);
      cursor = line.end; si++;
    }
    let done = bi >= blocks.length;
    if (!done && bi === blocks.length - 1 && oracle.nextLine(blocks[bi].prepared, cursor, 1e6) === null) done = true;
    // an orphan: the paragraph ends alone in a far pocket. Not a fit; a smaller size will do better.
    if (done && minLast > 0 && mode === 'column' && used.size > 1) {
      const lastChain = lines[lines.length - 1].chain;
      if ((used.get(lastChain) ?? 0) < minLast) done = false;
    }
    return { lines, fits: done };
  };

  let cap = o.cap ?? Infinity, res = pour(cap);
  if (balance && mode === 'column' && res.fits) {
    let lo = minCap, hi = Math.max(minCap, ...live.map(c => c.slots.length));
    // the smallest cap that still holds everything: fewer lines per column means more columns used, evenly
    while (lo < hi) { const mid = (lo + hi) >> 1; if (pour(mid).fits) hi = mid; else lo = mid + 1; }
    cap = lo; res = pour(cap);
  }
  const lines = res.lines;
  return { lines, fits: res.fits, bottom: lines.length ? Math.max(...lines.map(l => l.y + l.h)) : top, slots: ordered, chains: live, cap };
}

// ── The check, shared by tests and a debug overlay ─────────────────────────

/**
 * The lines that meet an obstacle at any sampled moment of [t0, t1]: a line meets it when its
 * x-extent overlaps a blocked interval in its own band. Sample denser than the envelope did
 * (this is the proof, the envelope is the claim). Returns [{ line, t }], first moment each.
 * @param {(t: number) => (top: number, bottom: number) => object} obstacleAt
 */
export function linesTouching(lines, obstacleAt, t0, t1, { step = 0.1, grow = 0 } = {}) {
  const hits = new Map(), n = Math.max(2, Math.ceil((t1 - t0) / step) + 1);
  for (let i = 0; i < n; i++) {
    const t = t0 + ((t1 - t0) * i) / (n - 1), ob = obstacleAt(t);
    for (const l of lines) {
      if (hits.has(l)) continue;
      if (asList(ob(l.y - grow, l.y + l.h + grow)).some(iv => iv.r > l.x - grow && iv.l < l.x + l.w + grow)) hits.set(l, t);
    }
  }
  return [...hits].map(([line, t]) => ({ line, t }));
}

// ── Reading time ───────────────────────────────────────────────────────────

/** Words in a caption, in any script that separates words with spaces. */
export const wordCount = text => (text.trim().match(/\S+/gu) ?? []).length;

/**
 * When each caption shows. About a second a word on top of a base, never under `min` seconds held; words arrive
 * over `enter`, leave over `leave`, and one caption's leaving ends before the next one's arriving begins.
 * @param {Array<{ id: string, words: number }>} captions
 * @returns {Array<{ id, enterAt, t0, t1, leaveEnd, hold }>}
 *   enterAt..t0 the words arrive; t0..t1 they are still; t1..leaveEnd they leave. The window to be free is enterAt..leaveEnd.
 */
export function dwellPlan(captions, { start = 0, perWord = 1.0, base = 3, min = 6, enter = 0.9, leave = 0.9, gap = 0.5 } = {}) {
  let at = start;
  return captions.map(c => {
    const hold = Math.max(min, base + perWord * c.words);
    const enterAt = at, t0 = enterAt + enter, t1 = t0 + hold, leaveEnd = t1 + leave;
    at = leaveEnd + gap;
    return { id: c.id, enterAt, t0, t1, leaveEnd, hold, gap };
  });
}

const shift = (e, d) => ({ ...e, enterAt: e.enterAt + d, t0: e.t0 + d, t1: e.t1 + d, leaveEnd: e.leaveEnd + d });
export const planPeriod = plan => plan[plan.length - 1].leaveEnd + (plan[plan.length - 1].gap ?? 0.5) - plan[0].enterAt; // the seam is the plan's own gap (0.5 for a hand-built plan)

/** Where the playlist is at time t (it loops): { index, phase: 'enter'|'hold'|'leave'|'gap', u, cycle, entry }. */
export function planAt(plan, t) {
  const start = plan[0].enterAt, period = planPeriod(plan);
  const cycle = Math.floor((t - start) / period), tt = t - cycle * period, d = cycle * period;
  for (let i = 0; i < plan.length; i++) {
    const e = plan[i];
    if (tt < e.enterAt) { const j = (i + plan.length - 1) % plan.length; return { index: j, phase: 'gap', u: 1, cycle, entry: shift(plan[j], d) }; }
    if (tt < e.t0) return { index: i, phase: 'enter', u: (tt - e.enterAt) / (e.t0 - e.enterAt), cycle, entry: shift(e, d) };
    if (tt < e.t1) return { index: i, phase: 'hold', u: (tt - e.t0) / (e.t1 - e.t0), cycle, entry: shift(e, d) };
    if (tt < e.leaveEnd) return { index: i, phase: 'leave', u: (tt - e.t1) / (e.leaveEnd - e.t1), cycle, entry: shift(e, d) };
  }
  return { index: plan.length - 1, phase: 'gap', u: 1, cycle, entry: shift(plan[plan.length - 1], d) };
}
