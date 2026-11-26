// series-row: one dated line of a series, for a list. Pure; runs in Node.
//
// label, value with its unit, the change (arrow, sign and words), "since [date]", the source and the date it was
// retrieved, and either a "follows" link ("follows: DESNZ diesel") or the fallback ("No public source yet").
// A rise and a fall are written the same way: the arrow and the sign carry the direction, nothing else does.

import { figure, change } from '../../core/intl.gb.js';
import { MONTHS } from '../../core/intl.core.js';
import { handOf } from '../hand/hand.core.js';

export const UNITS = ['gbp', 'pence', 'ppl', 'pct', 'pt', 'index'];
const READ_AS_WORDS = new Set(['ppl', 'pt']); // symbols a screen reader gets wrong

export const NO_PUBLIC_LINE = 'No public source yet';

/** "2026-11-08" gives { iso, text: '8 Nov 2026' }; anything that is not a real calendar day gives null. */
export function dateOf(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof iso === 'string' ? iso.trim() : '');
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]], t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return { iso: m[0], text: `${d} ${MONTHS[mo - 1]} ${y}` };
}

/** A link target a page may follow: http(s), mailto, or a path or fragment on the same site. Anything else (javascript:, data:) is dropped. */
export function safeHref(h) {
  if (typeof h !== 'string') return '';
  const s = h.trim();
  if (!s || /[\u0000-\u001f\u007f\s]/.test(s)) return '';
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(s);
  if (scheme) return /^(https?|mailto)$/i.test(scheme[1]) ? s : '';
  return s;
}

const words = s => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');
const given = v => v != null && String(v).trim() !== '';
const places = dp => (given(dp) && Number.isInteger(+dp) && +dp >= 0 && +dp <= 6 ? +dp : undefined);

/**
 * One row, as data.
 * @param {{ label: string, value: number|string, unit: string, dp?: number|string,
 *   change?: number|string, changeUnit?: string, since?: string,
 *   source?: string, sourceHref?: string, retrieved?: string,
 *   follows?: string, followsHref?: string, noPublicLine?: boolean, valueHand?: string }} d
 * @returns {{ ok: false, reason: string } | { ok: true, label, value, change, since, source, follows, hand, issues: string[] }}
 *   `issues` are things the row prints around but the reader should know are missing: 'change-needs-since' (the change
 *   is withheld: a change with no date means nothing), 'unsourced', 'no-retrieved', 'bad-since', 'bad-retrieved',
 *   'follows-and-none' (a "follows" and a "no public line" were both given; the "follows" is shown).
 */
export function rowModel(d = {}) {
  const label = words(d.label);
  if (!UNITS.includes(d.unit)) return { ok: false, reason: 'bad-unit' };
  if (!label) return { ok: false, reason: 'no-label' };
  const dp = places(d.dp);
  const fig = given(d.value) ? figure(d.value, d.unit, { dp }) : { text: '' };
  if (!fig.text) return { ok: false, reason: 'bad-value' };
  const issues = [];

  const since = given(d.since) ? dateOf(d.since) : null;
  if (given(d.since) && !since) issues.push('bad-since');
  if (since && !given(d.change)) issues.push('since-needs-change'); // a date with nothing to date: not shown
  let delta = null;
  if (given(d.change)) {
    const c = change(d.change, UNITS.includes(d.changeUnit) ? d.changeUnit : d.unit, { dp });
    if (!c.text) return { ok: false, reason: 'bad-change' };
    if (!since) issues.push('change-needs-since'); // an undated change misleads: withheld
    else delta = { arrow: c.arrow, sign: c.sign, text: c.text, words: c.words, flat: !c.arrow };
  }

  const name = words(d.source);
  const got = given(d.retrieved) ? dateOf(d.retrieved) : null;
  if (given(d.retrieved) && !got) issues.push('bad-retrieved');
  if (!name) issues.push('unsourced');
  else if (!got && !issues.includes('bad-retrieved')) issues.push('no-retrieved');
  const source = name || got ? { name, href: name ? safeHref(d.sourceHref) : '', retrieved: got } : null;

  const fname = words(d.follows);
  let follows = null;
  if (fname) { follows = { name: fname, href: safeHref(d.followsHref) }; if (d.noPublicLine) issues.push('follows-and-none'); }
  else if (d.noPublicLine) follows = { none: true };

  return {
    ok: true, label,
    value: { text: fig.text, spoken: fig.spoken, asWords: READ_AS_WORDS.has(d.unit) },
    change: delta, since: delta ? since : null, source, follows, hand: handOf(d.valueHand), issues,
  };
}

