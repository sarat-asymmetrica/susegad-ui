// notice: a dated slip, as laid on a tray. Pure; runs in Node.
//
//   noticeModel(input, { zone })   -> { ok, reason, problems, key, view }       one slip, checked and dated
//   arrange(inputs, { zone })      -> { rows, flat, invalid }                    a tray: ordered, each withdrawn slip beneath its correction
//   createArrivals()               -> { seed(summaries), offer(summaries) }      the announce-once rule
//   announcement(summaries)        -> string                                     the one sentence a batch of arrivals is told in
//   trayMarkup(arranged, opts)     -> string                                     the finished HTML (escaped; the element and a server share it)
//
// A notice is { id?, issued, inForceFrom?, title, body, source: { name, date, url? }, why: [string],
// status: 'live' | 'withdrawn', correctionOf?, correctedBy?, correctionNote?, withdrawnAt? }. Dates are ISO days or
// times and are read in `zone` (default UTC; a plain day is the same day in every zone), then written in en-GB through
// core's intl. Every string comes back untouched: the markup escapes it, the element never sets a string as HTML.
//
// A withdrawn slip is never dropped and never shrunk. arrange() puts it directly beneath the correction that withdraws
// it (a chain of corrections goes down in order), and every other slip newest first.

import { parseWhen, formatDate, istDay } from '../../core/intl.core.js';

// ── the words (Kathakar reads these later; the request's Words section is the brief) ──
export const STRINGS = {
  whyHeading: 'Why you are seeing this',
  issued: 'Issued',
  inForce: 'In force from',
  source: 'Source',
  correction: 'Correction',
  wrong: 'What was wrong',
  withdrawn: 'Withdrawn',
  replaced: 'Replaced by the correction above.',
  tray: 'Notices',
  incomplete: 'Notice incomplete; required fields missing.',
  tooLong: 'Notice exceeds maximum length.',
};
/** The longest each field may be. Past it the notice is refused, never cut short. */
export const MAX = { id: 80, title: 140, body: 500, name: 80, why: 160, whyItems: 8, note: 400 };

export const STATUSES = ['live', 'withdrawn'];
export const ZONE = 'UTC';

const str = v => (typeof v === 'string' ? v.trim() : '');
/** A link worth following: http or https only. '' otherwise. */
export const safeHref = u => (/^https?:\/\/[^\s/]+/i.test(str(u)) ? str(u) : '');
const stop = s => (/[.!?]$/.test(s) ? s : s + '.');

/** { iso: '2026-11-09', text: '9 Nov 2026', at } for an ISO day or time that is a real date; null otherwise (a number is never a date). */
export function dayOf(value, zone = ZONE) {
  if (typeof value !== 'string') return null;
  let at;
  try { at = parseWhen(value, zone); if (!Number.isFinite(at)) return null; return { iso: istDay(at, zone), text: formatDate(at, zone, { year: true, weekday: false }), at }; }
  catch { return null; } // an unknown zone
}

/** The key a notice is told by: its id, else its day and title. A status change never changes it. */
export const keyOf = (id, issuedIso, title) => (id ? `id:${id}` : `k:${issuedIso}|${title}`);

/**
 * One notice, checked. `problems` lists { field, why } with why one of 'missing', 'bad' or 'long'.
 * @returns {{ ok: boolean, reason: null|'incomplete'|'too-long', problems: object[], key: string, view: object|null }}
 */
