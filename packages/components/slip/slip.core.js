// slip: one line of a public figures card, sealed on its own. Pure; runs in Node.
//
//   slipModel({ line, seal, issueRef }, { tagline }) -> { ok, reason, hits, strings, view }
//
// `view` is everything the element draws, as text. `strings` is every one of those texts in one list,
// and the second-person lint (P7) reads that list, so the lint and the page cannot drift apart.
// The slip has its own small row code (P3, between ROW:begin and ROW:end); it shares nothing with the card.

import { figure, change } from '../../core/intl.gb.js';

export const DEFAULT_TAGLINE = 'Standard verification slip.';
export const REFUSAL = 'This slip was refused: its wording addresses the reader.';
/** The words after a window whose figure is a placeholder. */
export const PLACEHOLDER = 'placeholder figure';
export const INCOMPLETE = 'Slip unavailable: missing figure, source, or seal.';

// ── the second-person lint (P7): whole words, any case, over every rendered string ──
const WORD = /(?<![\p{L}\p{N}_])(you|your|yours|we|our|ours|us)(?![\p{L}\p{N}_])/giu;
/** The second-person words in a list of strings: `[{ word, index, text }]`, index being the string's place in the list. */
export function lintStrings(strings) {
  const hits = [];
  strings.forEach((text, index) => { for (const m of String(text ?? "").matchAll(WORD)) if (m[1] !== "US") hits.push({ word: m[1], index, text }); });
  return hits;
}

// ── the seal line ──
/** The first eight hex characters of a hash, lower case; '' when it is not hex. */
export const shortHash = h => (/^[0-9a-f]{8,}$/i.test(String(h ?? '')) ? String(h).slice(0, 8).toLowerCase() : '');
/** A link worth following: http or https only. '' otherwise. */
export const safeHref = u => (/^https?:\/\/[^\s/]+/i.test(String(u ?? '')) ? String(u) : '');

