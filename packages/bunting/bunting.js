// Bunting, the pure half: carries words on pennants or a cloth banner between two palms. Pure function of (scene, t).
//   makeScene / poseOf / tieOn     two palms and trunk tie points
//   catenary                       hanging cord of fixed length L (closed form)
//   makeRig / phaseOf              playlist, UV word layout, rope lengths, reading lull
//   pennantFrame / bannerFrame     mode A (pennants) and mode B (wind-swept sea banner)
//   glyphJacobians                 cloth distortion metrics for legibility checks

import { rng, clamp, lerp, smoothstep, TAU, windField, layText, glyphBoxes, clustersOf, defineCarrier } from '../engine/index.js';
import { coconut, palmWind, posePalm, response } from '../palm/palm.js';

export { clustersOf };

export const W = 1600, H = 900;
/** Screen y per unit of z (towards the viewer): the palm sketch's camera pitch. */
export const SP = 0.2;

// ── The scene: palms, wind ─────────────────────────────────────────────────

/** Where the palms stand (stage px; S = px per palm height). The first two carry the carrier; the third is a witness. */
export const PLACES = [
  { x: 330, base: 806, S: 540, seed: 21, lean: 0.45 },
  { x: 1255, base: 816, S: 560, seed: 22, lean: 0.45 },
  { x: 1520, base: 796, S: 340, seed: 23, lean: 1 },
];

export function makeScene({ seed = 7, wind = 1, dirDeg = 16, cap = true, spectrum = 'sea' } = {}) {
  const field = windField(seed, { gustStrength: wind, meanSpeed: 0.2 * Math.min(1, wind), dirDeg, center: W / 2, span: 1800, cap, spectrum });
  const palms = PLACES.map(p => coconut(p.seed, { x: p.x, z: 0, lean: p.lean }));
  const rest = palms.map(p => posePalm(p, null, 0, { detail: 0.4 }));
  return { seed, wind, cap, field, palms, rest };
}

/** Palm i posed at t (the rest pose when `still`). */
export function poseOf(scene, i, t, { still = false, detail = 0.45, flutter = 1 } = {}) {
  const palm = scene.palms[i];
  return posePalm(palm, still ? null : palmWind(scene.field, palm, t), still ? 0 : t, { detail, flutter });
}

/**
 * A point on the trunk at fraction s of its height, in stage px. `side` (+1 right, -1 left) picks the trunk's
 * edge facing the other palm, where the rope leaves it. hw is the half-width the palm is drawn with.
 */