export function noticeModel(input, { zone = ZONE } = {}) {
  const n = input && typeof input === 'object' ? input : {};
  const problems = [];
  const need = (field, ok, long) => { if (!ok) problems.push({ field, why: long ? 'long' : 'missing' }); };
  const text = (field, value, max) => { const s = str(value); if (!s) problems.push({ field, why: 'missing' }); else if (s.length > max) problems.push({ field, why: 'long' }); return s; };

  const title = text('title', n.title, MAX.title), body = text('body', n.body, MAX.body);
  const issued = dayOf(n.issued, zone);
  if (!issued) problems.push({ field: 'issued', why: n.issued == null ? 'missing' : 'bad' });
  let inForce = null;
  if (n.inForceFrom != null && n.inForceFrom !== '') { inForce = dayOf(n.inForceFrom, zone); if (!inForce) problems.push({ field: 'inForceFrom', why: 'bad' }); }
  const sourceIn = n.source && typeof n.source === 'object' ? n.source : {};
  const name = text('source.name', sourceIn.name, MAX.name), sourceDate = dayOf(sourceIn.date, zone);
  if (!sourceDate) problems.push({ field: 'source.date', why: sourceIn.date == null ? 'missing' : 'bad' });
  const why = (Array.isArray(n.why) ? n.why : []).map(str).filter(Boolean);
  need('why', why.length > 0);
  if (why.length > MAX.whyItems || why.some(w => w.length > MAX.why)) problems.push({ field: 'why', why: 'long' });
  const status = str(n.status);
  if (!STATUSES.includes(status)) problems.push({ field: 'status', why: n.status == null ? 'missing' : 'bad' });
  const id = str(n.id), correctionOf = str(n.correctionOf), correctedBy = str(n.correctedBy);
  for (const [f, v] of [['id', id], ['correctionOf', correctionOf], ['correctedBy', correctedBy]]) if (v.length > MAX.id) problems.push({ field: f, why: 'long' });
  const note = str(n.correctionNote);
  if (note.length > MAX.note) problems.push({ field: 'correctionNote', why: 'long' });
  let withdrawnOn = null;
  if (n.withdrawnAt != null && n.withdrawnAt !== '') { withdrawnOn = dayOf(n.withdrawnAt, zone); if (!withdrawnOn) problems.push({ field: 'withdrawnAt', why: 'bad' }); }

  const key = keyOf(id, issued?.iso ?? '', title);
  if (problems.length) return { ok: false, reason: problems.every(p => p.why === 'long') ? 'too-long' : 'incomplete', problems, key, view: null };
  const isCorrection = !!correctionOf;
  const href = safeHref(sourceIn.url);
  return {
    ok: true, reason: null, problems, key,
    view: {
      key, id, status, correctionOf, correctedBy, isCorrection,
      title, body, issued, inForce: status === 'live' ? inForce : null,
      source: { name, href, date: sourceDate },
      why, note: isCorrection ? note : '',
      // filled by arrange(): what a withdrawn slip was withdrawn on, who replaced it, what a correction replaces
      withdrawnOn, replacedBy: null, corrects: [],
    },
  };
}

/**
 * A tray: every notice checked, then ordered. Newest issued first (ties keep the order given). A withdrawn slip is taken out of
 * that order and set directly beneath the correction that withdraws it, whichever side named the link (`correctionOf` on the
 * correction, `correctedBy` on the slip). A chain (a correction later withdrawn by another) goes down in order. A withdrawn slip
 * whose correction is not in the list keeps its own place by date. Nothing is dropped: an incomplete notice is listed in `invalid`.
 * @returns {{ rows: object[][], flat: object[], invalid: object[] }} rows are groups: a slip alone, or a correction with what it replaced
 */