// ── markup: a small tree, so the server and the element write the same thing ──
const node = (tag, attrs, ...kids) => ({ tag, attrs: attrs ?? {}, kids: kids.flat().filter(k => k != null && k !== false) });
const time = t => node('time', { datetime: t.iso }, t.text);
const link = (text, href) => (href ? node('a', { href }, text) : text);

/** The children of a <sg-series-row>, as tree nodes. */
export function rowParts(m) {
  const value = node('span', { 'data-part': 'value', ...(m.hand ? { hand: m.hand } : {}) },
    ...(m.value.asWords
      ? [node('span', { 'aria-hidden': 'true' }, m.value.text), node('span', { 'data-vh': '' }, m.value.spoken)]
      : [m.value.text]));
  let trend = null;
  if (m.change) {
    const c = m.change;
    const change = (c.flat
      ? node('span', { 'data-part': 'change' }, c.words)
      : node('span', { 'data-part': 'change' },
        node('span', { 'aria-hidden': 'true' }, node('span', { 'data-part': 'arrow' }, c.arrow), ' ', c.text),
        node('span', { 'data-vh': '' }, c.words)));
    trend = node('span', { 'data-part': 'trend' }, change, ' ', node('span', { 'data-part': 'since' }, 'since ', time(m.since)));
  }
  const s = m.source;
  const source = s && node('span', { 'data-part': 'source' },
    s.name && ['Source: ', link(s.name, s.href)],
    s.name && s.retrieved ? ', ' : null,
    s.retrieved && [s.name ? 'retrieved ' : 'Retrieved ', time(s.retrieved)]);
  const f = m.follows;
  const follows = f && (f.none
    ? node('span', { 'data-part': 'follows', 'data-none': '' }, NO_PUBLIC_LINE)
    : node('span', { 'data-part': 'follows' }, 'follows: ', link(f.name, f.href)));
  return [node('span', { 'data-part': 'label' }, m.label), value, trend, source, follows].filter(Boolean);
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Tree nodes (or text) as an HTML string, escaped. */
export function toHtml(n) {
  if (Array.isArray(n)) return n.map(toHtml).join('');
  if (typeof n === 'string') return esc(n);
  const a = Object.entries(n.attrs).map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${esc(v)}"`)).join('');
  return `<${n.tag}${a}>${n.kids.map(toHtml).join('')}</${n.tag}>`;
}

/** The attributes of a <sg-series-row>, in the order a server writes them, from the same data. */
export const ATTRS = [['label', 'label'], ['value', 'value'], ['unit', 'unit'], ['dp', 'dp'], ['change', 'change'], ['change-unit', 'changeUnit'], ['since', 'since'],
  ['source', 'source'], ['source-href', 'sourceHref'], ['retrieved', 'retrieved'], ['follows', 'follows'], ['follows-href', 'followsHref'], ['value-hand', 'valueHand']];

/** A whole <sg-series-row> for a server to write: the attributes, and the text a browser without JavaScript will read. */
export function rowHtml(d) {
  const m = rowModel(d);
  const attr = (k, v) => (given(v) ? ` ${k}="${esc(v)}"` : '');
  const host = '<sg-series-row' + ATTRS.map(([k, p]) => attr(k, d[p])).join('') + (d.noPublicLine ? ' no-public-line' : '') + attr('id', d.id) + '>';
  return host + (m.ok ? toHtml(rowParts(m)) : '') + '</sg-series-row>';
}

/** The words a refused row shows. */
export const REFUSAL = 'Row unavailable.';