export function tieOn(pose, place, s, side = 1) {
  const tr = pose.trunk, n = tr.length, f = clamp(s) * (n - 1), i = Math.min(n - 2, Math.floor(f)), u = f - i;
  const a = tr[i], b = tr[i + 1];
  const cx = lerp(a[0], b[0], u), cy = lerp(a[1], b[1], u), w = lerp(a[2], b[2], u);
  const p0 = tr[Math.max(0, i - 1)], p1 = tr[Math.min(n - 1, i + 2)];
  let tx = p1[0] - p0[0], ty = p1[1] - p0[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
  const S = place.S, x = place.x + cx * S, y = place.base + cy * S, hw = w * S, nx = -ty, ny = tx;
  return { x, y, hw, tx, ty, nx, ny, ex: x + side * nx * hw, ey: y + side * ny * hw, s, side };
}

// ── The cord ──────────────────────────────────────────────────────────────

/**
 * A hanging cord of length L between (ax, ay) and (bx, by), y down, ax < bx. Closed form:
 * y = c - a cosh((x - x0) / a), solved for `a` from the length by Newton from the right of the root.
 * L is never taken shorter than the chord (an inextensible cord pulled straight).
 */
export function catenary(ax, ay, bx, by, L) {
  const d = bx - ax, dyUp = ay - by, chord = Math.hypot(d, dyUp);
  L = Math.max(L, chord * (1 + 1e-5));
  const c = Math.sqrt(Math.max(L * L - dyUp * dyUp, 0)), r = Math.max(c / d, 1 + 1e-9);
  let k = Math.sqrt(6 * (r - 1)) * 1.0001 + 1e-9;
  for (let it = 0; it < 40; it++) {
    const sh = Math.sinh(k), ch = Math.cosh(k), dk = (sh / k - r) / ((k * ch - sh) / (k * k));
    k -= dk;
    if (!(Math.abs(dk) > 1e-13 * k)) break;
  }
  const a = d / (2 * k), z = clamp(dyUp / L, -0.999999, 0.999999);
  const x0 = (ax + bx) / 2 - a * 0.5 * Math.log((1 + z) / (1 - z));
  const c0 = -ay - a * Math.cosh((ax - x0) / a), shA = Math.sinh((ax - x0) / a);
  const cat = {
    a, x0, c0, ax, ay, bx, by, L,
    y: x => -(c0 + a * Math.cosh((x - x0) / a)),
    slope: x => -Math.sinh((x - x0) / a),
    /** x at arc length s from A */
    xOf: s => x0 + a * Math.asinh(s / a + shA),
    sOf: x => a * (Math.sinh((x - x0) / a) - shA),
    sag: 0,
  };
  // the deepest the cord hangs below the chord
  let sag = 0;
  for (let i = 1; i < 16; i++) { const x = ax + (d * i) / 16; sag = Math.max(sag, cat.y(x) - lerp(ay, by, i / 16)); }
  cat.sag = sag;
  return cat;
}

// ── Wind histories ────────────────────────────────────────────────────────

export const HN = 44, HDT = 0.1;

/** Force histories (speed squared, split along and across) at x over the last HN*HDT seconds. */
export function historyAt(field, x, t, n = HN, dt = HDT) {
  const al = new Float64Array(n + 1), cr = new Float64Array(n + 1), sp = new Float64Array(n + 1);
  let gust = 0, speed = 0;
  for (let k = 0; k <= n; k++) {
    const w = field.at(x, 0, t - k * dt), s2 = w.speed * w.speed;
    al[k] = s2 * w.dx; cr[k] = s2 * w.dz; sp[k] = s2;
    if (k === 0) { gust = w.gust; speed = w.speed; }
  }
  return { al, cr, sp, gust, speed };
}
const mixHist = (a, b, f) => { const o = new Float64Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * f; return o; };
/** The histories at fraction u along a row of nodes spread over [0, 1]. */
function histAtU(nodes, u) {
  const J = nodes.length, f = clamp(u) * (J - 1), j = Math.min(J - 2, Math.floor(f)), q = f - j;
  return { al: mixHist(nodes[j].al, nodes[j + 1].al, q), cr: mixHist(nodes[j].cr, nodes[j + 1].cr, q), sp: mixHist(nodes[j].sp, nodes[j + 1].sp, q), speed: lerp(nodes[j].speed, nodes[j + 1].speed, q), gust: lerp(nodes[j].gust, nodes[j + 1].gust, q) };
}
/** A modal drive: the force across the nodes projected onto sin(m pi u). */
function modeDrive(nodes, key, m) {
  const J = nodes.length, n = nodes[0][key].length, o = new Float64Array(n);
  for (let j = 0; j < J; j++) { const w = (2 / J) * Math.sin((m * Math.PI * (j + 0.5)) / J); const h = nodes[j][key]; for (let i = 0; i < n; i++) o[i] += w * h[i]; }
  return o;
}
const NODES = 4;
function nodesAlong(field, xa, xb, t) {
  const out = [];
  for (let j = 0; j < NODES; j++) out.push(historyAt(field, lerp(xa, xb, (j + 0.5) / NODES), t));
  return out;
}

// ── Text in UV: measuring, merging, laying ─────────────────────────────────

/**
 * The phrase on a banner: the largest size from the list that lays it inside the rectangle, centred. The banner is as tall as
 * the phrase needs: `h` is its least height and `hMax` its greatest (default h, a fixed height); the biggest size wins, and at
 * that size the shortest height that holds the lines, in steps of 8. So a long caption gets a taller cloth, not smaller type.
 */
export const layoutBanner = layText;

// ── Pennants carry whole words, or single letters ──

export const SLOTS = 7;
/** Kept for the old splitter's tests: the most letters a word can have and still be thought "short". Pennants no longer split words. */
export const FLAG_WORD = 4;
const PUNCT = /^[\p{P}\p{S}]+$/u;
/** A word as its letters (grapheme clusters, so a Devanagari conjunct or a letter with its vowel sign is never broken); punctuation rides the letter before it. */
export function lettersOf(word) {
  const units = [];
  for (const c of clustersOf(word)) { if (PUNCT.test(c) && units.length) units[units.length - 1] += c; else units.push(c); }
  return units;
}
/**
 * A word as the pieces printed on pennants: always the whole word, one piece. (Round 3: splitting by syllable read badly in a
 * hall, "Fir|st ses|si|on". A word that is too long for a flag is the banner's job: see pennantSuits.) `max` and `fits` are kept
 * so callers need not change.
 */
export function flagsOfWord(word) { return [word]; }
/** Letters mode: a caption that is one word of at most `max` letters is spelled out, a letter to a flag (classic bunting). */
export function spelled(text, max = SLOTS) {
  const t = text.trim();
  return !/\s/u.test(t) && lettersOf(t).length >= 2 && lettersOf(t).length <= max;
}
/**
 * A caption cut into beats, each of at most `max` flags: a caption that is one short word is SPELLED, a letter to a flag;
 * otherwise a whole word to a flag, and a long caption is shown as a few beats (a beat ends after a comma or full stop when it can).
 * @returns {{ text: string, spelled: boolean, words: { w: string, flags: string[] }[] }[]}
 */
export function beatsOf(text, max = SLOTS) {
  if (spelled(text, max)) { const w = text.trim(); return [{ text: w, spelled: true, words: [{ w, flags: lettersOf(w) }] }]; }
  const words = text.trim().split(/\s+/u).filter(Boolean).map(w => ({ w, flags: [w] }));
  const beats = [];
  let i = 0;
  while (i < words.length) {
    if (words.length - i <= max) { beats.push(words.slice(i)); break; }
    let j = i, cutP = -1;
    while (j < words.length && j - i < max) { j++; if (j - i >= 2 && /[.,;:!?]$/u.test(words[j - 1].w)) cutP = j; }
    // an even split is kinder than seven and then one: avoid leaving a single word on the last beat
    let cut = cutP > i ? cutP : j;
    if (words.length - cut === 1 && cut - i > 2) cut--;
    beats.push(words.slice(i, cut)); i = cut;
  }
  return beats.map(ws => ({ text: ws.map(x => x.w).join(' '), spelled: false, words: ws }));
}
/**
 * Does a caption suit the pennant string? Yes when it is one short word (spelled) or at most `maxWords` whole words, none too wide
 * to print at `minPx`. Anything longer or wordier belongs on the banner. `width(text, px)` is the measuring kit's.
 */
export function pennantSuits(text, { width, slotW, slotH = slotW * 1.12, slots = SLOTS, maxWords = Math.min(4, slots), minPx = 24 } = {}) {
  if (spelled(text, slots)) return spelledFits(text, { width, slotW, slotH, minPx });
  const ws = text.trim().split(/\s+/u).filter(Boolean);
  if (ws.length > maxWords) return false;
  return wordsFit(text, { width, slotW, slotH, minPx });
}
/** A spelled word's letters may be as big as half a flag's height allows and shrink to fit its width: do they hold `minPx` and fit there? */
function spelledFits(text, { width, slotW, slotH, minPx }) {
  return minPx <= Math.min(64, Math.floor((slotH * 0.5) / 1.15)) && lettersOf(text.trim()).every(l => width(l, minPx) <= pennantRoom(slotW, slotH, minPx));
}
/**
 * Can every piece of a caption be printed on a flag at `minPx` or more (a spelled word by its letters, any other caption by its
 * whole words)? The test for a forced `carrier="pennants"`: a word that fits no flag is the banner's job (see rigFor in the scene).
 */
export function pennantFits(text, { width, slotW, slotH = slotW * 1.12, slots = SLOTS, minPx = 11 } = {}) {
  return spelled(text, slots) ? spelledFits(text, { width, slotW, slotH, minPx }) : wordsFit(text, { width, slotW, slotH, minPx });
}
function wordsFit(text, { width, slotW, slotH, minPx }) {
  return text.trim().split(/\s+/u).filter(Boolean).every(w => width(w, minPx) <= pennantRoom(slotW, slotH, minPx));
}
/** The widest a piece may be at font size px inside a pennant of this size. */
export function pennantRoom(slotW, slotH, px) { return slotW * (1 - PEN_TEXT_TOP - (px * 1.15) / slotH) - 8; }

/** Where the words start down a pennant (below the hem), as a fraction of its height. */
export const PEN_TEXT_TOP = 0.1;
/**
 * One beat on the string: which pennant carries which piece. Every piece is set at one size (the largest that fits
 * the narrowest room, up to 46 px) so the string reads as lettering, and each word keeps its own colour.
 */
export function layoutPennants(m, beat, { slotW, slotH, slots = SLOTS, maxPx = 64, minPx = 11 }) {
  const words = typeof beat === 'string' ? beatsOf(beat)[0].words : beat.words ?? beat;
  const flags = words.flatMap((w, wi) => w.flags.map(text => ({ text, wi }))).slice(0, slots), start = Math.floor((slots - flags.length) / 2);
  const spelledOut = !!(beat && beat.spelled);
  const fitOf = tok => {
    const floor = Math.max(11, Math.min(minPx, maxPx));
    for (let px = maxPx; px >= floor; px--) { if (m.width(tok, px) <= pennantRoom(slotW, slotH, px) && (!spelledOut || px * 1.15 <= slotH * 0.5)) return px; }
    return floor;
  };
  const size = Math.min(...flags.map(f => fitOf(f.text))), lh = size * 1.15;
  const boxes = flags.map((f, i) => {
    const tw = m.width(f.text, size), x0 = (slotW - tw) / 2;
    return { slot: start + i, text: f.text, wi: spelledOut ? i : f.wi, tw, size, lh, glyphs: glyphBoxes(m, f.text, size, x0, slotH * PEN_TEXT_TOP, lh) };
  });
  return { size, lh, tokens: boxes, bySlot: new Map(boxes.map(b => [b.slot, b])), spelled: spelledOut, fits: boxes.every(b => b.tw <= pennantRoom(slotW, slotH, b.size) + 1e-6) };
}

// ── Reading time: when each caption shows ─────────────────────────────────

/** Words in a caption, in any script that separates words with spaces. */
export const wordCount = text => (text.trim().match(/\S+/gu) ?? []).length;

/**
 * When each caption shows. About a second a word on top of a base, never under `min` seconds held; words arrive over `enter`,
 * leave over `leave`, and one caption's leaving ends before the next one's arriving begins.
 * @returns {Array<{ id, enterAt, t0, t1, leaveEnd, hold }>} enterAt..t0 arrive; t0..t1 still; t1..leaveEnd leave.
 */
export function dwellPlan(captions, { start = 0, perWord = 1.0, base = 3, min = 6, enter = 0.9, leave = 0.9, gap = 0.5 } = {}) {
  let at = start;
  return captions.map(c => {
    const hold = Math.max(min, base + perWord * c.words);
    const enterAt = at, t0 = enterAt + enter, t1 = t0 + hold, leaveEnd = t1 + leave;
    at = leaveEnd + gap;
    return { id: c.id, enterAt, t0, t1, leaveEnd, hold };
  });
}
const shiftEntry = (e, d) => ({ ...e, enterAt: e.enterAt + d, t0: e.t0 + d, t1: e.t1 + d, leaveEnd: e.leaveEnd + d });
/** Where the playlist is at time t (it loops): { index, phase: 'enter'|'hold'|'leave'|'gap', u, cycle, entry }. */
export function planAt(plan, t) {
  const end = plan[plan.length - 1].leaveEnd + 0.5, start = plan[0].enterAt, period = end - start;
  const cycle = Math.floor((t - start) / period), tt = t - cycle * period, n = plan.length;
  for (let i = 0; i < n; i++) {
    const e = plan[i];
    if (tt < e.enterAt) return { index: (i + n - 1) % n, phase: 'gap', u: 1, cycle, entry: shiftEntry(plan[(i + n - 1) % n], cycle * period) };
    if (tt < e.t0) return { index: i, phase: 'enter', u: (tt - e.enterAt) / (e.t0 - e.enterAt), cycle, entry: shiftEntry(e, cycle * period) };
    if (tt < e.t1) return { index: i, phase: 'hold', u: (tt - e.t0) / (e.t1 - e.t0), cycle, entry: shiftEntry(e, cycle * period) };
    if (tt < e.leaveEnd) return { index: i, phase: 'leave', u: (tt - e.t1) / (e.leaveEnd - e.t1), cycle, entry: shiftEntry(e, cycle * period) };
  }
  return { index: n - 1, phase: 'gap', u: 1, cycle, entry: shiftEntry(plan[n - 1], cycle * period), period };
}
export const planPeriod = plan => plan[plan.length - 1].leaveEnd + 0.5 - plan[0].enterAt;

/**
 * A caption cut for the banner: whole when `fits(text)` says the cloth holds it at a size worth reading, otherwise halved at the
 * stop nearest the middle (or the middle word) and each half tried again, down to single words.
 */
export function bannerBeats(text, fits) {
  const ws = text.trim().split(/\s+/u).filter(Boolean);
  if (ws.length < 2 || fits(ws.join(' '))) return [ws.join(' ')];
  let cut = Math.ceil(ws.length / 2), bd = Infinity;
  for (let k = 1; k < ws.length; k++) { const d = Math.abs(k - ws.length / 2); if (/[.,;:!?]$/u.test(ws[k - 1]) && d <= ws.length / 3 && d < bd) { cut = k; bd = d; } }
  return [...bannerBeats(ws.slice(0, cut).join(' '), fits), ...bannerBeats(ws.slice(cut).join(' '), fits)];
}

// ── The rig: the carrier's fixed side ──────────────────────────────────────

/** Heights on the trunks (fractions of the stem) where the carriers are tied. */
export const TIES = { cord: 0.72, bannerTop: 0.72 };
/** The height on the right-hand trunk that matches the left tie's height at rest, so a carrier hangs level when the air is still. */
function levelS(pose, place, y) { let lo = 0.2, hi = 0.97; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (tieOn(pose, place, m, -1).ey > y) lo = m; else hi = m; } return (lo + hi) / 2; }
const ROPE = 56, ROPE_DROP = 44; // how far a banner's corner sits from its trunk, px; and how far below the tie it hangs at rest
const PACE = { read: { perWord: 1.0, base: 3, min: 6 }, demo: { perWord: 0.35, base: 1.5, min: 4 } };

/**
 * @param {ReturnType<typeof makeScene>} scene
 * @param {{ mode: 'pennant'|'banner', captions: { id: string, text: string }[], measure: object, pace?: 'read'|'demo', sizes?: number[] }} o
 */