export function arrange(inputs, { zone = ZONE } = {}) {
  const list = Array.isArray(inputs) ? inputs : inputs == null ? [] : [inputs];
  const models = [], invalid = [];
  list.forEach((item, index) => { const m = noticeModel(item, { zone }); if (m.ok) models.push({ ...m, index }); else invalid.push({ index, reason: m.reason, problems: m.problems }); });
  const byId = new Map(models.filter(m => m.view.id).map(m => [m.view.id, m]));
  // links: a correction -> the withdrawn slips it replaces, from either side's word for it
  const targets = new Map(models.map(m => [m, new Set()]));
  for (const m of models) {
    const t = byId.get(m.view.correctionOf);
    if (t && t !== m && t.view.status === 'withdrawn') targets.get(m).add(t);
    const c = byId.get(m.view.correctedBy);
    if (c && c !== m && m.view.status === 'withdrawn') targets.get(c).add(m);
  }
  const replaced = new Map();
  for (const [c, set] of targets) for (const t of set) if (!replaced.has(t)) replaced.set(t, c);
  const enrich = m => {
    const c = replaced.get(m), t = [...(targets.get(m) ?? [])];
    const withdrawnOn = m.view.withdrawnOn ?? (c ? c.view.issued : null);
    return { ...m, view: { ...m.view, withdrawnOn, replacedBy: c ? c.key : null, corrects: t.map(x => ({ key: x.key, issued: x.view.issued })) } };
  };
  const newest = (a, b) => (b.view.issued.at - a.view.issued.at) || (a.index - b.index);
  const roots = models.filter(m => !replaced.has(m)).sort(newest);
  const placed = new Set(), rows = [];
  const place = (m, row) => {
    if (placed.has(m)) return;
    placed.add(m); row.push(enrich(m));
    for (const t of [...targets.get(m)].sort(newest)) place(t, row);
  };
  for (const r of roots) { const row = []; place(r, row); rows.push(row); }
  for (const m of models.sort(newest)) if (!placed.has(m)) { const row = []; place(m, row); rows.push(row); } // a cycle in the data: still shown
  return { rows, flat: rows.flat(), invalid };
}

// ── announce once ──
/** What an announcement needs of a slip, from a model. The element reads the same fields back from server markup. */
export const summary = m => ({
  key: m.key, status: m.view.status, title: m.view.title, correction: m.view.isCorrection,
  inForce: m.view.inForce?.text ?? '', withdraws: m.view.corrects[0]?.issued.text ?? '', withdrawnOn: m.view.status === 'withdrawn' ? (m.view.withdrawnOn?.text ?? '') : '',
  replacedBy: m.view.replacedBy,
});

const one = s => {
  if (s.status === 'withdrawn') return `Notice withdrawn${s.withdrawnOn ? ` on ${s.withdrawnOn}` : ''}: ${stop(s.title)}`;
  if (s.correction) return `${STRINGS.correction}: ${stop(s.title)} ${s.withdraws ? `It withdraws the notice of ${s.withdraws}.` : 'It withdraws an earlier notice.'}`;
  return `New notice: ${stop(s.title)}${s.inForce ? ` In force from ${s.inForce}.` : ''}`;
};
/** The one sentence (or short run of sentences) that tells a batch of new slips. A withdrawn slip is not told when its correction is in the same batch. */
export function announcement(items) {
  const keys = new Set(items.map(i => i.key));
  const told = items.filter(i => !(i.status === 'withdrawn' && i.replacedBy && keys.has(i.replacedBy)));
  if (!told.length) return '';
  return told.length === 1 ? one(told[0]) : `${told.length} new notices. ${told.map(one).join(' ')}`;
}

/**
 * The announce-once rule. `seed(items)` records slips as seen and says nothing (a tray's first slips are the page, not news).
 * `offer(items)` returns the sentence for the slips never seen before, or '' for none: so a re-render, an attribute change,
 * a withdrawal flag flipping on a slip already shown, or the same slips swapped in again say nothing. A correction that lands
 * is a new slip, so it is told once, naming what it withdraws. `told` is shared by every tray on the page when passed in.
 */
export function createArrivals(told = new Set()) {
  return {
    told,
    seed(items) { for (const i of items) told.add(i.key); },
    offer(items) {
      const fresh = items.filter(i => !told.has(i.key));
      for (const i of fresh) told.add(i.key);
      return announcement(fresh);
    },
  };
}

// ── markup ──
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const time = d => `<time datetime="${esc(d.iso)}">${esc(d.text)}</time>`;
const levelOf = v => { const n = Math.trunc(Number(v)); return n >= 2 && n <= 6 ? n : 3; };

