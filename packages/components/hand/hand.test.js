import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { HANDS, DEFAULT_SIGNATURE, GRAIN_ALPHA, handOf, signatureFor, lineStatus, grainOffset } from './hand.core.js';
import { palettes, roleHex, contrast, themes, over, toRgb } from '../../tokens/tokens.js';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, 'hand.css'), 'utf8');

// ── handOf ──
test('handOf returns the canonical hand for any case and padding, so the element can write it back for the stylesheet', () => {
  assert.equal(handOf(' PENCIL '), 'pencil');
  assert.equal(handOf('Printed'), 'printed');
});
test('handOf accepts the three hands, any case and padding, and nothing else', () => {
  for (const h of HANDS) assert.equal(handOf(h), h);
  assert.equal(handOf('  Pencil '), 'pencil');
  assert.equal(handOf('INK'), 'ink');
  for (const bad of ['pen', '', null, undefined, 3, 'printed ink']) assert.equal(handOf(bad), null);
});

// ── the signature ──
test('the signature is the default when signed is missing, empty or only whitespace', () => {
  assert.equal(DEFAULT_SIGNATURE, '(AI)');
  for (const v of [undefined, null, '', '   ', '\n\t', '​', ' ​ ﻿ ', 0, {}]) assert.equal(signatureFor(v), '(AI)', JSON.stringify(v));
});
test('a signature of characters that show nothing is empty, whatever they are: the default renders', () => {
  const nothing = [0xad, 0x200b, 0x200c, 0x200d, 0x200e, 0x200f, 0x2060, 0xfeff, // the first list
    0x3164, 0x2800, 0x2062, 0x2061, 0x2063, 0x2064, 0x034f, 0x115f, 0x1160, 0xffa0, 0x180e, 0x061c, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069, // Rasika's, and their neighbours
    0x07, 0x1f, 0x7f, 0x85, 0x1680, 0x2003, 0x202f, 0x205f, 0x3000, 0xfe00, 0xe0020];
  for (const c of nothing) {
    const ch = String.fromCodePoint(c), hex = 'U+' + c.toString(16).toUpperCase();
    assert.equal(signatureFor(ch), '(AI)', hex);
    assert.equal(signatureFor(ch + ch + ' ' + ch), '(AI)', hex + ' repeated');
  }
  assert.equal(signatureFor('ㅤCasa⠀ (AI)'), 'Casa (AI)', 'invisible characters around real words are dropped, the words stay');
  assert.equal(signatureFor('Casa\nhelper\t(AI)'), 'Casa helper (AI)', 'a newline or tab between words is a space, not nothing');
  assert.equal(signatureFor('A'), 'A');
  assert.equal(signatureFor('('), '(', 'visible punctuation is a signature');
});
test('a given signature is kept as written, trimmed and on one line', () => {
  assert.equal(signatureFor('Almanac (AI)'), 'Almanac (AI)');
  assert.equal(signatureFor('  Casa\n  helper (AI) '), 'Casa helper (AI)');
});

// ── one line, one hand ──
test('a line whose descendants share its hand is valid', () => {
  assert.deepEqual(lineStatus('pencil', ['pencil', 'pencil']), { hand: 'pencil', valid: true, reason: null, mixed: [] });
  assert.equal(lineStatus('ink', []).valid, true);
});
test('a descendant in another hand makes the line invalid: mixed-hands', () => {
  const s = lineStatus('printed', ['printed', 'ink', 'pencil']);
  assert.equal(s.valid, false);
  assert.equal(s.reason, 'mixed-hands');
  assert.deepEqual(s.mixed, ['ink', 'pencil']);
  assert.equal(s.hand, 'printed');
});
test('a descendant with a hand value nobody knows is also a mix, and so is a line without a hand', () => {
  assert.equal(lineStatus('ink', ['pen']).reason, 'mixed-hands');
  const none = lineStatus(null, []);
  assert.equal(none.valid, false);
  assert.equal(none.reason, 'no-hand');
  assert.equal(lineStatus('felt', []).reason, 'no-hand');
});

