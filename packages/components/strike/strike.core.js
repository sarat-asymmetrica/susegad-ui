// strike: a struck-through line and its correction. Pure; runs in Node.
//
//   strikeModel({ old, new, date }) -> { ok, reason, line, view }
//
// The old text stays; the new text carries its own date. A missing date is not a quiet render: the model says
// `no-date` and gives the visible line the element draws. Text is data: the model hands strings back untouched,
// and the element sets them with textContent, so a string with markup in it shows as the characters it is.

/** The words a screen reader hears before the old text and before the new. Real text in the page, not a label. */
export const STRUCK = 'Previous: ';
export const REPLACED = 'Corrected: ';
/** The line shown in place of a correction that has no date. */
export const NO_DATE = 'Missing correction date; shown as plain text.';
export const INCOMPLETE = 'Correction requires both original and updated text.';
export const CORRECTED = 'Corrected';

const ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/;
/** "2026-11-08" for an ISO date or time that names a real day; '' otherwise. */
export function dateOf(value) {
  if (typeof value !== 'string') return '';
  const m = value.trim().match(ISO);
  if (!m) return '';
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return '';
  return `${m[1]}-${m[2]}-${m[3]}`;
}
/** "8 Nov 2026" (en-GB), read in UTC so the machine's zone never moves the day. '' for no date. */
export function onDate(value) {
  const t = new Date(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(t.getTime())) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).formatToParts(t).map(x => [x.type, x.value]));
  return `${p.day} ${p.month} ${p.year}`;
}

const text = v => (typeof v === 'string' ? v : v == null ? '' : String(v));

/** @returns {{ ok: boolean, reason: null|'incomplete'|'no-date', line: string, view: object }} */
export function strikeModel(input) {
  const old = text(input?.old).trim(), next = text(input?.new).trim();
  const iso = dateOf(input?.date);
  const view = { old, new: next, struck: STRUCK, replaced: REPLACED, date: iso, dateText: onDate(iso), corrected: CORRECTED, spoken: `${STRUCK}${old}, ${REPLACED}${next}` };
  if (!old || !next) return { ok: false, reason: 'incomplete', line: INCOMPLETE, view };
  if (!iso) return { ok: false, reason: 'no-date', line: NO_DATE, view };
  return { ok: true, reason: null, line: '', view };
}