export function makeRig(scene, { mode, captions, measure, pace = 'read', sizes, bannerMaxH = 264, slots: nSlots = SLOTS, flagPx = 64, minPx = 0 } = {}) {
  const ties = {};
  for (const [k, s0] of [['cord', TIES.cord], ['banner', TIES.bannerTop]]) ties[k] = [s0, levelS(scene.rest[1], PLACES[1], tieOn(scene.rest[0], PLACES[0], s0, +1).ey)];
  const lA = tieOn(scene.rest[0], PLACES[0], ties.cord[0], +1), rA = tieOn(scene.rest[1], PLACES[1], ties.cord[1], -1);
  const d0 = rA.ex - lA.ex;
  const cordL = Math.hypot(d0, rA.ey - lA.ey) * 1.03;
  const margin = 36, gap = 3, slotW = (cordL - 2 * margin - gap * (nSlots - 1)) / nSlots, slotH = slotW * 1.12;
  const lUp = tieOn(scene.rest[0], PLACES[0], ties.banner[0], +1), rUp = tieOn(scene.rest[1], PLACES[1], ties.banner[1], -1);
  const bw = Math.hypot(rUp.ex - lUp.ex, rUp.ey - lUp.ey) - 2 * ROPE, bh = 176;
  // pennants carry a caption a beat at a time, a whole word (or a letter) to a flag (see beatsOf); the banner carries it whole.
  // `suits[id]` says whether the caption suits the pennants at all (a short word or a few short ones); the rest belong on the banner.
  const floorPx = Math.max(24, minPx);
  const suits = Object.fromEntries(captions.map(c => [c.id, pennantSuits(c.text, { width: measure.width, slotW, slotH, slots: nSlots, minPx: floorPx })]));
  const fits = Object.fromEntries(captions.map(c => [c.id, pennantFits(c.text, { width: measure.width, slotW, slotH, slots: nSlots, minPx: Math.max(11, minPx) })]));
  // a legibility floor (`minPx`, in the carrier's own px): the banner never sets type under it, and a caption that cannot be laid at
  // that size in the cloth is shown as a few beats instead (fewer words at a size you can read, never the same words smaller)
  const lays = (() => { const base = sizes ?? range(50, 22, -2), top = Math.max(...base), keep = base.filter(v => v >= Math.min(minPx, top)); return keep.length ? keep : [top]; })();
  const layB = text => layoutBanner(measure, text, { w: bw, h: bh, hMax: Math.max(bh, bannerMaxH), sizes: lays });
  const items = captions.flatMap(c => mode === 'pennant'
    ? beatsOf(c.text, nSlots).map((b, k, all) => ({ id: all.length > 1 ? `${c.id}.${k + 1}` : c.id, cap: c.id, text: b.text, full: c.text, beat: k, beats: all.length, bw: b }))
    : bannerBeats(c.text, t => layB(t).fits).map((t, k, all) => ({ id: all.length > 1 ? `${c.id}.${k + 1}` : c.id, cap: c.id, text: t, full: c.text, beat: k, beats: all.length })));
  const caps = items.map(c => ({ id: c.id, text: c.text, words: wordCount(c.text) }));
  const plan = dwellPlan(caps, { start: 0, ...PACE[pace], enter: 2.8, leave: 1.7, gap: 0.5 }).map((e, i) => ({ ...e, cap: items[i].cap, beat: items[i].beat, beats: items[i].beats }));
  const banner = { w: bw, h: bh, cols: 28, rows: 20 };
  const phrases = items.map(c => mode === 'banner'
    ? { id: c.id, cap: c.cap, text: c.text, full: c.full, beat: c.beat, beats: c.beats, layout: layB(c.text) }
    : { id: c.id, cap: c.cap, text: c.text, full: c.full, beat: c.beat, beats: c.beats, layout: layoutPennants(measure, c.bw, { slotW, slotH, slots: nSlots, maxPx: flagPx, minPx }) });
  const r = rng(`rig:${scene.seed}`);
  const slots = Array.from({ length: nSlots }, (_, i) => ({
    i, f: r.range(0.8, 1.3), zeta: r.range(0.26, 0.4), ph: r.range(0, TAU), ph2: r.range(0, TAU), ph3: r.range(0, TAU), color: i % 3,
    s0: margin + i * (slotW + gap),
  }));
  // tables for the banner's modes, so a frame is a few hundred multiplications
  const { cols, rows } = banner, su = [1, 2, 3].map(m => Float64Array.from({ length: cols + 1 }, (_, i) => Math.sin((m * Math.PI * i) / cols)));
  const sv = [1, 2].map(m => Float64Array.from({ length: rows + 1 }, (_, j) => Math.sin((m * Math.PI * j) / rows)));
  const rho = new Float64Array((cols + 1) * (rows + 1));
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = i / cols, v = j / rows;
    const R = smoothstep(0.02, 0.2, u) * smoothstep(0.02, 0.2, 1 - u) * smoothstep(0, 0.22, v) * smoothstep(0, 0.22, 1 - v);
    rho[j * (cols + 1) + i] = 0.35 + 0.65 * R;
  }
  // the koel's way in and out: the crown of the witness palm to the right, and of the first palm
  const crown = i => [PLACES[i].x + scene.rest[i].crown[0] * PLACES[i].S, PLACES[i].base + scene.rest[i].crown[1] * PLACES[i].S];
  const koel = { from: crown(2), to: crown(0) };
  return { mode, koel, suits, fits, minPx, nSlots, ties, plan, phrases, cordL, margin, gap, slotW, slotH, slots, banner, rope: ROPE, ropeLen: Math.hypot(ROPE, ROPE_DROP), tables: { su, sv, rho }, d0, scene, restTies: { lA, rA, lUp, rUp } };
}
const range = (a, b, s) => { const o = []; for (let v = a; s > 0 ? v <= b : v >= b; v += s) o.push(v); return o; };

// ── The playlist, and the lull ─────────────────────────────────────────────

/** Where the playlist is at t, with the lull: 0 free, 1 the ropes fully drawn taut for reading. */
export function phaseOf(rig, t) {
  const pa = planAt(rig.plan, t), n = rig.plan.length;
  let lull = 0;
  if (pa.phase === 'enter') lull = smoothstep(0.35, 1, pa.u);
  else if (pa.phase === 'hold') lull = 1;
  else if (pa.phase === 'leave') lull = 1 - smoothstep(0, 0.3, pa.u);
  return { ...pa, lull, next: (pa.index + 1) % n };
}
/** A rig held at the middle of a phrase's reading, for the still (reduced motion). */
export const stillPhase = (rig, index = 0) => ({ index, phase: 'hold', u: 0.5, lull: 1, next: (index + 1) % rig.plan.length, entry: rig.plan[index], cycle: 0 });

// ── A koel on the cord ─────────────────────────────────────────────────────

/**
 * Now and then a koel flies in from the witness palm, perches on the carrier, shifts, and leaves for the first palm.
 * Rare: about one reading in eight, and only a reading long enough to hold the whole visit, so she is never there
 * while a phrase changes. A pure function of (rig, t): the visit belongs to one reading of one cycle of the playlist.
 * @returns {null | { phase: 'in'|'sit'|'out', u: number, flap: number, female: boolean, from: number[], to: number[], xi: number, xi2: number, on: number, shift: number, off: number, tIn: number, tOut: number, hop: number }}
 */
export const KOEL = { chance: 0.12, fly: 1.2, leave: 1.05, minHold: 5.6, margin: 0.3 };
export function koelVisit(rig, t) {
  const pa = planAt(rig.plan, t);
  if (pa.phase !== 'hold') return null;
  const e = pa.entry, hold = e.t1 - e.t0;
  const r = rng(`koel:${rig.scene.seed}:${pa.cycle}:${pa.index}`);
  if (hold < KOEL.minHold || r() > KOEL.chance) return null;
  const room = hold - 2 * KOEL.margin - KOEL.fly - KOEL.leave, sit = Math.min(room, r.range(2.6, 4.2)), slack = Math.max(0, room - sit);
  const tIn = e.t0 + KOEL.margin + r() * slack * 0.8, on = tIn + KOEL.fly, off = on + sit, tOut = off + KOEL.leave;
  const k = rig.koel, xi = r.range(0.25, 0.42) + (r() < 0.5 ? 0 : 0.26), xi2 = clamp(xi + (r() < 0.5 ? -1 : 1) * r.range(0.07, 0.11), 0.12, 0.88), shift = on + sit * r.range(0.4, 0.6);
  if (t < tIn || t > tOut) return null;
  const female = r() < 0.5;
  const phase = t < on ? 'in' : t < off ? 'sit' : 'out';
  const u = phase === 'in' ? (t - tIn) / KOEL.fly : phase === 'out' ? (t - off) / KOEL.leave : (t - on) / sit;
  const hop = smoothstep(0, 0.4, t - shift); // the little hop from the first spot to the second
  return { phase, u, flap: t * (phase === 'sit' ? 3 : 14) + pa.index, female, from: k.from, to: k.to, xi, xi2, on, shift, off, tIn, tOut, hop, t };
}

/** A tied string pulled down by a weight at fraction xi along it: a tent, rounded where the weight sits. 1 under the weight. */
function tent(u, xi) {
  const a = u / xi, b = (1 - u) / (1 - xi), K = 0.1;
  const sm = -K * Math.log(Math.exp(-a / K) + Math.exp(-b / K)), top = -K * Math.log(2 * Math.exp(-1 / K));
  return Math.max(0, sm / top);
}
/** A mass on a spring, unit step response: how a cord settles after a weight is put on it (or after it is taken off, in the 1 minus). */
const DIP_F = 1.25, DIP_Z = 0.2;
function stepResp(tau) {
  if (tau <= 0) return 0;
  const w = TAU * DIP_F, wd = w * Math.sqrt(1 - DIP_Z * DIP_Z);
  return 1 - Math.exp(-DIP_Z * w * tau) * (Math.cos(wd * tau) + (DIP_Z / Math.sqrt(1 - DIP_Z * DIP_Z)) * Math.sin(wd * tau));
}
/**
 * The cord's dip under a koel, a function of u (0..1 along the cord): a point load on a tied string deflects it by
 * F L xi (1 - xi) / T, where T is the cord's horizontal tension (the catenary's parameter a times its weight per
 * length); the cord answers like a mass on a spring (about 1.25 Hz, lightly damped) so it settles with a little
 * bounce after she lands and springs back, past where it was, when she leaves. `kappa` is her weight in px of cord.
 * Returns a function u -> px down, or null when there is no visit.
 */
