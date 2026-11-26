// erratum: a correction slip pinned over a page. Pure; runs in Node.
//
//   erratumModel({ said, true, why, changes, by, date, variant }) -> { ok, reason, missing, line, view }
//
// A correction says what was said, what is true, why, what it changes, and who wrote it and when. All six are
// needed. `view` is everything the element draws, as text, and the strings are returned untouched: the element
// sets them with textContent, so markup in a field shows as the characters it is.
// `createOnce(say)` is the announcement rule: one correction is said once, however often it is drawn again.

export const HEAD = 'Correction';
export const LABELS = { said: 'Previously stated', true: 'Corrected to', why: 'Reason', changes: 'Impact', by: 'Issued by' };
export const READ = 'Mark as read';
export const SHOW = 'Show the correction';
export const INCOMPLETE = 'Correction incomplete; displaying original text.';
/** The fields a correction needs. `date` is an ISO day. */
export const FIELDS = ['said', 'true', 'why', 'changes', 'by', 'date'];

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

/** 'public' (a printed correction on a document page: no Read button) or 'page' (the default). */
export const variantOf = v => (String(v ?? '').trim().toLowerCase() === 'public' ? 'public' : 'page');

const stop = s => (/[.!?]$/.test(s) ? s : s + ".");
const text = v => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());

/** @returns {{ ok: boolean, reason: null|'incomplete', missing: string[], line: string, view: object }} */
export function erratumModel(input) {
  const f = Object.fromEntries(FIELDS.map(k => [k, text(input?.[k])]));
  const iso = dateOf(f.date);
  const variant = variantOf(input?.variant);
  const missing = FIELDS.filter(k => (k === 'date' ? !iso : !f[k]));
  const dateText = onDate(iso);
  const view = {
    variant,
    head: HEAD,
    rows: ['said', 'true', 'why', 'changes'].map(key => ({ key, label: LABELS[key], text: f[key] })),
    by: { label: LABELS.by, name: f.by, date: iso, dateText },
    compact: `${HEAD}, ${dateText}: ${f.true}`,
    read: variant === 'public' ? null : READ,
    show: SHOW,
    // public corrections are page content, not an event: they are not announced
    announcement: variant === 'public' ? '' : `${HEAD}: ${stop(f.true)} Previously stated: ${f.said}`,
  };
  if (missing.length) return { ok: false, reason: 'incomplete', missing, line: INCOMPLETE, view };
  return { ok: true, reason: null, missing: [], line: '', view };
}

/** One announcement per distinct correction. `say(text)` is called the first time a model's announcement is offered. */
export function createOnce(say) {
  const told = new Set();
  return {
    offer(model) {
      const text = model?.ok ? model.view.announcement : '';
      if (!text) return false;
      const key = `${model.view.by.date}|${text}`;
      if (told.has(key)) return false;
      told.add(key);
      say(text);
      return true;
    },
  };
}
