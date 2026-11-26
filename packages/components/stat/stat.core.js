// stat: a figure with its unit, its label and the date it is as at. Pure; runs in Node.
//
// Also the pair: two stats side by side. The pair is the shape's ruling S1 made structural: two numbers
// shown together with no gap printed, no colour, no adjective, so the page never nudges a price decision.
// pairModel() therefore takes two stats and returns those two stats. It does no arithmetic, and
// lintPairText() refuses any text that sets one against the other.

import { figure } from '../../core/intl.gb.js';
import { MONTHS } from '../../core/intl.core.js';

export const UNITS = ['gbp', 'pence', 'ppl', 'pct', 'pt', 'index'];
// Units whose symbol a screen reader gets wrong ("p slash l"): the visible text is hidden from it and the words are read instead.
const READ_AS_WORDS = new Set(['ppl', 'pt']);

/** "2026-11-08" gives { iso, text: '8 Nov 2026' }; anything that is not a real calendar day gives null. */
export function dateOf(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof iso === 'string' ? iso.trim() : '');
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]], t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return { iso: m[0], text: `${d} ${MONTHS[mo - 1]} ${y}` };
}

const words = s => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');
const given = v => v != null && String(v).trim() !== '';

/**
 * One stat, as data.
 * @param {{ value: number|string, unit: string, dp?: number|string, label: string, asAt?: string }} d
 * @returns {{ ok: true, label: string, value: { text: string, spoken: string, asWords: boolean }, asAt: {iso:string,text:string}|null, undated: boolean }
 *         | { ok: false, reason: 'bad-unit'|'bad-value'|'no-label'|'bad-date' }}
 */
export function statModel({ value, unit, dp, label, asAt } = {}) {
  if (!UNITS.includes(unit)) return { ok: false, reason: 'bad-unit' };
  const places = given(dp) && Number.isInteger(+dp) && +dp >= 0 && +dp <= 6 ? +dp : undefined;
  const fig = given(value) ? figure(value, unit, { dp: places }) : { text: '' };
  if (!fig.text) return { ok: false, reason: 'bad-value' };
  const name = words(label);
  if (!name) return { ok: false, reason: 'no-label' };
  let date = null;
  if (given(asAt)) { date = dateOf(asAt); if (!date) return { ok: false, reason: 'bad-date' }; }
  return { ok: true, label: name, value: { text: fig.text, spoken: fig.spoken, asWords: READ_AS_WORDS.has(unit) }, asAt: date, undated: !date };
}

// ── markup: a small tree, so the server and the element write the same thing ──
const node = (tag, attrs, ...kids) => ({ tag, attrs: attrs ?? {}, kids: kids.filter(k => k != null && k !== false) });

/** The children of a <sg-stat>, as tree nodes. */
export function statParts(m) {
  const value = m.value.asWords
    ? node('span', { 'data-part': 'value' }, node('span', { 'aria-hidden': 'true' }, m.value.text), node('span', { 'data-vh': '' }, m.value.spoken))
    : node('span', { 'data-part': 'value' }, m.value.text);
  return [
    node('span', { 'data-part': 'label' }, m.label),
    value,
    m.asAt && node('span', { 'data-part': 'as-at' }, 'as at ', node('time', { datetime: m.asAt.iso }, m.asAt.text)),
  ].filter(Boolean);
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Tree nodes (or text) as an HTML string, escaped. */
export function toHtml(n) {
  if (Array.isArray(n)) return n.map(toHtml).join('');
  if (typeof n === 'string') return esc(n);
  const a = Object.entries(n.attrs).map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${esc(v)}"`)).join('');
  return `<${n.tag}${a}>${n.kids.map(toHtml).join('')}</${n.tag}>`;
}

/** A whole <sg-stat> for a server to write: the attributes, and the text a browser without JavaScript will read. */
export function statHtml(d) {
  const m = statModel(d);
  const attr = (k, v) => (given(v) ? ` ${k}="${esc(v)}"` : '');
  const host = `<sg-stat${attr('label', d.label)}${attr('value', d.value)}${attr('unit', d.unit)}${attr('dp', d.dp)}${attr('as-at', d.asAt)}${attr('id', d.id)}>`;
  return host + (m.ok ? toHtml(statParts(m)) : '') + '</sg-stat>';
}

// ── the pair ──

/** Glyphs that point, step or say "plus or minus". Nothing between two stats may carry one. */
const ARROWS = /[▲▼△▽▴▾↑↓↗↘↕⬆⬇⇧⇩→←↔⇒±]/u;
/** Words that set one figure against the other. Whole words, any case. */
const COMPARATIVE = [
  'delta', 'difference', 'differs', 'gap', 'change', 'changed', 'more', 'less', 'higher', 'lower', 'greater', 'fewer', 'than',
  'up', 'down', 'rise', 'rose', 'fall', 'fell', 'versus', 'vs', 'compared', 'against', 'saving', 'saved', 'shortfall', 'surplus',
  'ahead', 'behind', 'covers', 'short', 'percentage', 'ratio',
];
const COMPARING = new RegExp(`(?<![\\p{L}\\p{N}])(${COMPARATIVE.join('|')})(?![\\p{L}\\p{N}])`, 'iu');
/** A number with a leading plus is a change, not a figure. */
const SIGNED_UP = /(^|[\s(])\+\s?[£\d]/u;

/** What in these strings sets the two figures against each other: [{ text, found }]. Empty means the text is clean. */
export function lintPairText(strings) {
  const out = [];
  for (const s of strings) {
    if (typeof s !== 'string') continue;
    const arrow = ARROWS.exec(s), word = COMPARING.exec(s), plus = SIGNED_UP.exec(s);
    const found = arrow?.[0] ?? word?.[1] ?? (plus ? '+' : null);
    if (found) out.push({ text: s, found });
  }
  return out;
}

/** The strings a reader gets from one stat. */
export const statTexts = m => (m.ok ? [m.label, m.value.text, m.value.spoken, m.asAt?.text ?? ''] : []);

/**
 * Two stats, side by side: the two models and nothing else. No difference, no total, no ratio, no
 * percentage, no ordering. { ok, reason, stats: [a, b], offences } where `offences` come from lintPairText.
 */
export function pairModel(a, b) {
  const stats = [statModel(a), statModel(b)];
  const bad = stats.find(s => !s.ok);
  if (bad) return { ok: false, reason: 'stat-' + bad.reason, stats, offences: [] };
  const offences = lintPairText(stats.flatMap(statTexts));
  return offences.length ? { ok: false, reason: 'compares', stats, offences } : { ok: true, reason: null, stats, offences };
}

/** The words a refused pair shows in place of its figures. */
export const REFUSALS = {
  'not-two-stats': 'Pair requires two stat items only.',
  compares: 'Pair rejected: text compares the two figures.',
  'stat-invalid': 'Pair unavailable: one figure is invalid.',
};

/** The words a refused stat shows. */
export const STAT_REFUSAL = 'Figure unavailable.';

/**
 * The structural half of the pair rule, from what the element sees: the child nodes of the pair
 * (kind 'stat', 'space', 'comment' or anything else) and the text of each stat.
 * @returns {null|'not-two-stats'|'compares'}
 */
export function pairProblem(kinds, statStrings) {
  const real = kinds.filter(k => k !== 'space' && k !== 'comment');
  if (real.length !== 2 || real.some(k => k !== 'stat')) return 'not-two-stats';
  return lintPairText(statStrings).length ? 'compares' : null;
}