export function perchDip(v, t, tension, L, { kappa = 150, max = 30, fixed = 0 } = {}) {
  if (!v) return null;
  const amp = xi => (fixed ? fixed * 4 * xi * (1 - xi) : clamp((kappa * L * xi * (1 - xi)) / tension, 0, max));
  const a1 = amp(v.xi), a2 = amp(v.xi2);
  // a weight put on at `on`, moved at `shift`, taken off at `off`: superposed steps
  const w1 = stepResp(t - v.on) - stepResp(t - v.shift), w2 = stepResp(t - v.shift) - stepResp(t - v.off);
  if (Math.abs(w1) < 1e-4 && Math.abs(w2) < 1e-4) return null;
  return u => a1 * w1 * tent(u, v.xi) + a2 * w2 * tent(u, v.xi2);
}

// ── Mode A: pennants ──────────────────────────────────────────────────────

/**
 * How much of the cord's slack the knots take up while a phrase is read: all of it, down to a sag of about 1 per cent of excess.
 * (The lab drew three parts in four. On the library's sea wind a koel sitting on a half-slack cord steepened the end pennants
 * to 19.5 degrees of baseline tilt, past the kit's dwell limit of 15; drawn fully taut the worst is 12.7.)
 */
export const TAUT = 1;
const PSI_FLAT = 1.52, LIFT = 0.5, RIPPLE = 0.85;
const PEN_K = 0.9, PEN_PHI = 0.95, PEN_PSI = 0.8;
const cordModes = [{ f: 0.5, zeta: 0.16, B: 78 }, { f: 1.0, zeta: 0.16, B: 38 }, { f: 1.65, zeta: 0.18, B: 16 }];

/** The pennant's lift-and-drop angle at t (radians off vertical, about the cord), for slot delay d. */
function psiEvent(ph, d, t) {
  const e = ph.entry, liftAt = e.t1 + 0.1 + d, dropAt = e.enterAt + 0.15 + d, w = TAU * 0.85, zeta = 0.3, wd = w * Math.sqrt(1 - zeta * zeta);
  const drop = tau => (tau < 0 ? PSI_FLAT : PSI_FLAT * Math.exp(-zeta * w * tau) * Math.cos(wd * tau));
  if (ph.phase === 'enter' || ph.phase === 'hold') return drop(t - dropAt);
  if (ph.phase === 'leave') return t < liftAt ? drop(t - dropAt) : PSI_FLAT * smoothstep(0, LIFT, t - liftAt);
  return PSI_FLAT; // gap
}
/** Which phrase the pennant carries at t: it changes while it lies flat, edge on. */
function shownIndex(ph, d, t) {
  if (ph.phase === 'gap') return ph.next;
  if (ph.phase === 'leave' && t >= ph.entry.t1 + 0.1 + d + LIFT) return ph.next;
  return ph.index;
}

/** How far the printed word may be turned within its pennant to read level, and how much of the tilt it takes out (rad). */
const LEVEL_MAX = 0.46, LEVEL_GAIN = 0.92;

/**
 * The string of pennants at t. `poses` are the two carrying palms posed at t (any detail).
 * @returns {{ mode: 'pennant', t, phase, lull, ties, cat, cord: number[][], pennants: object[], phraseIndex: number, koel: object|null }}
 */
export function pennantFrame(rig, scene, poses, t, { still = false, phase = null } = {}) {
  const ph = phase ?? (still ? stillPhase(rig) : phaseOf(rig, t)), lull = ph.lull;
  const tl = tieOn(poses[0], PLACES[0], rig.ties.cord[0], +1), tr = tieOn(poses[1], PLACES[1], rig.ties.cord[1], -1);
  // the line drawn taut for reading: the knots take up the slack the palms made, all of it (see TAUT), leaving a sag of about 1 per cent of excess
  const chord = Math.hypot(tr.ex - tl.ex, tr.ey - tl.ey), Lr = rig.cordL - (rig.cordL - chord * 1.01) * TAUT * lull;
  const cat = catenary(tl.ex, tl.ey, tr.ex, tr.ey, Math.min(rig.cordL, Lr)), L = cat.L;
  const nodes = still ? null : nodesAlong(scene.field, tl.ex, tr.ex, t);
  // a koel on the cord, if one is visiting: her weight dips it (a point load on the catenary)
  const visit = still ? null : (ph.koel !== undefined ? ph.koel : koelVisit(rig, t));
  const dipF = perchDip(visit, t, cat.a, L);
  const dipAt = u => (dipF ? dipF(u) : 0);
  // cord modes: swing out of the picture plane, driven by the cross-wind across the nodes
  const mz = cordModes.map((cm, k) => {
    if (!nodes) return 0;
    const R = response(modeDrive(nodes, 'cr', k + 1), HDT, cm.f, cm.zeta).angle;
    return cm.B * Math.tanh(2.2 * R) / (1 + 1.2 * lull);
  });
  const zOf = u => mz[0] * Math.sin(Math.PI * u) + mz[1] * Math.sin(2 * Math.PI * u) + mz[2] * Math.sin(3 * Math.PI * u);
  const NC = 48, cord = [];
  for (let i = 0; i <= NC; i++) {
    const s = (L * i) / NC, x = cat.xOf(s), y = cat.y(x) + dipAt(s / L), z = zOf(s / L);
    cord.push([x, y + SP * z]);
  }
  const pennants = [];
  rig.slots.forEach((sl, j) => {
    const s0 = sl.s0, s1 = s0 + rig.slotW, um = (s0 + rig.slotW / 2) / L;
    const xa = cat.xOf(s0), xb = cat.xOf(s1);
    const A3 = [xa, cat.y(xa) + dipAt(s0 / L), zOf(s0 / L)], B3 = [xb, cat.y(xb) + dipAt(s1 / L), zOf(s1 / L)];
    // a pennant sewn to a sloping cord turns with it, but gravity brings it back toward the vertical
    const phi0 = -0.8 * Math.atan2(B3[1] - A3[1], B3[0] - A3[0]);
    let phi = phi0, psi = 0, amp = 0, speed = 0;
    if (nodes) {
      const h = histAtU(nodes, um);
      phi += PEN_PHI * Math.tanh(PEN_K * response(h.al, HDT, sl.f, sl.zeta).angle);
      psi = PEN_PSI * Math.tanh(1.8 * response(h.cr, HDT, sl.f * 0.9, sl.zeta).angle);
      speed = h.speed;
      amp = 0.03 + 0.2 * smoothstep(0.15, 1.1, speed);
      const m = 1 / (1 + 3.4 * lull);
      phi = phi0 + (phi - phi0) * m; psi *= m;
    }
    const d = ((s0 + rig.slotW / 2) / L) * RIPPLE; // the ripple that lifts the string runs along it, left to right
    const psiEv = still ? 0 : psiEvent(ph, d, t);
    const idx = still ? ph.index : shownIndex(ph, d, t);
    const lay = rig.phrases[idx].layout, tok = lay.bySlot.get(j) ?? null;
    const pn = {
      slot: j, i: j, tl: A3, tr: B3, w: rig.slotW, h: rig.slotH, phi, psi: psi + psiEv, psiEv, A: amp * rig.slotH, f: sl.f * 1.4 + 1.1, ph: sl.ph, ph2: sl.ph2, t: still ? 0 : t,
      lull, color: tok ? tok.wi % 3 : sl.color, token: tok, size: lay.size, phraseIndex: idx, speed, level: 0, lvc: null,
    };
    if (tok) levelText(pn, tok);
    pennants.push(pn);
  });
  const koel = visit ? koelOnCord(rig, visit, cord, NC) : null;
  return { mode: 'pennant', t, phase: ph, lull, ties: { l: tl, r: tr }, cat, cord, pennants, phraseIndex: ph.phase === 'gap' ? ph.next : ph.index, koel, dip: dipF ? dipAt(visit.xi) : 0 };
}

/** The pennant's word is turned within the cloth to read level: it takes out most of the tilt the pennant's own slope gives it. */
function levelText(pn, tok) {
  const g0 = tok.glyphs[0], g1 = tok.glyphs[tok.glyphs.length - 1];
  const cx = (g0.x0 + g1.x1) / 2, cy = (g0.y0 + g0.y1) / 2, hw = Math.max(8, (g1.x1 - g0.x0) / 2);
  pn.lvc = [cx, cy];
  pn.level = 0;
  const p0 = pennantAt(pn, (cx - hw) / pn.w, cy / pn.h, [0, 0]), p1 = pennantAt(pn, (cx + hw) / pn.w, cy / pn.h, [0, 0]);
  const tilt = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
  // a wide word turned too far would swing its ends above the hem: the room above it (less the hem) limits the turn
  const room = Math.max(0, g0.y0 - 0.07 * pn.h), cap = Math.min(LEVEL_MAX, Math.asin(clamp((0.8 * room) / hw, 0, 1)));
  pn.level = -clamp(tilt * LEVEL_GAIN, -cap, cap);
}
/** The map for a pennant's printed word: pennantAt after turning the word's layout about its middle by pn.level. */
export function pennantTextAt(pn, a, b, out = [0, 0]) {
  if (!pn.level) return pennantAt(pn, a, b, out);
  const [cx, cy] = pn.lvc, x = a * pn.w - cx, y = b * pn.h - cy, c = Math.cos(pn.level), s = Math.sin(pn.level);
  return pennantAt(pn, (cx + x * c - y * s) / pn.w, (cy + x * s + y * c) / pn.h, out);
}

