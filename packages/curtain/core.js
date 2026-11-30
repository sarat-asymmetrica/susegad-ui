// The tiatr curtain captions: the pure core. No DOM, runs in Node.
//
// A playlist of captions becomes a timeline. Each caption has one cycle:
//
//   hold   the curtain is down and the caption is on it, for its dwell
//   rise   the curtain goes up, taking the words with it
//   open   the painted set is on show; the NEXT caption is put on the cloth now, unseen
//   drop   the curtain comes down, carrying the new caption, and lands
//
// The cut is done by the theatre, not by a fade: the words are only ever
// changed while the curtain is up. Nothing flashes; the fastest thing here is
// a 1.8 s curtain.
//
// Everything is a function of the clock t (seconds), so a frame can be
// reproduced from a number, and the whole thing tests in Node.

import { clamp, ease } from '../engine/index.js';
import { W, H, OPEN } from './sheet.js';

// ── Framing ─────────────────────────────────────────────────────────────────
// Kantar is drawn on a 1200 x 800 (3:2) sheet; an event screen is 16:9. We do
// not stretch it and we do not letterbox it: we show a 16:9 WINDOW of the
// sheet, scaled so the window is exactly the screen. The window is 1100 wide
// (x 50..1150) and so 618.75 high (y 70..688.75). That keeps the whole
// proscenium (x 90..1110, y 80..682), the pelmet and the boards the singer
// stands on, and drops what a 3:2 sheet has to spare for a 16:9 screen: 50 units
// of dark house at each side, the empty dark above the arch, and the orchestra
// pit with the audience's heads below the stage. The curtain, 900 wide, ends up
// 82% of the screen's width.
export const FRAME = { x: 50, y: 70, w: 1100, h: 1100 * 9 / 16 };

// Where captions may sit on the cloth, in the sheet's units: inside the
// curtain's opening, clear of the pelmet (which hangs to about y 198) and of
// the hem's fringe.
export const CLOTH = {
  top: OPEN.y0,                   // the curtain hangs from here
  fullDrop: OPEN.y1 + 30 - OPEN.y0, // how far the hem travels, up to down (curtainEdge's overhang is 30)
  room: { x: 200, y: 240, w: 800, h: 330 }, // the caption's room when the curtain is down
  fade: 34,                        // words fade out over this much height under the pelmet
};

/** Where the hem is, in sheet units, for a curtain at `drop` (0 up, 1 down). */
export const hemY = drop => CLOTH.top + CLOTH.fullDrop * drop;

/**
 * How the caption layer sits on a curtain at `drop`: it rides the cloth, so it
 * is shifted up by however far the curtain has risen, and clipped at the hem.
 * @returns {{ shift: number, clipBottom: number }} units (shift <= 0)
 */
export function clothAt(drop) {
  return { shift: (drop - 1) * CLOTH.fullDrop, clipBottom: hemY(drop) - 10 };
}

// ── Reading time ────────────────────────────────────────────────────────────
// Signage practice: about a second a word, and at least five to ten seconds
// for a message (signage practice). We take 1 s a word plus 3 s, and
// never under 6.
export const RULES = { min: 6, base: 3, perWord: 1 };

/** Words in a text; any run of spaces separates them (Devanagari and Latin alike). */
export const countWords = text => (String(text ?? '').trim().match(/\S+/g) || []).length;

/** The caption's dwell in seconds. A caption may set its own `dwell`, never below the minimum. */
export function dwellFor(caption, rules = RULES) {
  if (Number.isFinite(caption.dwell)) return Math.max(rules.min, caption.dwell);
  const words = countWords(caption.kicker) + countWords(caption.text);
  return Math.max(rules.min, rules.base + rules.perWord * words);
}

// ── The timeline ────────────────────────────────────────────────────────────
export const TIMING = { rise: 2.2, open: 3.0, drop: 1.8 };

/**
 * @param {Array<{ text: string, kicker?: string, set?: number, dwell?: number }>} captions
 * @returns {{ cycles: Array<{ i: number, start: number, dwell: number, rise: number, open: number, drop: number, length: number }>, period: number, n: number }}
 */