// ── the grain (warm's pencil texture) ──
test('the grain offset is fixed by the seed, differs between seeds, and stays inside one tile', () => {
  assert.deepEqual(grainOffset('a line'), grainOffset('a line'));
  assert.notDeepEqual(grainOffset('a line'), grainOffset('another'));
  for (let i = 0; i < 100; i++) { const { x, y } = grainOffset('s' + i); assert.ok(x >= 0 && x < 24 && y >= 0 && y < 24); }
});
test('the grain is faint, and hand.css uses exactly the alpha the core declares', () => {
  assert.ok(GRAIN_ALPHA > 0 && GRAIN_ALPHA <= 0.1);
  assert.ok(css.includes(`${GRAIN_ALPHA * 100}%`), `hand.css should mix the grain at ${GRAIN_ALPHA * 100}%`);
});

// ── contrast: every hand, both themes, AA for body text ──
// Which colour each hand sets its text in is read from hand.css, so the test checks what the stylesheet says.
/**
 * The colour hand.css gives a hand: a text token, or a colour-mix in srgb of two (the browser's mix in srgb is `over`).
 * Resolved against one theme's roles.
 */
const COLOUR = hand => css.match(new RegExp(String.raw`\[hand="${hand}"(?: i)?\][^{]*\{[^}]*?(?<![-\w])color:\s*([^;]+);`))?.[1];
function inkOf(hand, roles) {
  const decl = COLOUR(hand);
  assert.ok(decl, `hand.css sets no colour for ${hand}`);
  const one = decl.match(new RegExp(String.raw`^var\(--sg-([\w-]+)\)$`));
  if (one) return toRgb(roles[one[1]]);
  const mix = decl.match(new RegExp(String.raw`^color-mix\(in srgb,\s*var\(--sg-([\w-]+)\)\s+(\d+)%,\s*var\(--sg-([\w-]+)\)\)$`));
  assert.ok(mix, `hand.css colour for ${hand} is neither a token nor a srgb mix of two: ${decl}`);
  return over(roles[mix[1]], +mix[2] / 100, roles[mix[3]]);
}
const SURFACES = ['surface', 'surface-raised', 'surface-sunk'];

/** Every (palette, theme, surface, hand) below 4.5:1, with `plant` replacing a hand's ink to prove the check can fail. */
export function contrastFailures({ plant = {}, grain = true, min = 4.5 } = {}) {
  const bad = [];
  for (const palette of Object.keys(palettes)) for (const theme of themes) {
    const roles = roleHex(palette, theme);
    for (const hand of HANDS) for (const s of SURFACES) {
      const ink = plant[hand] ? toRgb(plant[hand]) : inkOf(hand, roles);
      let ground = toRgb(roles[s]);
      // pencil in warm sits on its grain: its own ink at GRAIN_ALPHA over the surface (currentColor)
      if (grain && hand === 'pencil') ground = over(ink, GRAIN_ALPHA, ground);
      const ratio = contrast(ink, ground);
      if (ratio < min) bad.push(`${palette}/${theme}/${hand} on ${s}: ${ratio.toFixed(2)}`);
    }
  }
  return bad;
}

