// ledger-statement: a statement set as an entry in a ruled book. Pure; runs in Node and on a server.
//
// One sentence to a ruled line, and one figure in the display face with a drawn double rule under it, the way a column is
// totalled. This file holds what can be decided without a browser: how the words and the figure are put together (the figure's
// number through core's intl, so a rupee amount is "₹1,84,250"), what is refused, the finished markup a server shares with the
// element, and the geometry of the two rules in em.

import { formatMoney, groupIndian } from '../../core/intl.core.js';

/** Limits. A longer line or figure is refused, never cut short. */
export const MAX = { lines: 8, line: 240, figure: 32 };

/**
 * The numbers the stylesheet draws with (ledger-statement.css declares the same ones; the test compares them).
 * `figure` and `pitch` are in em of the statement's own text; `thickness`, `gap` and `tail` are in em of the figure.
 * `descent` is Castoro's, as the browser lays it out: how far its content area reaches under the baseline, in em of the figure.
 * `strut` is Mukta's half of (ascent - descent), in em of the statement's text: where the sentences' baseline sits in a ruled line. The tail is set so the lower
 * rule lands on the ruled line itself: the total sits on the rule it totals, and the hairline is hidden under it.
 */
export const RULE = { figure: 1.9, pitch: 2.7, thickness: 0.05, gap: 0.085, tail: 0.32, descent: 0.2333, strut: 0.299 };

const clean = s => String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g, '').replace(/\s+/g, ' ').trim();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The figure as text. A number (or `{ value, currency? }`) is written through core's intl: with a currency symbol or code,
 * money (the rupee groups as lakh and crore, anything else in thousands); without one, a count grouped the Indian way.
 * A string is the consumer's finished text and passes through untouched, because "£384" and "1,84,250" are theirs to write.
 * Anything else gives ''.
 * @param {number|string|{ value: number, currency?: string }} f
 */
export function figureText(f) {
  if (typeof f === 'string') return clean(f);
  const spec = typeof f === 'number' ? { value: f } : f && typeof f === 'object' && !Array.isArray(f) ? f : null;
  if (!spec || typeof spec.value !== 'number' || !Number.isFinite(spec.value)) return '';
  const cur = typeof spec.currency === 'string' ? clean(spec.currency) : '';
  const text = cur ? formatMoney(spec.value, cur) : groupIndian(spec.value);
  return text ?? '';
}

/** Words round a figure: one space between them, none before punctuation that belongs to the sentence. */
export function joinParts(before, figure, after) {
  const b = clean(before ?? ''), a = clean(after ?? '');
  return [b, figure, a].filter(Boolean).reduce((out, p, i) => (i && /^[,.;:!?)]/.test(p) ? out + p : out ? `${out} ${p}` : p), '');
}

/**
 * A statement, checked.
 * @param {{ lines: Array<string | { before?: string, figure: any, after?: string }> }} d
 * @returns {{ ok: true, figure: string, lines: Array<{ text: string, figure: string|null, before?: string, after?: string }> }
 *         | { ok: false, reason: 'no-lines'|'too-many-lines'|'bad-line'|'too-long'|'no-figure'|'two-figures'|'bad-figure' }}
 */
export function statementModel(d) {
  const list = d && typeof d === 'object' ? d.lines : null;
  if (!Array.isArray(list) || !list.length) return { ok: false, reason: 'no-lines' };
  if (list.length > MAX.lines) return { ok: false, reason: 'too-many-lines' };
  const lines = [];
  let figure = null;
  for (const l of list) {
    if (typeof l === 'string') {
      const text = clean(l);
      if (!text) return { ok: false, reason: 'bad-line' };
      if (text.length > MAX.line) return { ok: false, reason: 'too-long' };
      lines.push({ text, figure: null });
      continue;
    }
    if (!l || typeof l !== 'object' || Array.isArray(l)) return { ok: false, reason: 'bad-line' };
    if (l.figure === undefined || l.figure === null) {
      const text = clean(l.before ?? '');
      if (!text) return { ok: false, reason: 'bad-line' };
      if (text.length > MAX.line) return { ok: false, reason: 'too-long' };
      lines.push({ text, figure: null });
      continue;
    }
    if (figure !== null) return { ok: false, reason: 'two-figures' };
    const fig = figureText(l.figure);
    if (!fig) return { ok: false, reason: 'bad-figure' };
    const before = clean(l.before ?? ''), after = clean(l.after ?? '');
    if (fig.length > MAX.figure || before.length > MAX.line || after.length > MAX.line) return { ok: false, reason: 'too-long' };
    figure = fig;
    lines.push({ text: joinParts(before, fig, after), figure: fig, before, after });
  }
  if (figure === null) return { ok: false, reason: 'no-figure' };
  return { ok: true, figure, lines };
}

/** The children of a <sg-ledger-statement>, as one escaped HTML string: a paragraph for each sentence, the figure in its slot. A refused statement gives ''. */
export function statementMarkup(m) {
  if (!m?.ok) return '';
  const spaced = parts => parts.filter(p => p.raw).reduce((out, p, i) => (i && !/^[,.;:!?)]/.test(p.raw) ? `${out} ${p.html}` : out + p.html), '');
  const text = s => ({ raw: s, html: esc(s) });
  return m.lines.map(l => `<p>${l.figure === null ? esc(l.text)
    : spaced([text(l.before), { raw: l.figure, html: `<span slot="figure">${esc(l.figure)}</span>` }, text(l.after)])}</p>`).join('');
}

/**
 * The double rule at a figure size, in pixels, as the stylesheet rounds it (each length is the em amount rounded up to a whole pixel,
 * so a rule is never fainter than one pixel and 200% text gives rules about twice as thick with the pair in the same proportion).
 * `below` is the distance from the baseline to the top of the first rule, `span` the whole mark, `lineBelow` how far the ruled line is under the baseline.
 * @param {number} figurePx the figure's font size in px
 */
export function ruleGeometry(figurePx) {
  const up = em => Math.max(1, Math.ceil(em * figurePx - 1e-9));
  const thickness = up(RULE.thickness), gap = Math.max(up(RULE.gap), thickness);
  const span = thickness * 2 + gap;
  const bottom = (RULE.descent + RULE.tail) * figurePx; // the foot of the drawn box under the baseline
  const S = figurePx / RULE.figure;
  return { em: { thickness: RULE.thickness, gap: RULE.gap }, px: { thickness, gap, span, below: bottom - span, lineBelow: (RULE.pitch / 2 - RULE.strut) * S } };
}
