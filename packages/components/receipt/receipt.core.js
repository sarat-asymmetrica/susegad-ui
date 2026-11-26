// receipt: a dated list of what was granted, bought and used, and one time-stamped receipt for an act. Pure; runs in Node and on a server.
//
// The kind of an entry ("granted", "bought", "used", or the consumer's own word) is a word, and the word is all that tells a gain
// from a spend: the markup has no colour, no sign and no class that differs between kinds, only a `data-kind` hook for the consumer.
// Nothing is computed from the entries: no running balance, no total. Times are written through core's intl, in a stated zone.

import { formatMoney, groupIndian, parseWhen, wall, zoneOffset } from '../../core/intl.core.js';

/** Limits. Anything longer is refused, never cut short. */
export const MAX = { entries: 500, note: 200, kind: 24, unit: 24, currency: 8, label: 160, title: 120, items: 12, itemLabel: 40, itemValue: 240, word: 160 };

/** The words the piece says when the consumer has not said them. `{balance}` is where the figure goes. */
export const WORDS = { balance: 'Balance: {balance}', empty: 'No entries yet.', when: 'Date & time', title: 'Receipt' };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = n => String(n).padStart(2, '0');

const clean = s => String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g, '').replace(/\s+/g, ' ').trim();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const word = (s, max) => typeof s === 'string' && clean(s) !== '' && clean(s).length <= max;
const upperFirst = s => { const [a, ...rest] = [...s]; return a ? a.toLocaleUpperCase('en') + rest.join('') : s; };

/** "Given by post" gives "given-by-post": a hook for the consumer's own styling; the piece never styles by it. */
export const kindSlug = k => clean(k).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');

/** A zone the engine knows, or null. */
function knownZone(z) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: z }); return z; } catch { return null; }
}

/** An instant from an ISO text (no offset: read in `zone`) or milliseconds. NaN for anything else. */
export function instant(at, zone = 'UTC') {
  if (typeof at === 'number') return Number.isFinite(at) ? at : NaN;
  if (typeof at === 'string') return parseWhen(at, zone);
  return NaN;
}

/** "UTC", "UTC+05:30", "UTC-08:00". */
export function zoneLabel(at, zone = 'UTC') {
  const off = Math.round(zoneOffset(at, zone) / 60000), a = Math.abs(off);
  return off === 0 ? 'UTC' : `UTC${off < 0 ? '-' : '+'}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}

/** "9 November 2026": the day in the zone, with the whole month name. */
export function dateText(at, zone = 'UTC') {
  const w = wall(at, zone);
  return w ? `${w.d} ${MONTHS[w.m - 1]} ${w.y}` : '';
}

/** "Monday 9 November 2026, 08:31:07 UTC": the time to the second, with its zone always stated. */
export function stampText(at, zone = 'UTC') {
  const w = wall(at, zone);
  if (!w) return '';
  const s = new Date(at).getUTCSeconds();
  return `${DAYS[w.wd]} ${w.d} ${MONTHS[w.m - 1]} ${w.y}, ${pad(w.h)}:${pad(w.min)}:${pad(s)} ${zoneLabel(at, zone)}`;
}

/** For <time datetime>: "2026-11-09", or with `time` "2026-11-09T08:31:07+00:00". */
export function isoOf(at, zone = 'UTC', { time = false } = {}) {
  const w = wall(at, zone);
  if (!w) return '';
  const day = `${w.y}-${pad(w.m)}-${pad(w.d)}`;
  if (!time) return day;
  const off = Math.round(zoneOffset(at, zone) / 60000), a = Math.abs(off);
  return `${day}T${pad(w.h)}:${pad(w.min)}:${pad(new Date(at).getUTCSeconds())}${off < 0 ? '-' : '+'}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}

/**
 * An amount as a figure and the unit after it. With a currency the figure is money and there is no unit; otherwise it is a count
 * grouped the Indian way and the unit is a string or `{ one, other }`. No sign is ever written: the kind word says which way it went.
 */
export function amountParts(value, { unit = '', currency = '' } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return { n: '', unit: '' };
  if (currency) return { n: formatMoney(value, currency), unit: '' };
  const u = typeof unit === 'string' ? unit : value === 1 ? unit.one : unit.other;
  return { n: groupIndian(value) ?? '', unit: u ? clean(u) : '' };
}

function unitOf(u) {
  if (u === undefined || u === null || u === '') return '';
  if (word(u, MAX.unit)) return clean(u);
  if (u && typeof u === 'object' && !Array.isArray(u) && word(u.one, MAX.unit) && word(u.other, MAX.unit)) return { one: clean(u.one), other: clean(u.other) };
  return null;
}

function wordsOf(w) {
  if (w === undefined || w === null) return { ...WORDS };
  if (typeof w !== 'object' || Array.isArray(w)) return null;
  const out = { ...WORDS };
  for (const [k, v] of Object.entries(w)) {
    if (!(k in WORDS) || !word(v, MAX.word)) return null;
    out[k] = clean(v);
  }
  if (out.balance.split('{balance}').length !== 2) return null;
  return out;
}

/**
 * A receipt, checked. List: `{ balance, entries: [{ at, kind, amount, note? }], unit?, currency?, timeZone?, label?, words? }`.
 * Single: `{ layout: 'single', at, title?, items: [{ label, value }], timeZone?, words? }`. `timeZone` (IANA) defaults to UTC,
 * never the reader's own zone. Returns `{ ok: true, layout, ... }` or `{ ok: false, reason }`.
 */