/** Where the koel is, and what she is doing, drawn from the cord as the load dips it. Stage px; (x, y) are her feet. */
function koelOnCord(rig, v, cord, NC) {
  const onCord = xi => { const i = clamp(xi * NC, 0, NC - 1e-6), k = Math.floor(i), f = i - k; return [lerp(cord[k][0], cord[k + 1][0], f), lerp(cord[k][1], cord[k + 1][1], f)]; };
  return koelPose(v, onCord(v.phase === 'out' ? v.xi2 : lerp(v.xi, v.xi2, v.hop)));
}
/**
 * The koel at a visit's moment, given the spot on the carrier she is aiming for, sitting on or leaving from.
 * In: from the witness palm's crown to the spot, on a curved glide, wings beating faster as she brakes. Sit: on the spot,
 * hopping to the second spot at `shift` and turning to look that way. Out: to the first palm, climbing as she goes.
 */
function koelPose(v, perch) {
  let x = perch[0], y = perch[1], sitting = v.phase === 'sit', dir = -1;
  if (v.phase === 'in') {
    const e = v.u * v.u * (3 - 2 * v.u), arc = Math.sin(Math.PI * Math.min(1, v.u * 1.15)) * 26 * (1 - e * 0.6);
    x = lerp(v.from[0], perch[0], e); y = lerp(v.from[1], perch[1], e) - arc - (1 - e) * 4;
  } else if (v.phase === 'out') {
    const e = v.u * v.u * (2 - v.u);
    x = lerp(perch[0], v.to[0], e); y = lerp(perch[1], v.to[1], e) - Math.sin(Math.PI * Math.min(1, v.u)) * 40 - Math.min(1, v.u * 3) * 10 * (1 - v.u);
  } else {
    y -= Math.sin(Math.PI * clamp((v.t - v.shift) / 0.4, 0, 1)) * 7; // the hop to the second spot
    if (v.t > v.shift + 0.2) dir = Math.sign(v.xi2 - v.xi) || -1; // and she turns to look the way she went
  }
  return { x, y, phase: v.phase, u: v.u, flap: v.flap, sitting, dir, female: v.female, hop: v.hop, since: v.t - v.on };
}

export const LULL_K = 7, PEN_LULL_K = 3;
const rhoPen = b => 1 - 0.65 * smoothstep(0.35, 0.95, b);
/** A point of a pennant's cloth at (a, b): a across the top edge 0..1, b down 0..1. World x, y (down), z (to the viewer). */
export function pennantWorld(pn, a, b, out = [0, 0, 0]) {
  const { tl, tr, h, phi, psi } = pn, hb = h * b, sphi = Math.sin(phi), cphi = Math.cos(phi), spsi = Math.sin(psi), cpsi = Math.cos(psi);
  let x = tl[0] + (tr[0] - tl[0]) * a + sphi * hb, y = tl[1] + (tr[1] - tl[1]) * a + cphi * cpsi * hb, z = tl[2] + (tr[2] - tl[2]) * a + cphi * spsi * hb;
  if (pn.A > 0) {
    const m = 1 / (1 + PEN_LULL_K * pn.lull * rhoPen(b)), bb = Math.pow(Math.max(0, b), 1.4);
    const wv = Math.sin(TAU * (pn.f * pn.t - 0.8 * b) + pn.ph) + 0.35 * Math.sin(TAU * (2.3 * pn.f * pn.t - 1.7 * b + 0.9 * a) + pn.ph2);
    z += pn.A * bb * wv * m * 1.3;
    x += 0.3 * pn.A * b * b * Math.sin(TAU * (0.8 * pn.f * pn.t - 0.6 * b) + pn.ph2) * m;
    y -= 0.12 * pn.A * b * b * Math.abs(wv) * m;
  }
  out[0] = x; out[1] = y; out[2] = z;
  return out;
}
/** Screen position of a pennant point. */
export function pennantAt(pn, a, b, out = [0, 0]) {
  const w = pennantWorld(pn, a, b, pennantTmp); out[0] = w[0]; out[1] = w[1] + SP * w[2]; return out;
}
const pennantTmp = [0, 0, 0];

// ── Mode B: the banner ────────────────────────────────────────────────────

const BMODES = [
  { m: 1, n: 1, f: 0.55, zeta: 0.22, B: 115, key: 'cr' },
  { m: 2, n: 1, f: 0.9, zeta: 0.2, B: 72, key: 'cr' },
  { m: 1, n: 2, f: 1.15, zeta: 0.2, B: 50, key: 'al' },
  { m: 3, n: 1, f: 1.6, zeta: 0.2, B: 28, key: 'cr' },
];
/** The breeze is never quite zero: a slow swell of the whole cloth (px), and how hard the lull holds it (see bannerFrame). */
const BREATH = 34, PERSP = 1 / 520;
/** Focal depth (px) and sea horizon y for perspective taper when the wind blows the banner away toward the sea (-z). */
const SEA_FOCAL = 780, SEA_HORIZON_Y = 690;
const C_MIN = 0.22;
/** The wind pushes the hung cloth sideways with at most this fraction of its weight: on two fixed ropes that turns the cloth a few degrees, never ten. */
const PUSH_MAX = 0.1;
/** A printed panel is stiffer than its hem: the billow modes reach the printed middle at only STIFF of their strength, and the full strength only toward the hem. */
export const STIFF = 0.3;
const stiff = v => STIFF + (1 - STIFF) * smoothstep(0.6, 0.95, v);
/** x^p for 0..1, but straight near 0: a true power below 1 has a vertical tangent at the pinned edge, which stands the cloth on its side there (edge-on, text and all). */
const soft = (x, p) => (x < 0.25 ? x * Math.pow(0.25, p - 1) : Math.pow(x, p));
/** Kept as an export for backwards compatibility; transitions now sweep the banner away toward the sea rather than pleating it. */
export const PLEATS = 5;

/** How strongly the sea-bound wind blows the banner away from the viewer (0 = hanging calmly, 1 = streaming back toward the sea). */
function blowAway(ph, t) {
  const e = ph.entry, w = TAU * 0.56;
  if (ph.phase === 'enter' || ph.phase === 'hold') {
    const tau = t - e.enterAt - 0.15;
    return tau <= 0 ? 1 : Math.max(0, (1 + w * tau) * Math.exp(-w * tau));
  }
  if (ph.phase === 'leave') return smoothstep(0.05, 0.92, ph.u);
  return 1;
}
const bannerShown = ph => (ph.phase === 'gap' ? ph.next : ph.index);

/**
 * The banner at t: a cloth mesh hung from two ropes tied to the trunks, a weight at each bottom corner.
 * Mesh vertices (cols+1) x (rows+1), row major, as x, y, z arrays (world; screen y is y + SP z, with -z away toward the sea).
 * The cloth keeps its full physical height H0; between captions a wind gust sweeps the cloth smoothly backward away from the
 * viewer toward the sea with natural sail curvature, travelling ripples, and perspective taper toward the horizon.
 */