export function makeTimeline(captions, timing = TIMING, rules = RULES) {
  let start = 0;
  const cycles = captions.map((c, i) => {
    const dwell = dwellFor(c, rules);
    const length = dwell + timing.rise + timing.open + timing.drop;
    const cycle = { i, start, dwell, rise: timing.rise, open: timing.open, drop: timing.drop, length };
    start += length;
    return cycle;
  });
  return { cycles, period: start, n: captions.length };
}

// ── What each register does with the cloth and the lamps ───────────────────
// Inside the 16:9 crop the pit and the house are cropped away, so the registers must differ on the stage itself.
//   quiet    the stage is still: lamps steady, no sway, a slower curtain with only a hint of gather
//   warm     the footlights breathe (slow, a few percent), the fairy lights glow and swell, a soft settle
//   playful  the lights chase gently along the footlights and the garland, the curtain settles with a livelier
//            ripple and the title card swings a little on its nail
// Every light value stays inside a band of about 10 percent and moves slower than once a second, so nothing flashes
// (WCAG 2.3.1) and the room stays calm enough for a government event.
export const MOTION = {
  quiet: { timing: { rise: 2.8, open: 3.0, drop: 2.4 }, dip: 0, gather: 4, waveMove: 0, settleAmp: 1.2, settleTau: 0.5, swing: 0, billow: 0, gatherDepth: 0 },
  warm: { timing: { rise: 2.4, open: 3.0, drop: 2.0 }, dip: 0.006, gather: 10, waveMove: 1.4, settleAmp: 4, settleTau: 1.1, swing: 0, billow: 0.7, gatherDepth: 0.75 },
  playful: { timing: { rise: 2.0, open: 3.0, drop: 1.7 }, dip: 0.014, gather: 13, waveMove: 2.6, settleAmp: 8, settleTau: 1.7, swing: 0.9, billow: 1, gatherDepth: 1 },
};
export const motionOf = register => MOTION[register] ?? MOTION.warm;

/** Brightness of footlight k (0..10) at clock t: a multiplier around 1. */
export function footLevel(register, k, t) {
  if (register === 'quiet') return 0.82;
  if (register === 'playful') return 1.0 + 0.1 * Math.sin(t * 1.3 - k * 0.62);
  return 0.95 + 0.04 * Math.sin(t * 1.7 + k * 2.1) + 0.03 * Math.sin(t * 2.9 + k * 4.3);
}

/** Brightness of fairy light k at clock t: 0..1. */
export function fairyLevel(register, k, t) {
  if (register === 'quiet') return 0.5;
  if (register === 'playful') return 0.68 + 0.27 * Math.pow(Math.max(0, Math.sin(t * 1.1 - k * 0.35)), 2);
  return 0.74 + 0.13 * Math.sin(t * 0.9 + k * 0.97) + 0.05 * Math.sin(t * 1.7 + k * 2.3);
}

/** Does this register animate its lamps? (Quiet is drawn once; so is every register under reduced motion.) */
export const lampsMove = register => register !== 'quiet';

const smooth01 = x => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

/** Trapped-air cushion billow in the lower third during rapid drop near landing. */
export function airBillow(m, drop, v) {
  return m?.billow && v > 0 ? m.billow * clamp(v * 1.3) * smooth01((drop - 0.25) / 0.5) : 0;
}

/** Dynamic gather deepening proportional to upward hoist speed (-v) during rise. */
export function gatherDepth(m, v) {
  return m?.gatherDepth && v < 0 ? m.gatherDepth * clamp(-v * 1.4) : 0;
}

/** Damped settling ripple wave across the lower hem (u in 0..1) after landing (age > 0). */
export function settleWave(u, age, amp, tau) {
  if (!(age > 0 && amp > 0 && tau > 0)) return 0;
  return amp * Math.exp(-age / tau) * smooth01(age / 0.05) * (0.45 + 0.55 * Math.sin(clamp(u) * Math.PI)) * Math.sin(u * Math.PI * 5 - age * 7.5);
}