// HAND_PLANT=#a9a9a9 plants a pale pencil grey for this run only (a test-local override; no token is touched).
test('printed, pencil and ink each meet AA (4.5:1) on cream and on dark, on every surface, in every palette', () => {
  assert.deepEqual(contrastFailures({ plant: process.env.HAND_PLANT ? { pencil: process.env.HAND_PLANT } : {} }), []);
});
test('the contrast check can fail: a pale pencil grey goes red on cream and on dark', () => {
  const bad = contrastFailures({ plant: { pencil: '#a9a9a9' } });
  assert.ok(bad.some(b => b.includes('susegad/light/pencil')), 'a pale grey on cream must fail');
  assert.ok(bad.some(b => b.includes('susegad/dark/pencil')) === false, 'and the same grey is fine on the dark paper, so the check tells themes apart');
  assert.ok(!bad.some(b => /printed|\/ink /.test(b)), 'planting pencil leaves the other hands alone');
});
test('the three hands are told apart by more than colour: pencil is italic, ink is heavier than printed', () => {
  const rule = h => css.match(new RegExp(String.raw`\[hand="${h}"(?: i)?\][^{]*\{([^}]*)\}`))?.[1] ?? '';
  assert.match(rule('pencil'), /font-style:\s*italic/);
  assert.match(rule('printed'), /font-style:\s*normal/);
  assert.match(rule('ink'), /font-style:\s*normal/);
  assert.match(rule('ink'), /font-weight:\s*(500|600)/);
  assert.match(rule('printed'), /font-weight:\s*400/);
  assert.notEqual(COLOUR('printed'), COLOUR('ink'));
  assert.notEqual(COLOUR('pencil'), COLOUR('printed'));
});
test('figures are tabular wherever a hand is set', () => {
  assert.match(css, /\[hand\][^{]*\{[^}]*font-variant-numeric:\s*tabular-nums/);
});

// ── GOAL-WRIGHT-PIECES 1b: a signature of any name or length is kept as written ──
test('a signature with a name in it, a short one, a long one and a non-Latin one are each kept whole', () => {
  const long = 'Wright and the helpers at the counter (AI) '.repeat(8).trim();
  assert.ok(long.length > 300);
  for (const s of ['Wright (AI)', 'W', long, 'राइट (एआई)', 'ரைட் (AI)', 'رايت (ذكاء)', '赖特（人工智能）']) assert.equal(signatureFor(s), s, s.slice(0, 20));
  assert.equal(signatureFor('  Wright   (AI)  '), 'Wright (AI)', 'only the spaces around and between words are tidied');
});

// ── the signature keeps the joiners that words are made of (GOAL-WRIGHT-PIECES, rung 2) ──
// U+200C (zero width non-joiner) and U+200D (zero width joiner) look like nothing alone, but inside a word they decide
// which letters join: Devanagari conjuncts, Malayalam chillu, Persian word-final shapes, emoji sequences. Dropping
// them changes the word. A joiner next to a letter, a mark or an emoji stays; a signature of nothing else still falls back.
const ZWJ = '\u200D', ZWNJ = '\u200C';
test('a joiner inside a word is kept: Devanagari, Persian, Malayalam and emoji signatures come out as written', () => {
  const words = {
    'Devanagari conjunct (kSha + ZWJ + tra)': `क्ष${ZWJ}त्र`,
    'Devanagari half form with ZWNJ': `क्${ZWNJ}ष`,
    'Persian mi-khaham': `می${ZWNJ}خواهم`,
    'Persian with the word-final ZWNJ before a space': `کتاب${ZWNJ} ها`,
    'Malayalam chillu (na + virama + ZWJ)': `അവന്${ZWJ}`,
    'Malayalam chillu in a longer name': `ജന്${ZWJ}മം`,
    'emoji family': `👨${ZWJ}👩${ZWJ}👧`,
    'emoji couple with a heart (variation selector)': `👩${ZWJ}❤\uFE0F${ZWJ}👨`,
    'a heart written as an emoji': '❤\uFE0F',
    'a name with an emoji': `Asha 👩${ZWJ}🍳`,
  };
  for (const [what, w] of Object.entries(words)) assert.equal(signatureFor(w), w, what);
});
test('a joiner with nothing visible beside it is still dropped, and a signature of only joiners falls back', () => {
  for (const v of [ZWJ, ZWNJ, ZWJ + ZWNJ, ZWJ.repeat(5), ` ${ZWJ} `, `${ZWJ} ${ZWNJ}`, `\u034F${ZWJ}`, `${ZWJ}\u3164`, `\uFE0F${ZWJ}`, '\uFE0F', `${ZWJ}\u200B${ZWNJ}`]) assert.equal(signatureFor(v), '(AI)', JSON.stringify(v));
  assert.equal(signatureFor(`${ZWJ} A ${ZWNJ} B`), 'A B', 'joiners set apart by spaces from the words are dropped');
  assert.equal(signatureFor(`Casa${ZWJ} ${ZWNJ}helper`), `Casa${ZWJ} ${ZWNJ}helper`, 'one beside a letter is a joiner of that word, kept');
});
test('a flood of joiners after a word adds at most the one that touches it', () => {
  assert.equal(signatureFor(`Casa${ZWJ.repeat(40)}`), `Casa${ZWJ}`);
  assert.equal(signatureFor(`${ZWNJ.repeat(40)}Casa`), `${ZWNJ}Casa`);
});
test('the invisible fillers and other format characters are dropped as before, joiners or not', () => {
  assert.equal(signatureFor('\u3164Casa\u2800 (AI)'), 'Casa (AI)');
  assert.equal(signatureFor(`Ca\u00ADsa\u2060 (AI)`), 'Casa (AI)');
  assert.equal(signatureFor(`Casa\u200B${ZWJ}`), `Casa${ZWJ}`, 'a zero-width space between is dropped; the joiner now touches the word');
});