const parts = (iso, opts) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : Object.fromEntries(new Intl.DateTimeFormat('en-GB', opts).formatToParts(d).map(p => [p.type, p.value]));
};
/** "8 Nov 2026 09:00 GMT": London time, so the machine's own zone never shows. '' for a bad time. */
export function sealedWhen(iso) {
  const p = parts(iso, { timeZone: 'Europe/London', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' });
  return p ? `${p.day} ${p.month} ${p.year} ${p.hour}:${p.minute} ${p.timeZoneName}` : '';
}
/** "8 Nov 2026" from a date or a time, read in UTC so it never slips a day. */
export function onDate(iso) {
  const p = parts(iso, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
  return p ? `${p.day} ${p.month} ${p.year}` : '';
}

// ROW:begin  the slip's own row code: one figure, flexible windows (m1/m3/y1 subset; defaults to m3 and y1).
const WINDOW_LABELS = { m1: 'On the month', m3: '3 months', y1: '1 year' };
const DEFAULT_WINDOWS = ['m3', 'y1'];
const UNITS = { gbp: 'gbp', pounds: 'gbp', pence: 'pence', p: 'pence', ppl: 'ppl', 'p/l': 'ppl', pct: 'pct', percent: 'pct', pt: 'pt', points: 'pt', index: 'index' };
const normUnit = u => (typeof u === 'string' && Object.hasOwn(UNITS, u) ? UNITS[u] : null);

/** A window is a number (per cent), { delta|amount, unit, placeholder } or null/nothing. Arrow, sign and words come from intl; there is no colour. */
function windowRow([key, label], raw) {
  const w = raw != null && typeof raw === 'object' ? raw : { delta: raw };
  const val = Number.isFinite(w.delta) ? w.delta : Number.isFinite(w.amount) ? w.amount : null;
  const u = normUnit(w.unit ?? 'pct') ?? 'pct';
  const c = val != null ? change(val, u) : null;
  const base = { key, label, placeholder: !!w.placeholder };
  return c?.words ? { ...base, arrow: c.arrow, sign: c.sign, text: c.text, words: c.words } : { ...base, arrow: '', sign: '', text: '', words: 'no figure' };
}

/** Resolve ordered window list from issue/data windows, or line.windows keys, defaulting to ['m3', 'y1']. */
function windowList(line, requested) {
  const keys = Array.isArray(requested) && requested.length
    ? requested.filter(k => Object.hasOwn(WINDOW_LABELS, k))
    : line?.windows && typeof line.windows === 'object' && Object.hasOwn(line.windows, 'm1')
      ? ['m1', 'm3', 'y1'].filter(k => Object.hasOwn(line.windows, k))
      : DEFAULT_WINDOWS;
  return (keys.length ? keys : DEFAULT_WINDOWS).map(k => [k, WINDOW_LABELS[k]]);
}

/** The figure and its windows, or null when the figure or its unit is no good. */
function rowOf(line, requestedWindows) {
  const u = normUnit(line?.unit);
  const nowVal = typeof line?.now === 'object' && line?.now !== null ? line.now.amount : line?.now;
  const nowUnit = typeof line?.now === 'object' && line?.now !== null ? normUnit(line.now.unit ?? line.unit) : u;
  const now = nowUnit && Number.isFinite(nowVal) ? figure(nowVal, nowUnit) : null;
  if (!now?.text || !String(line.label ?? '').trim()) return null;
  return { label: String(line.label).trim(), now, windows: windowList(line, requestedWindows).map(w => windowRow(w, line.windows?.[w[0]])) };
}
// ROW:end

const text = v => String(v ?? '').trim();
/** A source is a string, or { text, url } with a link. */
const sourceOf = s => (s && typeof s === 'object' ? { text: text(s.text), href: safeHref(s.url) } : { text: text(s), href: '' });

/**
 * Everything a slip says, or the reason it will not be shown.
 * @param {{ line: object, seal: object, issueRef: object }} data
 * @param {{ tagline?: string }} [opts] replaces "Standard verification slip."; it is linted like the rest
 */
export function slipModel(data, { tagline } = {}) {
  const none = reason => ({ ok: false, reason, hits: [], strings: [], view: null });
  const row = rowOf(data?.line, data?.windows ?? data?.issueRef?.windows), src = sourceOf(data?.line?.source), seal = data?.seal, ref = data?.issueRef;
  const hash = shortHash(seal?.hash), when = sealedWhen(seal?.sealedAt), href = safeHref(seal?.verifyUrl);
  const retrieved = onDate(data?.line?.retrievedAt);
  const issueTitle = text(typeof ref === 'string' ? ref : ref?.title), issueId = text(typeof ref === 'object' ? ref?.id : '');
  if (!row || !src.text || !hash || !when || !href || !retrieved || !issueTitle) return none('incomplete');

  const view = {
    issueTitle, issueId,
    issue: `From ${issueTitle}${issueId ? ` (${issueId})` : ''}`,
    ...row,
    source: src.text, sourceHref: src.href,
    retrieved: `Retrieved ${retrieved}.`,
    seal: { line: `Sealed ${when}. Check code ${hash}.`, hash, href, verifyText: href.replace(/^https?:\/\//i, ''), qrLabel: 'Verification link QR code' },
    tagline: text(tagline) || DEFAULT_TAGLINE,
  };
  const strings = [
    view.issue, view.label, view.now.text, view.now.spoken,
    ...view.windows.flatMap(w => [w.label, w.text, w.words, ...(w.placeholder ? [PLACEHOLDER] : [])]),
    view.source, view.retrieved, view.seal.line, view.seal.verifyText, view.seal.qrLabel, view.tagline,
  ].filter(Boolean);
  const hits = lintStrings(strings);
  return { ok: !hits.length, reason: hits.length ? 'second-person' : null, hits, strings, view };
}