/** One slip as HTML. `id` makes the ids unique on a page. */
export function slipMarkup(m, { id = 'sgn', level = 3 } = {}) {
  const v = m.view, h = `h${levelOf(level)}`, withdrawn = v.status === 'withdrawn';
  const struck = s => (withdrawn ? `<del>${esc(s)}</del>` : esc(s));
  const attrs = [
    `class="sg-notice-slip"`, `data-notice-key="${esc(m.key)}"`, v.id ? `data-notice-id="${esc(v.id)}"` : '', `data-status="${v.status}"`,
    v.isCorrection ? 'data-correction' : '', v.corrects[0] ? `data-withdraws="${esc(v.corrects[0].issued.text)}"` : '',
    v.replacedBy ? `data-replaced-by="${esc(v.replacedBy)}"` : '', withdrawn && v.withdrawnOn ? `data-withdrawn-on="${esc(v.withdrawnOn.text)}"` : '',
    `data-inforce="${esc(v.inForce?.text ?? '')}"`, `aria-labelledby="${id}-t"`,
  ].filter(Boolean).join(' ');
  const head = [
    `<span class="sg-notice-issued">${v.isCorrection ? `<span class="sg-notice-tag">${esc(STRINGS.correction)}</span> ` : ''}${esc(STRINGS.issued)} ${time(v.issued)}</span>`,
    v.inForce ? `<span class="sg-notice-force">${esc(STRINGS.inForce)} ${time(v.inForce)}</span>` : '',
  ].join('');
  const stamp = withdrawn
    ? `<sg-stamp role="none" tone="neutral"><p class="sg-stamp-words"><strong>${esc(STRINGS.withdrawn)}</strong>${v.withdrawnOn ? ` <span>${time(v.withdrawnOn)}</span>` : ''}</p></sg-stamp>`
    : '';
  const source = `<p class="sg-notice-source">${esc(STRINGS.source)}: ${v.source.href ? `<a href="${esc(v.source.href)}">${esc(v.source.name)}</a>` : esc(v.source.name)}, ${time(v.source.date)}.</p>`;
  return [
    `<article ${attrs}>`,
    `<div class="sg-notice-head"><p class="sg-notice-dates">${head}</p>${stamp}</div>`,
    `<div class="sg-notice-body">`,
    `<${h} class="sg-notice-title" id="${id}-t">${struck(v.title)}</${h}>`,
    `<p class="sg-notice-text">${struck(v.body)}</p>`,
    v.note ? `<div class="sg-notice-note" role="note"><p class="sg-notice-note-head">${esc(STRINGS.wrong)}</p><p>${esc(v.note)}</p></div>` : '',
    source,
    withdrawn && v.replacedBy ? `<p class="sg-notice-replaced">${esc(STRINGS.replaced)}</p>` : '',
    `</div>`,
    `<div class="sg-notice-why"><p class="sg-notice-why-head" id="${id}-w">${esc(STRINGS.whyHeading)}</p><ul class="sg-notice-why-list" aria-labelledby="${id}-w">${v.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>`,
    `</article>`,
  ].join('');
}

/** A whole tray as HTML: a list, a row per group, a withdrawn slip beneath its correction, then a plain line for each notice that could not be shown. */
export function trayMarkup(arranged, { label = STRINGS.tray, level = 3, idPrefix = 'sgn' } = {}) {
  let n = 0;
  const rows = arranged.rows.map(row => `<li class="sg-notice-row"${row.length > 1 ? ' data-pair' : ''}>${row.map(m => slipMarkup(m, { id: `${idPrefix}${++n}`, level })).join('')}</li>`);
  const bad = arranged.invalid.map(i => `<li class="sg-notice-row"><p class="sg-notice-invalid" data-invalid="${esc(i.reason)}">${esc(i.reason === 'too-long' ? STRINGS.tooLong : STRINGS.incomplete)}</p></li>`);
  return `<ul class="sg-notice-tray" aria-label="${esc(label)}">${rows.join('')}${bad.join('')}</ul>`;
}
