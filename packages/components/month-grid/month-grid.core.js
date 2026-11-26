// month-grid: counts by month across years. Pure; runs in Node and on a server.
//
// Rows are years, columns are months, and each cell is a number the consumer gave. A null is a blank. That is all the grid
// ever shows: no shade for a high month, no line through the year, no total, no average, no difference, and no caption of
// its own. This file holds what can be decided without a browser: what is refused, how each number is written (core's intl,
// so 12500 reads "12,500" and 1234567 reads "12,34,567"), and the finished markup a server shares with the element.
//
// The markup is a real table. A month header holds the full name as visually hidden text, and beside it the short forms
// marked aria-hidden: three letters for a wide grid and one letter for a phone (month-grid.css chooses). Never `abbr`, never
// `aria-label` on a `th`: the facts note on these pieces (docs/research/, November 2026, section 3) found that abbr is not exposed
// by iOS Safari with VoiceOver and that aria-label on a header is poorly supported, while hidden full text is read.

import { groupIndian } from '../../core/intl.core.js';

/** Limits. Anything longer is refused, never cut short. */
export const MAX = { years: 60, label: 160, word: 40 };

/** The month names, in English. A consumer in another language passes its own twelve in `names`. */
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const clean = s => String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g, '').replace(/\s+/g, ' ').trim();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const isWord = s => typeof s === 'string' && clean(s) !== '' && clean(s).length <= MAX.word;

/** A count as written in the cell: grouped the Indian way (1,250 and 12,34,567). */
export const cellText = n => groupIndian(n) ?? '';

/**
 * A grid, checked. A year with fewer than twelve months is filled out with blanks. The consumer may name the months
 * (`names`, twelve words), the year column (`yearLabel`, said to a screen reader) and the blank (`blank`, said to a screen reader).
 * @param {{ years: Array<{ year: number, months: Array<number|null> }>, label?: string, names?: string[], yearLabel?: string, blank?: string }} d
 * @returns {{ ok: true, label: string, names: string[], yearLabel: string, blank: string, rows: Array<{ year: number, cells: Array<number|null> }> }
 *         | { ok: false, reason: 'no-years'|'too-many-years'|'bad-year'|'bad-months'|'bad-cell'|'too-long'|'bad-names'|'bad-word' }}
 */
export function gridModel(d) {
  const years = d && typeof d === 'object' ? d.years : null;
  if (!Array.isArray(years) || !years.length) return { ok: false, reason: 'no-years' };
  if (years.length > MAX.years) return { ok: false, reason: 'too-many-years' };
  const label = d.label === undefined || d.label === null ? '' : clean(d.label);
  if (label.length > MAX.label) return { ok: false, reason: 'too-long' };
  let names = [...MONTHS];
  if (d.names !== undefined) {
    if (!Array.isArray(d.names) || d.names.length !== 12 || !d.names.every(isWord)) return { ok: false, reason: 'bad-names' };
    names = d.names.map(clean);
  }
  const yearLabel = d.yearLabel === undefined ? 'Year' : d.yearLabel, blank = d.blank === undefined ? 'No figure' : d.blank;
  if (!isWord(yearLabel) || !isWord(blank)) return { ok: false, reason: 'bad-word' };
  const seen = new Set(), rows = [];
  for (const y of years) {
    if (!y || typeof y !== 'object' || !Number.isInteger(y.year) || y.year < 1 || y.year > 9999 || seen.has(y.year)) return { ok: false, reason: 'bad-year' };
    seen.add(y.year);
    if (!Array.isArray(y.months) || y.months.length > 12) return { ok: false, reason: 'bad-months' };
    const cells = [];
    for (const c of y.months) {
      if (c === null || c === undefined) { cells.push(null); continue; }
      if (typeof c !== 'number' || !Number.isFinite(c) || cellText(c) === '') return { ok: false, reason: 'bad-cell' };
      cells.push(c);
    }
    while (cells.length < 12) cells.push(null);
    rows.push({ year: y.year, cells });
  }
  return { ok: true, label, names, yearLabel: clean(yearLabel), blank: clean(blank), rows };
}

/** The <table> of a <sg-month-grid>, as one escaped HTML string. A refused grid gives ''. */
export function gridMarkup(m) {
  if (!m?.ok) return '';
  const head = m.names.map(n => `<th scope="col"><span class="sg-vh">${esc(n)}</span><span aria-hidden="true" class="sg-mg-3">${esc(n.slice(0, 3))}</span><span aria-hidden="true" class="sg-mg-1">${esc([...n][0])}</span></th>`).join('');
  const cell = c => (c === null ? `<td class="sg-mg-blank"><span class="sg-vh">${esc(m.blank)}</span></td>` : `<td>${cellText(c)}</td>`);
  const body = m.rows.map(r => `<tr><th scope="row">${r.year}</th>${r.cells.map(cell).join('')}</tr>`).join('');
  return `<table>${m.label ? `<caption class="sg-vh">${esc(m.label)}</caption>` : ''}<thead><tr><th scope="col"><span class="sg-vh">${esc(m.yearLabel)}</span></th>${head}</tr></thead><tbody>${body}</tbody></table>`;
}