export function bannerFrame(rig, scene, poses, t, { still = false, phase = null } = {}) {
  const ph = phase ?? (still ? stillPhase(rig) : phaseOf(rig, t)), lull = ph.lull;
  const { cols, rows, w: W0 } = rig.banner, ROPE_L = rig.ropeLen, H0 = rig.phrases[bannerShown(ph)].layout.h;
  const lUp = tieOn(poses[0], PLACES[0], rig.ties.banner[0], +1), rUp = tieOn(poses[1], PLACES[1], rig.ties.banner[1], -1);
  const TL = [lUp.ex, lUp.ey], TR = [rUp.ex, rUp.ey], chord = Math.hypot(TR[0] - TL[0], TR[1] - TL[1]);
  const blow = still ? 0 : blowAway(ph, t);
  const c = 1 - blow * (1 - C_MIN);
  // the cloth keeps its own width: when the palms lean in it is the ROPES that go slack (the cloth drops and the ropes steepen),
  // and when they lean apart the ropes go taut and lift it. No compression ever reaches the cloth; only wind makes it billow.
  const eps = chord / (W0 + 2 * rig.rope) - 1;
  let nodes = null; const a = new Float64Array(BMODES.length);
  let phiL = 0, psiL = 0, phiR = 0, psiR = 0, sw = 0;
  if (!still) {
    nodes = nodesAlong(scene.field, TL[0], TR[0], t);
    BMODES.forEach((bm, k) => { a[k] = bm.B * Math.tanh(2.1 * response(modeDrive(nodes, bm.key, bm.m), HDT, bm.f, bm.zeta).angle); });
    const hl = histAtU(nodes, 0.1), hr = histAtU(nodes, 0.9), mp = 1 / (1 + 3.4 * lull);
    sw = smoothstep(0.1, 1.0, nodes[1].speed);
    phiL = mp * 0.3 * Math.tanh(0.9 * response(hl.al, HDT, 0.62, 0.32).angle); phiR = mp * 0.3 * Math.tanh(0.9 * response(hr.al, HDT, 0.7, 0.32).angle);
    // Bias cross-wind swing gently away toward the sea (-z) rather than flapping back into the viewer's face.
    psiL = mp * (0.42 * Math.tanh(1.8 * response(hl.cr, HDT, 0.58, 0.3).angle) - 0.14 * sw);
    psiR = mp * (0.42 * Math.tanh(1.8 * response(hr.cr, HDT, 0.66, 0.3).angle) - 0.14 * sw);
  }
  // the wind pushes the whole hung cloth sideways like a pendulum on its two ropes: a lateral force fraction, tan of the swing
  const hang = hangCloth(TL, TR, W0, ROPE_L, H0 * (1 - 0.12 * blow), PUSH_MAX * Math.tanh(Math.tan(0.5 * (phiL + phiR)) / PUSH_MAX));
  const A = hang.A, B = hang.B, tlx = A[0], tly = A[1], trx = B[0], try_ = B[1];
  const gust = nodes ? nodes[1].gust : 0, speed = nodes ? nodes[1].speed : 0;
  const E = nodes ? 4 + 24 * smoothstep(0.1, 1.3, speed) : 0; // edge flutter, px
  const { su, sv, rho } = rig.tables, N1 = cols + 1;
  const X = new Float32Array(N1 * (rows + 1)), Y = new Float32Array(N1 * (rows + 1)), Z = new Float32Array(N1 * (rows + 1));
  const fe = 2.4 + 0.9 * smoothstep(0.2, 1.2, speed), ke = 2.2, pe = rig.slots[0].ph, pe2 = rig.slots[1].ph;
  const dz = new Float64Array(N1), cum = new Float64Array(N1), zSweep = new Float64Array(N1 * (rows + 1));
  // the breeze: a slow swell of the whole cloth and a second, faster, sliding along it
  const breath = nodes ? BREATH * (0.35 + 0.65 * sw) * (0.65 * Math.sin(TAU * (0.11 * t) + pe) + 0.35 * Math.sin(TAU * 0.19 * t + pe2)) : 0;
  const breath2 = nodes ? 0.5 * BREATH * (0.25 + 0.75 * sw) * Math.sin(TAU * 0.16 * t + pe2 * 1.7) : 0;

  // Build base cloth geometry: when hanging calmly (blow = 0), matches the hanging pendulum endpoints exactly;
  // when blown away toward the sea (blow > 0), integrates true full arc length H0 along a curved wind-filled sail into -z.
  const baseX = new Float64Array(N1 * (rows + 1)), baseY = new Float64Array(N1 * (rows + 1)), baseZ = new Float64Array(N1 * (rows + 1));
  if (blow <= 1e-4) {
    const bot = (x, y, phi, psi) => [x + Math.sin(phi) * H0, y + Math.cos(phi) * Math.cos(psi) * H0, Math.cos(phi) * Math.sin(psi) * H0];
    const BL = bot(tlx, tly, phiL, psiL), BR = bot(trx, try_, phiR, psiR);
    const mx = (BL[0] + BR[0]) / 2, my = (BL[1] + BR[1]) / 2, dx = BR[0] - BL[0], dy = BR[1] - BL[1], dl = Math.hypot(dx, dy) || 1, k = W0 / 2 / dl;
    BL[0] = mx - dx * k; BL[1] = my - dy * k; BR[0] = mx + dx * k; BR[1] = my + dy * k;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const sx0 = lerp(tlx, BL[0], v), sy0 = lerp(tly, BL[1], v), sz0 = lerp(0, BL[2], v);
      const ex = lerp(trx, BR[0], v) - sx0, ey = lerp(try_, BR[1], v) - sy0, ez = lerp(0, BR[2], v) - sz0;
      for (let i = 0; i <= cols; i++) {
        const u = i / cols, idx = j * N1 + i;
        baseX[idx] = sx0 + ex * u; baseY[idx] = sy0 + ey * u; baseZ[idx] = sz0 + ez * u; zSweep[idx] = 0;
      }
    }
  } else {
    const dArc = H0 / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols, phi = lerp(phiL, phiR, u), psiWind = lerp(psiL, psiR, u);
      const sphi = Math.sin(phi), cphi = Math.cos(phi), archU = su[0][i];
      // Slight downwind lift: the right side catches a travelling gust a beat after the left, giving an organic billow curve.
      const skew = 0.08 * Math.sin(Math.PI * (u - 0.15));
      let cx = lerp(tlx, trx, u), cy = lerp(tly, try_, u), cz = 0;
      baseX[i] = cx; baseY[i] = cy; baseZ[i] = 0; zSweep[i] = 0;
      for (let j = 1; j <= rows; j++) {
        const vm = (j - 0.5) / rows, idx = j * N1 + i;
        const ripple = (0.24 * Math.sin(TAU * (1.15 * t - 1.1 * u - 0.45 * vm) + pe)
          + 0.11 * Math.sin(TAU * (2.05 * t - 2.1 * u - 0.75 * vm) + pe2)) * Math.pow(vm, 0.55);
        const belly = (0.18 * archU + skew) * Math.pow(vm, 0.85);
        const psiAway = clamp(blow * (0.52 + 0.86 * Math.pow(vm, 0.7) + belly + ripple) - psiWind * (1 - 0.5 * blow), -0.45, 1.46);
        cx += sphi * dArc;
        cy += cphi * Math.cos(psiAway) * dArc;
        cz -= cphi * Math.sin(psiAway) * dArc;
        baseX[idx] = cx; baseY[idx] = cy; baseZ[idx] = cz;
        zSweep[idx] = Math.min(0, cz) * blow;
      }
    }
  }

  for (let j = 0; j <= rows; j++) {
    const v = j / rows, pv = stiff(v);
    const sx0 = baseX[j * N1], sy0 = baseY[j * N1];
    const ex = baseX[j * N1 + cols] - sx0, ey = baseY[j * N1 + cols] - sy0;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols, idx = j * N1 + i, m = 1 / (1 + LULL_K * lull * rho[idx]);
      let z = baseZ[idx];
      if (nodes) {
        const billowScale = 1 - 0.45 * blow;
        z += pv * billowScale * (a[0] * su[0][i] * soft(sv[0][j], 0.7) + a[1] * su[1][i] * sv[0][j] + a[2] * su[0][i] * sv[1][j] + a[3] * su[2][i] * sv[0][j] + breath * su[0][i] * soft(sv[0][j], 0.6) + breath2 * su[1][i] * sv[0][j]) * m;
        const edge = Math.pow(v, 3) * 1.0 + 0.18 * Math.pow(1 - v, 3);
        const edgeAmp = E * (1 + 0.45 * blow);
        z += edgeAmp * edge * soft(su[0][i], 0.6) * (Math.sin(TAU * (fe * t - ke * u) + pe) + 0.4 * Math.sin(TAU * (2.1 * fe * t - 3.3 * u) + pe2)) * m;
      }
      dz[i] = z; Z[idx] = z;
    }
    // the cloth does not stretch along a row: where it bends out of the plane it takes less room
    cum[0] = 0;
    const ds = Math.hypot(ex, ey) / cols;
    for (let i = 1; i <= cols; i++) { const dd = dz[i] - dz[i - 1]; cum[i] = cum[i - 1] + Math.sqrt(Math.max(ds * ds - dd * dd, (0.3 * ds) ** 2)); }
    for (let i = 0; i <= cols; i++) { const q = cum[i] / cum[cols], idx = j * N1 + i; X[idx] = sx0 + ex * q; Y[idx] = sy0 + ey * q; }
  }
  // a koel on the top edge: the stiffened hem dips under her (a few px), and the cloth below follows it a little
  const visit = still ? null : (ph.koel !== undefined ? ph.koel : koelVisit(rig, t)), dipF = perchDip(visit, t, 1, 1, { fixed: 9 });
  if (dipF) for (let j = 0; j <= rows; j++) { const wv = 1 - smoothstep(0, 0.65, j / rows); if (wv <= 0) break; for (let i = 0; i <= cols; i++) Y[j * N1 + i] += dipF(i / cols) * wv; }
  const rawX = new Float32Array(X), rawY = new Float32Array(Y);
  // Perspective: (1) subtle swell scaling on the hanging plane; (2) true receding horizon perspective when the wind blows
  // the cloth backward toward the sea (zSweep < 0), tapering the far edge naturally inward toward the sea vanishing point.
  { const BL = [X[rows * N1], Y[rows * N1], Z[rows * N1]], BR = [X[rows * N1 + cols], Y[rows * N1 + cols], Z[rows * N1 + cols]];
    const cx = (tlx + trx) / 2, cy = (tly + try_ + BL[1] + BR[1]) / 4;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const k = j * N1 + i;
        const swellQ = 1 + (Z[k] - baseZ[k]) * PERSP;
        let px = cx + (X[k] - cx) * swellQ;
        let py = cy + (Y[k] - cy) * swellQ;
        if (zSweep[k] < -1e-4) {
          const sAway = SEA_FOCAL / (SEA_FOCAL - zSweep[k]);
          px = cx + (px - cx) * sAway;
          py = SEA_HORIZON_Y + (py - SEA_HORIZON_Y) * sAway;
        }
        X[k] = px; Y[k] = py;
      }
    } }
  const ropes = [rope(TL[0], TL[1], tlx, tly), rope(trx, try_, TR[0], TR[1])];
  const idx = bannerShown(ph);
  const koel = visit ? koelPose(visit, ((u) => { const k = clamp(u, 0, 1) * cols, i = Math.min(cols - 1, Math.floor(k)), f = k - i; return [lerp(X[i], X[i + 1], f), lerp(Y[i] + SP * Z[i], Y[i + 1] + SP * Z[i + 1], f)]; })(visit.phase === 'out' ? visit.xi2 : lerp(visit.xi, visit.xi2, visit.hop))) : null;
  const BL = [X[rows * N1], Y[rows * N1], Z[rows * N1]], BR = [X[rows * N1 + cols], Y[rows * N1 + cols], Z[rows * N1 + cols]];
  return { mode: 'banner', koel, t, phase: ph, lull, c, blow, ties: { l: lUp, r: rUp }, mesh: { cols, rows, X, Y, Z, rawX, rawY, w: W0, h: H0 }, ropes, eps, gust, speed, phraseIndex: idx, corners: [[tlx, tly], [trx, try_], BL, BR], hang, swing: { phiL, phiR, psiL, psiR } };
}
/** A rope under the cloth's weight: nearly straight, a hair of sag. */
function rope(ax, ay, bx, by) {
  const cat = catenary(ax, ay, bx, by, Math.hypot(bx - ax, by - ay) * 1.012), pts = [];
  for (let i = 0; i <= 12; i++) { const x = lerp(ax, bx, i / 12); pts.push([x, cat.y(x)]); }
  return { pts, sag: cat.sag };
}