/** Hem vertical offset in sheet units (up is negative) from gather, air-billow, motion and settling wave. */
export function hemOffset(m, x, { v, age, t, drop = 1, mid = 600, half = 450 }) {
  const u = Math.min(1, Math.abs(x - mid) / half);
  const shape = 1 - Math.pow(u, 1.6);
  const billow = airBillow(m, drop, v);
  const gather = (-m.gather * Math.abs(v) * (v < 0 ? 1 + 0.35 * gatherDepth(m, v) : 0.4) - 4.5 * billow) * shape;
  const move = m.waveMove * Math.min(1, Math.abs(v)) * Math.sin(x * 0.03 - t * 7);
  return gather + move + settleWave(clamp((x - (mid - half)) / (2 * half)), age, m.settleAmp, m.settleTau);
}

/** The title card's swing on its nail after the cloth lands, in degrees (playful only). */
export const swingDeg = (m, age) => (age >= 0 && m.swing ? m.swing * Math.exp(-age / 1.5) * smooth01(age / 0.18) * Math.sin(age * 5.2) : 0);

/** Under reduced motion there is no curtain motion: the cloth stays down and each caption just has its dwell. */
export function makeReducedTimeline(captions, rules = RULES) {
  let start = 0;
  const cycles = captions.map((c, i) => {
    const dwell = dwellFor(c, rules);
    const cycle = { i, start, dwell, rise: 0, open: 0, drop: 0, length: dwell };
    start += dwell;
    return cycle;
  });
  return { cycles, period: start, n: captions.length };
}

/**
 * The state of the show at clock t.
 *   curtain  0 up .. 1 down (the kantar scene's `progress`)
 *   shown    which caption is on the cloth (changes only while the curtain is up)
 *   set      which painted backdrop (changes only when the curtain is down)
 *   phase    'hold' | 'rise' | 'open' | 'drop'
 *   u        seconds into the phase
 *   landed   true from the moment the caption is down and still (the moment to announce it)
 */
export function stateAt(tl, t, { dip = 0 } = {}) {
  const n = tl.n;
  if (!n || !tl.period) return { index: 0, shown: 0, set: 0, curtain: 1, phase: 'hold', u: 0, t: 0, landed: true };
  const tt = ((t % tl.period) + tl.period) % tl.period;
  let c = tl.cycles[n - 1];
  for (const k of tl.cycles) if (tt < k.start + k.length) { c = k; break; }
  let u = tt - c.start;
  const next = (c.i + 1) % n;
  if (u < c.dwell) return { index: c.i, shown: c.i, setOf: c.i, curtain: 1, phase: 'hold', u, t: tt, landed: true, age: u };
  u -= c.dwell;
  if (u < c.rise) {
    // the lift-off: the cloth takes up its own slack first, so it sinks a hair (dip, as a share of the drop) before it goes
    const p = u / c.rise;
    return { index: c.i, shown: c.i, setOf: c.i, curtain: 1 - ease.inOutCubic(p) + dip * Math.sin(Math.PI * clamp(p / 0.22)) * (1 - p), phase: 'rise', u, t: tt, landed: false, age: -1 };
  }
  u -= c.rise;
  if (u < c.open) return { index: c.i, shown: next, setOf: c.i, curtain: 0, phase: 'open', u, t: tt, landed: false, age: -1 };
  u -= c.open;
  return { index: c.i, shown: next, setOf: c.i, curtain: ease.inOutCubic(clamp(u / c.drop)), phase: 'drop', u, t: tt, landed: false, age: -1 };
}

/**
 * The backdrop number for a state. `sets` is the playlist's list of backdrops that may be used (0 church square,
 * 1 beach at dusk, 2 balcao at night). A caption's own `set` is honoured when it is in that list; otherwise the
 * captions walk through the list in turn. The set only changes while the curtain is down.
 */
