// hand: which hand a line is in, and whether the line may keep it. Pure; runs in Node.
//
//   printed  upright, sourced: a public series
//   pencil   grey italic, signed: written by a machine, rub-out-able
//   ink      dark upright: author-written words
//
// A line is in one hand. The signature on a pencil line is part of the rule: it is
// always there, and it is never empty.

export const HANDS = ['printed', 'pencil', 'ink'];
export const DEFAULT_SIGNATURE = '(AI)';

/** The faint pencil grain of the warm register: the ink colour mixed into the paper at this alpha. hand.css uses the same number. */
export const GRAIN_ALPHA = 0.04;
/** The grain tile is this many pixels square. */
export const GRAIN_TILE = 24;

// What looks like nothing is decided by Unicode, not by a list: default-ignorable characters (fillers, joiners, invisible operators, variation selectors, tags), format and control characters, and all white space, plus the braille blank.
const NOTHING = /[\p{Default_Ignorable_Code_Point}\p{Cf}\p{Cc}]/u;
const SPACE = /[\p{White_Space}⠀]/u;
const hidden = ch => NOTHING.test(ch);
const blank = ch => SPACE.test(ch);
// The zero-width joiner and non-joiner, and the text and emoji selectors, are default-ignorable too, but they are part of how words are written.
const JOINER = /^[‌‍]$/u;
const SELECTOR = /^[︎️]$/u;
// visible glyph: a letter, mark, digit, or emoji outside invisible filler code points
const shows = ch => ch !== undefined && /[\p{L}\p{M}\p{N}\p{Extended_Pictographic}]/u.test(ch) && !hidden(ch);
const pictograph = ch => ch !== undefined && /\p{Extended_Pictographic}/u.test(ch);

/** The hand named by a `hand` attribute value, or null when it is not one of the three. */
export function handOf(value) {
  if (typeof value !== 'string') return null;
  const h = value.trim().toLowerCase();
  return HANDS.includes(h) ? h : null;
}

/** Signature appended to a pencil line: normalized single-line `signed` text, or "(AI)" when empty or unreadable. */
export function signatureFor(signed) {
  if (typeof signed !== 'string') return DEFAULT_SIGNATURE;
  // white space (a tab and a newline included) becomes one space first; then what shows nothing is dropped, except
  // the joiners and emoji selectors, which are decided in the second step because they only mean something beside a letter
  const first = [...signed].map(ch => (blank(ch) ? ' ' : ch)).filter(ch => ch === ' ' || JOINER.test(ch) || SELECTOR.test(ch) || !hidden(ch));
  const chars = first.filter((ch, i) => {
    // a joiner decides how the letters beside it are drawn (Devanagari conjuncts, Malayalam chillu, Persian words, emoji
    // sequences), so one that touches a letter, a mark, a digit or an emoji stays; one with nothing beside it shows nothing
    if (JOINER.test(ch)) return shows(first[i - 1]) || shows(first[i + 1]);
    // an emoji selector (the red heart, not the black one) stays after the emoji it selects
    if (SELECTOR.test(ch)) return pictograph(first[i - 1]);
    return true;
  });
  const words = chars.join('').split(' ').filter(Boolean);
  return words.length ? words.join(' ') : DEFAULT_SIGNATURE;
}

/**
 * Whether a line keeps to one hand.
 * @param {unknown} lineHand the `hand` of the line itself
 * @param {unknown[]} inside the `hand` attribute of every element inside the line that has one
 * @returns {{ hand: string|null, valid: boolean, reason: null|'no-hand'|'mixed-hands', mixed: string[] }}
 *   `mixed` lists the other hands found, once each, in the order first seen (unknown values are kept as written)
 */
export function lineStatus(lineHand, inside = []) {
  const hand = handOf(lineHand);
  if (!hand) return { hand: null, valid: false, reason: 'no-hand', mixed: [] };
  const mixed = [];
  for (const v of inside) {
    const h = handOf(v) ?? String(v ?? '').trim().toLowerCase();
    if (h !== hand && !mixed.includes(h)) mixed.push(h);
  }
  return mixed.length ? { hand, valid: false, reason: 'mixed-hands', mixed } : { hand, valid: true, reason: null, mixed: [] };
}

/** Where in its tile the grain starts, so neighbouring pencil lines do not repeat one another. Fixed by the seed. */
export function grainOffset(seed) {
  let h = 2166136261;
  for (const ch of String(seed ?? '')) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  h >>>= 0;
  return { x: h % GRAIN_TILE, y: (h >>> 8) % GRAIN_TILE };
}