/**
 * A cloth of fixed width W0 and (hung) height hh, its top corners on two ropes of length Lr from the ties TL and TR. The
 * ropes and the cloth are inextensible, so the cloth hangs where its weight is lowest: for each tilt of its top edge the corners
 * are the lower intersection of the two circles (radius Lr about each tie, the cloth's width apart), and the tilt picked is the
 * one that puts the cloth's centre lowest, nudged sideways by `push` (the wind's lateral force as a fraction of its weight).
 * When the ties are nearer than the cloth is wide the ropes just hang more steeply; when they are further than the ropes
 * reach the cloth is lifted until they are straight and then they stretch (a few px). Returns { A, B, theta, drop, taut }.
 */
export function hangCloth(TL, TR, W0, Lr, hh, push = 0) {
  const th0 = Math.atan2(TR[1] - TL[1], TR[0] - TL[0]);
  const at = th => {
    const ux = Math.cos(th), uy = Math.sin(th), c2x = TR[0] - W0 * ux, c2y = TR[1] - W0 * uy, dx = c2x - TL[0], dy = c2y - TL[1], D = Math.hypot(dx, dy);
    let nx = D > 1e-3 ? -dy / D : -uy, ny = D > 1e-3 ? dx / D : ux;
    if (ny < 0) { nx = -nx; ny = -ny; }
    const q = Math.sqrt(Math.max(0, Lr * Lr - (D / 2) * (D / 2))), mx = (TL[0] + c2x) / 2 + nx * q, my = (TL[1] + c2y) / 2 + ny * q;
    // the centre of the cloth: the middle of the top edge, and half the height down the cloth's own axis
    const gx = mx + (W0 / 2) * ux - uy * hh * 0.5, gy = my + (W0 / 2) * uy + ux * hh * 0.5;
    return { A: [mx, my], B: [mx + W0 * ux, my + W0 * uy], theta: th, drop: my - TL[1], taut: D >= 2 * Lr, J: gy + push * gx };
  };
  let best = null, bt = th0;
  for (let k = -16; k <= 16; k++) { const r = at(th0 + k * 0.03); if (!best || r.J > best.J) { best = r; bt = th0 + k * 0.03; } }
  let step = 0.03;
  for (let it = 0; it < 6; it++) { step /= 2; for (const s of [-step, step]) { const r = at(bt + s); if (r.J > best.J) { best = r; bt += s; break; } } }
  return best;
}

/** The cloth at (u, v) in 0..1, bilinear over the mesh: screen x, y and world z. */
export function bannerAt(mesh, u, v, out = [0, 0, 0]) {
  const { cols, rows, X, Y, Z } = mesh, N1 = cols + 1;
  const fi = clamp(u) * cols, fj = clamp(v) * rows, i = Math.min(cols - 1, Math.floor(fi)), j = Math.min(rows - 1, Math.floor(fj)), p = fi - i, q = fj - j;
  const k00 = j * N1 + i, k10 = k00 + 1, k01 = k00 + N1, k11 = k01 + 1;
  const bl = (A) => (A[k00] * (1 - p) + A[k10] * p) * (1 - q) + (A[k01] * (1 - p) + A[k11] * p) * q;
  const z = bl(Z);
  out[0] = bl(X); out[1] = bl(Y) + SP * z; out[2] = z;
  return out;
}

// ── What the cloth does to the printed words ──────────────────────────────

/**
 * For each glyph box (in the carrier's UV pixels), the 2x2 Jacobian of the map to the screen and what it
 * means for reading: the singular values (1 = as laid), the shear and the baseline tilt.
 * `at(a, b)` gives the screen point of the carrier at fractions (a, b) of its width and height.
 * @returns {{ smin: number, smax: number, cond: number, tilt: number, sx: number, sy: number }[]}
 */
export function glyphJacobians(glyphs, dims, at) {
  const p00 = [0, 0], p10 = [0, 0], p01 = [0, 0], out = [];
  for (const g of glyphs) {
    const cx = (g.x0 + g.x1) / 2, cy = (g.y0 + g.y1) / 2, hx = Math.max(2, (g.x1 - g.x0) / 2), hy = Math.max(2, (g.y1 - g.y0) / 2);
    at((cx - hx) / dims.w, (cy - hy) / dims.h, p00); at((cx + hx) / dims.w, (cy - hy) / dims.h, p10); at((cx - hx) / dims.w, (cy + hy) / dims.h, p01);
    const j11 = (p10[0] - p00[0]) / (2 * hx), j21 = (p10[1] - p00[1]) / (2 * hx), j12 = (p01[0] - p00[0]) / (2 * hy), j22 = (p01[1] - p00[1]) / (2 * hy);
    const A = j11 * j11 + j21 * j21 + j12 * j12 + j22 * j22, D = j11 * j22 - j12 * j21, rt = Math.sqrt(Math.max(0, A * A - 4 * D * D));
    const smax = Math.sqrt((A + rt) / 2), smin = Math.sqrt(Math.max(0, (A - rt) / 2));
    out.push({ smin, smax, cond: smax / Math.max(1e-9, smin), tilt: Math.atan2(j21, j11), sx: Math.hypot(j11, j21), sy: Math.hypot(j12, j22), det: D });
  }
  return out;
}

/** How much of the printing shows: fades cleanly as the wind sweeps the cloth oblique toward the sea, full once it hangs back down. */
export const printAlpha = c => smoothstep(0.62, 0.92, c);
/** The pad round a glyph's bitmap (layout px), shared by the drawing and the checks. */
export const GLYPH_PAD = 3;
/**
 * Where each glyph is drawn, exactly as draw.js places it: the affine through the cloth points at three corners of the glyph's
 * padded box. Returns { det, pt(a, b) } per glyph, pt giving the screen point at fractions (a, b) of the glyph's own box.
 */
export function glyphMap(glyphs, dims, mesh) {
  const p00 = [0, 0], p10 = [0, 0], p01 = [0, 0];
  return glyphs.map((g, i) => {
    const xa = (g.x0 - GLYPH_PAD) / dims.w, xb = (g.x1 + GLYPH_PAD) / dims.w, ya = g.y0 / dims.h, yb = g.y1 / dims.h;
    bannerAt(mesh, xa, ya, p00); bannerAt(mesh, xb, ya, p10); bannerAt(mesh, xa, yb, p01);
    const ox = p00[0], oy = p00[1], ex = p10[0] - ox, ey = p10[1] - oy, fx = p01[0] - ox, fy = p01[1] - oy, w = g.x1 - g.x0 + 2 * GLYPH_PAD, h = g.y1 - g.y0;
    return { i, det: ex * fy - ey * fx, pt: (a, b) => { const s = (GLYPH_PAD + a * (g.x1 - g.x0)) / w, t = b; return [ox + ex * s + fx * t, oy + ey * s + fy * t]; } };
  });
}

/** Glyph metrics for a banner frame: every glyph of the phrase on the cloth. */
export function bannerGlyphs(rig, fr) {
  const lay = rig.phrases[fr.phraseIndex].layout;
  return glyphJacobians(lay.glyphs, { w: fr.mesh.w, h: fr.mesh.h }, (a, b, o) => bannerAt(fr.mesh, a, b, o));
}
/** Glyph metrics for a pennant frame: every glyph on every pennant that carries a word. */
export function pennantGlyphs(rig, fr) {
  const out = [];
  for (const pn of fr.pennants) {
    if (!pn.token) continue;
    const res = glyphJacobians(pn.token.glyphs, { w: pn.w, h: pn.h }, (a, b, o) => pennantTextAt(pn, a, b, o));
    for (const r of res) out.push(r);
  }
  return out;
}


// ── How much the carrier is breathing ─────────────────────────────────────

/** The sun for shading, a unit vector toward it (x right, y down, z toward the viewer): the palm's sunVec with a tilt toward us. */
export const SUN_Z = 0.55;
export function sunDir(side = 1) { const x = side * 0.82, y = -0.32, l = Math.hypot(x, y, SUN_Z); return [x / l, y / l, SUN_Z / l]; }
/** The shading tone of a cell from its normal, in 0..24 (12 = flat to the viewer). A dead zone keeps nearly flat cloth one tone. */
export const TONES = 25, FLAT = 12;
export function toneOfNormal(nx, ny, nz, sun) {
  const l = Math.hypot(nx, ny, nz) || 1, q = Math.abs((nx * sun[0] + ny * sun[1] + nz * sun[2]) / l), d = q - sun[2];
  const e = Math.sign(d) * Math.max(0, Math.abs(d) - 0.04);
  return clamp(Math.round(FLAT + e * 30), 0, TONES - 1);
}

const _tip = [0, 0, 0], _tip0 = [0, 0, 0];
/**
 * How far the cloth is from lying calm, in screen px (the billow metric of tools/billow.mjs), RMS over the cloth.
 * Banner: against a flat sheet laid between the same four corners. Pennants: each tip against where it hangs in still air.
 */