export function receiptModel(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { ok: false, reason: 'no-data' };
  const zone = d.timeZone === undefined ? 'UTC' : typeof d.timeZone === 'string' ? knownZone(d.timeZone) : null;
  if (!zone) return { ok: false, reason: 'bad-zone' };
  const words = wordsOf(d.words);
  if (!words) return { ok: false, reason: 'bad-word' };
  if (d.layout === 'single') return singleModel(d, zone, words);
  if (d.layout !== undefined && d.layout !== 'list') return { ok: false, reason: 'bad-layout' };

  if (typeof d.balance !== 'number' || !Number.isFinite(d.balance)) return { ok: false, reason: 'bad-balance' };
  if (!Array.isArray(d.entries)) return { ok: false, reason: 'bad-entries' };
  if (d.entries.length > MAX.entries) return { ok: false, reason: 'too-many-entries' };
  const unit = unitOf(d.unit);
  if (unit === null) return { ok: false, reason: 'bad-unit' };
  const currency = d.currency === undefined || d.currency === '' ? '' : word(d.currency, MAX.currency) ? clean(d.currency) : null;
  if (currency === null) return { ok: false, reason: 'bad-currency' };
  const label = d.label === undefined || d.label === null ? '' : clean(d.label);
  if (label.length > MAX.label) return { ok: false, reason: 'too-long' };
  const b = amountParts(d.balance, { unit, currency });
  if (b.n === '') return { ok: false, reason: 'bad-balance' };

  const entries = [];
  for (const e of d.entries) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) return { ok: false, reason: 'bad-entry' };
    const at = instant(e.at, zone);
    if (!Number.isFinite(at)) return { ok: false, reason: 'bad-date' };
    if (!word(e.kind, MAX.kind)) return { ok: false, reason: 'bad-kind' };
    const p = amountParts(e.amount, { unit, currency });
    if (e.amount < 0 || p.n === '') return { ok: false, reason: 'bad-amount' };
    const note = e.note === undefined || e.note === null ? '' : typeof e.note === 'string' ? clean(e.note) : null;
    if (note === null || note.length > MAX.note) return { ok: false, reason: 'bad-note' };
    const kind = clean(e.kind);
    entries.push({ iso: isoOf(at, zone), date: dateText(at, zone), kind: upperFirst(kind), slug: kindSlug(kind), n: p.n, unit: p.unit, note });
  }
  return { ok: true, layout: 'list', label, words, zone, balance: b, entries };
}

function singleModel(d, zone, words) {
  const at = instant(d.at, zone);
  if (!Number.isFinite(at)) return { ok: false, reason: 'bad-date' };
  const title = d.title === undefined ? words.title : word(d.title, MAX.title) ? clean(d.title) : null;
  if (title === null) return { ok: false, reason: 'bad-title' };
  if (!Array.isArray(d.items) || !d.items.length || d.items.length > MAX.items) return { ok: false, reason: 'bad-items' };
  const items = [];
  for (const it of d.items) {
    if (!it || typeof it !== 'object' || !word(it.label, MAX.itemLabel) || !word(it.value, MAX.itemValue)) return { ok: false, reason: 'bad-items' };
    items.push({ label: clean(it.label), value: clean(it.value) });
  }
  return { ok: true, layout: 'single', words, zone, title, when: { iso: isoOf(at, zone, { time: true }), text: stampText(at, zone) }, items };
}

/** The children of a <sg-receipt>, as one escaped HTML string. A refused receipt gives ''. */
export function receiptMarkup(m) {
  if (!m?.ok) return '';
  if (m.layout === 'single') {
    const row = (t, v) => `<div><dt>${esc(t)}</dt><dd>${v}</dd></div>`;
    const rows = [row(m.words.when, `<time datetime="${esc(m.when.iso)}">${esc(m.when.text)}</time>`), ...m.items.map(i => row(i.label, esc(i.value)))];
    return `<div class="sg-rc-single"><p class="sg-rc-title">${esc(m.title)}</p><dl>${rows.join('')}</dl></div>`;
  }
  const [before, after] = m.words.balance.split('{balance}');
  const balance = `<p class="sg-rc-balance">${esc(before)}<span class="sg-rc-figure">${esc(m.balance.n)}</span>${m.balance.unit ? ` ${esc(m.balance.unit)}` : ''}${esc(after)}</p>`;
  if (!m.entries.length) return `${balance}<p class="sg-rc-empty">${esc(m.words.empty)}</p>`;
  const li = e => `<li data-kind="${esc(e.slug)}"><time class="sg-rc-date" datetime="${esc(e.iso)}">${esc(e.date)}</time> <span class="sg-rc-kind">${esc(e.kind)}</span> <span class="sg-rc-n">${esc(e.n)}</span>${e.unit ? ` <span class="sg-rc-unit">${esc(e.unit)}</span>` : ''}${e.note ? ` <span class="sg-rc-note">${esc(e.note)}</span>` : ''}</li>`;
  return `${balance}<ol class="sg-rc-list"${m.label ? ` aria-label="${esc(m.label)}"` : ''}>${m.entries.map(li).join('')}</ol>`;
}