export const DEFAULT_SETS = [1, 2];
export function setFor(captions, st, sets = [0, 1, 2]) {
  const list = (Array.isArray(sets) ? sets : []).filter(n => Number.isInteger(n) && n >= 0 && n <= 2);
  const use = list.length ? list : DEFAULT_SETS;
  const own = captions[st.setOf]?.set;
  return use.includes(own) ? own : use[((st.setOf % use.length) + use.length) % use.length];
}

/**
 * Where "next" jumps to: while a caption is being read, to the start of its
 * rise (so the curtain does the cut); at any other moment, to the next caption's
 * hold. Returns a clock time.
 */
export function nextCue(tl, t) {
  if (!tl.n) return 0;
  const st = stateAt(tl, t);
  const c = tl.cycles[st.index];
  const base = t - st.t; // whole periods already passed
  if (st.phase === 'hold') return base + c.start + c.dwell;
  const after = tl.cycles[(c.i + 1) % tl.n];
  return base + (c.i + 1 < tl.n ? after.start : tl.period + after.start);
}

// ── Sizing for the distance of the viewer ───────────────────────────────────
// The rule (signage practice): the cap height of a
// letter is about viewing distance / 120 (1 inch per 10 feet); never under
// distance / 300. Font size is cap height / 0.7 (the cap height of Castoro is
// about 0.7 em). The size on screen is then a share of the screen's height, so
// it does not depend on the pixel count:
//
//   cap_px  = (distance / 120) / screen_height_m * screen_height_px
//   font_px = cap_px / 0.7
//
// 55 in 4K screen (0.685 m high) from 4 m, as 1080 CSS px:  75 CSS px.
// 15 in laptop (0.19 m high) from 0.6 m, at 1080 px high:  40 CSS px.
export const SIZING = {
  laptop: { label: 'Laptop', distance: 0.6, screenHeight: 0.19, note: 'laptop, arm\'s length' },
  venue: { label: 'Venue screen, 4 m', distance: 4, screenHeight: 0.685, note: '55 in screen, read from 4 m' },
};
export const CAP_RATIO = 0.7;
export const SIZE_FLOOR = 0.55; // a long caption may shrink to this share of the target, then goes flat

/** Font size in CSS px for a viewer at `distance` of a screen `screenHeight` m high that is `viewportHeightPx` CSS px high. */
export function fontPx({ distance, screenHeight }, viewportHeightPx, ratio = 120) {
  return (distance / ratio / screenHeight * viewportHeightPx) / CAP_RATIO;
}

/** Sizes to try, largest first, from the target down to the floor (setBlocks takes the largest that fits). */
export function sizesFor(mode, viewportHeightPx, step = 0.04) {
  const spec = SIZING[mode] ?? SIZING.venue;
  const target = fontPx(spec, viewportHeightPx);
  const floorPx = Math.max(12, target * SIZE_FLOOR);
  const out = [];
  for (let s = target; s >= floorPx - 1e-6; s *= 1 - step) out.push(+s.toFixed(2));
  return out;
}

// ── Scripts ─────────────────────────────────────────────────────────────────
const DEVA = /[ऀ-ॿ]/;
/** Devanagari is set 1.12 times the Latin size (to be tested at the real distance) with leading 1.4 so matras clear the line above, and never letter-spaced. */
export function scriptOf(text) { return DEVA.test(text) ? 'deva' : 'latn'; }
export const RATIO = { deva: 1.12, latn: 1 };
export const LEADING = { deva: 1.4, latn: 1.22 };

/** The blocks setBlocks takes for a caption: an optional kicker above the main line. */
export function specsFor(caption) {
  const sc = scriptOf(caption.text);
  const specs = [];
  if (caption.kicker) specs.push({ tag: 'p', text: caption.kicker, ratio: 0.5, role: 'kicker' });
  specs.push({ tag: 'h2', text: caption.text, ratio: RATIO[sc], role: 'main' });
  return { specs, script: sc, leading: LEADING[sc] };
}

export { W, H };