export function billowOf(fr) {
  if (fr.mode === 'banner') {
    const { cols, rows, X, Y, Z } = fr.mesh, N1 = cols + 1, c = k => [X[k], Y[k] + SP * Z[k]];
    const p00 = c(0), p10 = c(cols), p01 = c(rows * N1), p11 = c(rows * N1 + cols);
    let s = 0;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows, k = j * N1 + i;
      const fx = (p00[0] * (1 - u) + p10[0] * u) * (1 - v) + (p01[0] * (1 - u) + p11[0] * u) * v, fy = (p00[1] * (1 - u) + p10[1] * u) * (1 - v) + (p01[1] * (1 - u) + p11[1] * u) * v;
      s += (X[k] - fx) ** 2 + (Y[k] + SP * Z[k] - fy) ** 2;
    }
    return Math.sqrt(s / (N1 * (rows + 1)));
  }
  let s = 0;
  for (const pn of fr.pennants) {
    pennantWorld(pn, 0.5, 1, _tip);
    const calm = { ...pn, psi: 0, A: 0, phi: -0.8 * Math.atan2(pn.tr[1] - pn.tl[1], pn.tr[0] - pn.tl[0]) };
    pennantWorld(calm, 0.5, 1, _tip0);
    s += (_tip[0] - _tip0[0]) ** 2 + (_tip[1] + SP * _tip[2] - _tip0[1] - SP * _tip0[2]) ** 2;
  }
  return Math.sqrt(s / fr.pennants.length);
}

/** The spread (standard deviation) of the shading tones across the banner: what the eye reads as folds and swell. */
export function shadeSpread(fr, sun = sunDir(1)) {
  const { cols, rows, X, Y, Z } = fr.mesh, N1 = cols + 1;
  let n = 0, m = 0, m2 = 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * N1 + i, b = a + 1, d = a + N1, e = d + 1;
    const d1x = X[e] - X[a], d1y = Y[e] - Y[a], d1z = Z[e] - Z[a], d2x = X[d] - X[b], d2y = Y[d] - Y[b], d2z = Z[d] - Z[b];
    const t = toneOfNormal(d1y * d2z - d1z * d2y, d1z * d2x - d1x * d2z, d1x * d2y - d1y * d2x, sun);
    n++; m += t; m2 += t * t;
  }
  m /= n; return Math.sqrt(Math.max(0, m2 / n - m * m));
}

// ── Shadows from the one sun ──────────────────────────────────────────────

/**
 * The sun is the palm sketch's (up and to the right, `sunVec`), so cloth throws its shadow to the left and down. Cast
 * honestly the sun is so low that a banner's shadow would land in the sea; so the throw is stylised the way the palm's own
 * foot shadow is: along the sand (kx px left for each px of height), a little back (kz), onto a ground line drawn a little
 * in front of the palm feet. On a trunk the shadow drops by the distance to the trunk over kt.
 */
export const SHADOW = { feet: 816, ground: 846, kx: 0.5, kz: 0.5, kt: 2.5 };
/** The shadow on the sand of a point at (x, y, z) in the carrier's world. */
export function groundPoint(x, y, z, out = [0, 0]) {
  const h = Math.max(0, SHADOW.feet - y);
  out[0] = x - h * SHADOW.kx; out[1] = SHADOW.ground + SP * (z - h * SHADOW.kz);
  return out;
}
/**
 * Everything a frame's carrier casts, in stage px: `ground` polygons (and a `cord` polyline) on the sand, and `trunk`, a
 * band on the first palm's sunward side where the cloth falls: { tie, s0, s1 } in px along the trunk from the tie.
 */
export function shadowOf(fr) {
  const ground = [], tie = fr.ties.l;
  let trunk = null, cord = null;
  const onTrunk = (xa, ya, xb, yb) => { // the cloth's leftmost edge, from (xa, ya) down to (xb, yb)
    const d = Math.max(0, (Math.min(xa, xb) - tie.ex) / SHADOW.kt), s0 = (ya + d - tie.y) / (tie.ty || -1), s1 = (yb + d - tie.y) / (tie.ty || -1);
    trunk = { tie, s0, s1, reach: Math.max(0, 1 - d / 90) };
  };
  if (fr.mode === 'banner') {
    const { cols, rows, X, Y, Z, rawX, rawY } = fr.mesh, N1 = cols + 1, poly = [];
    const wx = rawX ?? X, wy = rawY ?? Y;
    const add = k => poly.push(groundPoint(wx[k], wy[k], Z[k], [0, 0]).slice());
    for (let i = 0; i <= cols; i += 2) add(i);
    for (let j = 0; j <= rows; j += 2) add(j * N1 + cols);
    for (let i = cols; i >= 0; i -= 2) add(rows * N1 + i);
    for (let j = rows; j >= 0; j -= 2) add(j * N1);
    ground.push(poly);
    onTrunk(wx[0], wy[0], wx[rows * N1], wy[rows * N1]);
  } else {
    for (const pn of fr.pennants) {
      const A = pennantWorld(pn, 0, 0, [0, 0, 0]), B = pennantWorld(pn, 1, 0, [0, 0, 0]), C = pennantWorld(pn, 0.5, 1, [0, 0, 0]);
      ground.push([A, B, C].map(p => groundPoint(p[0], p[1], p[2], [0, 0]).slice()));
    }
    cord = fr.cord.map(p => groundPoint(p[0], p[1], 0, [0, 0]).slice());
    const p0 = fr.pennants[0], tip = pennantWorld(p0, 0.5, 1, [0, 0, 0]);
    onTrunk(p0.tl[0], p0.tl[1], tip[0], tip[1]);
  }
  return { ground, cord, trunk };
}

// ── Carriers: the frames, in the kit's contract ───────────────────────────

/**
 * The banner at one frame as a carrier of the engine's kit: at = the mesh (bannerAt), world = the mesh in 3D, outline = the
 * mesh edge, tautness = the lull's damping field (1 - the damping factor 1 / (1 + K lull rho)), print = printAlpha.
 */
export function bannerCarrier(rig, fr) {
  const mesh = fr.mesh, { cols, rows, X, Y, Z } = mesh, N1 = cols + 1, rho = rig.tables.rho, tmp = [0, 0, 0];
  const cell = (u, v) => {
    const fi = clamp(u) * cols, fj = clamp(v) * rows, i = Math.min(cols - 1, Math.floor(fi)), j = Math.min(rows - 1, Math.floor(fj));
    return { p: fi - i, q: fj - j, k00: j * N1 + i };
  };
  const bil = (A, c) => { const k00 = c.k00, k10 = k00 + 1, k01 = k00 + N1, k11 = k01 + 1; return (A[k00] * (1 - c.p) + A[k10] * c.p) * (1 - c.q) + (A[k01] * (1 - c.p) + A[k11] * c.p) * c.q; };
  let poly = null;
  return defineCarrier({
    name: 'banner', dims: { w: mesh.w, h: mesh.h }, t: fr.t, print: printAlpha(fr.c),
    at: (a, b, out) => { bannerAt(mesh, a, b, tmp); out[0] = tmp[0]; out[1] = tmp[1]; return out; },
    world: (a, b, out = [0, 0, 0]) => { const c = cell(a, b); out[0] = bil(X, c); out[1] = bil(Y, c); out[2] = bil(Z, c); return out; },
    tautness: (a, b) => 1 - 1 / (1 + LULL_K * fr.lull * bil(rho, cell(a, b))),
    outline: () => {
      if (poly) return poly;
      const p = (i, j) => [X[j * N1 + i], Y[j * N1 + i] + SP * Z[j * N1 + i]], o = [];
      for (let i = 0; i <= cols; i++) o.push(p(i, 0));
      for (let j = 1; j <= rows; j++) o.push(p(cols, j));
      for (let i = cols - 1; i >= 0; i--) o.push(p(i, rows));
      for (let j = rows - 1; j > 0; j--) o.push(p(0, j));
      return (poly = o);
    },
  });
}

/** The banner's glyph boxes at this frame (UV px). */
export const bannerGlyphBoxes = (rig, fr) => rig.phrases[fr.phraseIndex].layout.glyphs;

/** One pennant as a carrier: the word is levelled inside the cloth, so that turn is part of at(); outline = the triangle. */
export function pennantCarrier(pn, lull = pn.lull) {
  const w3 = [0, 0, 0];
  let poly = null;
  return defineCarrier({
    name: `pennant ${pn.slot}`, dims: { w: pn.w, h: pn.h }, t: pn.t, print: 1,
    at: (a, b, out) => pennantTextAt(pn, a, b, out),
    world: (a, b, out = [0, 0, 0]) => {
      if (pn.level) { const [cx, cy] = pn.lvc, x = a * pn.w - cx, y = b * pn.h - cy, c = Math.cos(pn.level), s = Math.sin(pn.level); a = (cx + x * c - y * s) / pn.w; b = (cy + x * s + y * c) / pn.h; }
      pennantWorld(pn, a, b, w3); out[0] = w3[0]; out[1] = w3[1]; out[2] = w3[2]; return out;
    },
    tautness: (a, b) => 1 - 1 / (1 + PEN_LULL_K * lull * rhoPen(b)),
    outline: () => {
      if (poly) return poly;
      const o = [], p = [0, 0], n = 8;
      for (let i = 0; i < n; i++) { pennantAt(pn, i / n, 0, p); o.push([p[0], p[1]]); }
      for (let i = 0; i < n; i++) { const b = i / n; pennantAt(pn, 1 - b / 2, b, p); o.push([p[0], p[1]]); }
      for (let i = 0; i <= n; i++) { const b = 1 - i / n; pennantAt(pn, b / 2, b, p); o.push([p[0], p[1]]); }
      return (poly = o);
    },
  });
}

/** [{ carrier, glyphs, pn }] for every pennant at this frame that carries a word. */
export const pennantCarriers = (rig, fr) => fr.pennants.filter(pn => pn.token).map(pn => ({ carrier: pennantCarrier(pn, fr.lull), glyphs: pn.token.glyphs, pn }));

/** One list for either mode: [{ carrier, glyphs }]. */
export const carriersOf = (rig, fr) => (fr.mode === 'banner' ? [{ carrier: bannerCarrier(rig, fr), glyphs: bannerGlyphBoxes(rig, fr) }] : pennantCarriers(rig, fr));
