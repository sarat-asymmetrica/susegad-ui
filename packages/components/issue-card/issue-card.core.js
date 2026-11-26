// issue-card core: the data contract, the second-person lint, the model and the markup of a sealed public
// document (an "issue"). Pure: no DOM, nothing that reads the machine's locale, runs in Node. The same
// functions can run on a server, so a backend can lint a card and write its HTML before any page exists.
//
//   const v = validateIssue(data);              { ok, errors }  plain-words reasons, one per fault
//   const l = lintIssue(data, { forbid });      { ok, hits, read }  the second-person lint (rulings P7) and the page's own forbidden words
//   const html = issueHtml(issueModel(data));   the card as a string, every data string escaped
//
// The data is the consumer's own shape (ruling W1): an ordered list of window keys, a `now` per line and, for
// each window key, `{ amount, unit }` or `null`. See issue-card.docs.md.
// Figures and changes come from core/intl.gb.js (figure, change). Nothing in this file formats a number.
// A rise and a fall are laid out identically: no class, style or attribute here is chosen by direction.

import { figure, change } from '../../core/intl.gb.js';

// ── the second person, and the words a page asks to keep off the card ───────────────────────────────────
export const SECOND_PERSON_WORDS = Object.freeze(['you', 'your', 'yours', 'we', 'our', 'ours', 'us']);
// whole words, any case (exactly upper-case US is the country, skipped below): a letter, digit or underscore on either side makes it part of another word
const BEFORE = '(?<![\\p{L}\\p{N}_])', AFTER = '(?![\\p{L}\\p{N}_])';
const WORD = new RegExp(`${BEFORE}(${SECOND_PERSON_WORDS.join('|')})${AFTER}`, 'giu');
// characters that show nothing: a "y" + U+200B + "ou" reads as "you" to a reader, so they go before matching
const ZERO_WIDTH = /[​-‍⁠﻿]/g;
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The page's forbidden words, cleaned: a list or a comma-separated string; trimmed, no duplicates (any case), at most 40, each up to 60 characters. */
export function parseForbid(list) {
  const raw = typeof list === 'string' ? list.split(',') : Array.isArray(list) ? list : [];
  const out = [];
  for (const w of raw) {
    const t = typeof w === 'string' ? w.replace(ZERO_WIDTH, '').replace(/\s+/g, ' ').trim() : '';
    if (t && t.length <= 60 && !out.some(o => o.toLowerCase() === t.toLowerCase())) out.push(t);
    if (out.length >= 40) break;
  }
  return out;
}

/**
 * Every second-person word in `text`, and every word in `forbid`, as `[{ word, index, kind }]` (word lower-cased,
 * kind `second-person` or `forbidden`). Both are read the same way: whole words, any case, zero-width characters
 * ignored (`index` counts the text with them removed). An upper-case `US` is the country and is skipped.
 */
export function findSecondPerson(text, forbid = []) {
  const out = [];
  if (typeof text !== 'string') return out;
  const t = text.replace(ZERO_WIDTH, '');
  for (const m of t.matchAll(WORD)) if (m[1] !== 'US') out.push({ word: m[1].toLowerCase(), index: m.index, kind: 'second-person' }); // upper-case US is the country
  const f = parseForbid(forbid);
  if (f.length) {
    const re = new RegExp(`${BEFORE}(${f.map(w => escapeRe(w).replace(/ /g, '\\s+')).join('|')})${AFTER}`, 'giu');
    for (const m of t.matchAll(re)) out.push({ word: m[1].toLowerCase().replace(/\s+/g, ' '), index: m.index, kind: 'forbidden' });
  }
  return out;
}

// ── vocabulary the card writes itself (all of it is linted, with the data) ─────────────────────────────
// Every word the card draws comes from here, from the data or from intl.gb. The lint reads this table as well, so the
// day someone edits a word in it the lint still sees it.
const SAY = {
  issue: 'Issue',
  now: 'Now', m1: 'On the month', m3: '3 months', y1: '1 year',
  up: 'up', down: 'down', same: 'no change', none: 'no figure',
  asAt: 'as at', provisional: 'provisional',
  placeholder: 'placeholder',
  notYet: 'Not yet on this card:',
  next: 'Next issue',
  code: 'Code',
  sealed: 'Sealed',
  hash: 'Hash',
  check: 'Check:',
  qr: 'Verification page QR code',
};
export const WINDOW_KEYS = Object.freeze(['m1', 'm3', 'y1']);
// the words on a card are linted, so the line a visitor sees when a card is refused is the same in every case
export const REFUSED = 'This card could not be shown.';

// the consumer's unit words -> the intl.gb unit, and the words that follow the figure
const UNITS = {
  'p/l': ['ppl'], ppl: ['ppl'], percent: ['pct'], pct: ['pct'], points: ['pt'], pt: ['pt'], index: ['index'],
  p: ['pence'], pence: ['pence'], pounds: ['gbp'], gbp: ['gbp'], 'pounds a year': ['gbp', ' a year'],
};
const unitOf = u => (typeof u === 'string' && Object.hasOwn(UNITS, u) ? UNITS[u] : null);
const LABEL_MAX = 120, SOURCE_MAX = 240;

// ── dates ──────────────────────────────────────────────────────────────────────────────────────────────
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const short = m => m.slice(0, 3);
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function calendar(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof iso === 'string' ? iso : '');
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return { y, mo, d, dow: t.getUTCDay() };
}
/** "11 November 2026", or "Wednesday 9 December 2026" with `weekday`. '' when it is not a calendar day. */
export function longDate(iso, { weekday = false } = {}) {
  const c = calendar(iso);
  return c ? `${weekday ? DAYS[c.dow] + ' ' : ''}${c.d} ${MONTHS[c.mo - 1]} ${c.y}` : '';
}
/** "September 2026" from "2026-09", or the long date from "2026-09-02"; `short` gives "Sep 2026" and "2 Sep 2026". '' when it is neither. */
export function asAtDate(s, { short: brief = false } = {}) {
  const m = /^(\d{4})-(\d{2})$/.exec(typeof s === 'string' ? s : '');
  if (m && +m[2] >= 1 && +m[2] <= 12) return `${brief ? short(MONTHS[+m[2] - 1]) : MONTHS[+m[2] - 1]} ${m[1]}`;
  const c = calendar(s);
  return c ? (brief ? `${c.d} ${short(MONTHS[c.mo - 1])} ${c.y}` : longDate(s)) : '';
}

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const hasInstant = s => typeof s === 'string' && INSTANT.test(s) && !!calendar(s.slice(0, 10)) && !Number.isNaN(Date.parse(s));
let london = null;
/** "11 November 2026, 09:00 GMT" or "1 July 2026, 10:00 BST": an instant in UK clock time. '' when it is not one. */
export function londonTime(iso) {
  if (!hasInstant(iso)) return '';
  london ??= new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' });
  const p = Object.fromEntries(london.formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${p.timeZoneName}`;
}
/** The UK calendar day of an instant, as "2026-11-04". '' when it is not an instant. */
function londonDay(iso) {
  if (!hasInstant(iso)) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** The first eight hex characters, lower case ("sha256:" dropped). '' when there are fewer than eight. */
export function shortHash(hash) {
  const h = typeof hash === 'string' ? hash.trim().replace(/^sha256:/i, '') : '';
  return /^[0-9a-f]{8,}$/i.test(h) ? h.slice(0, 8).toLowerCase() : '';
}

// ── the shape (the consumer's contract, ruling W1) ─────────────────────────────────────────────────────
const isText = v => typeof v === 'string' && v.trim() !== '';
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const isHttp = v => { try { return /^https?:$/.test(new URL(v).protocol) && isText(v); } catch { return false; } };
const isDp = v => v === undefined || (Number.isInteger(v) && v >= 0 && v <= 4);
const isBlank = v => v === undefined || v === null;

/** Whether `data` is a card the element can draw. `errors` are plain sentences, one per fault. */
export function validateIssue(data) {
  const e = [];
  const d = data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  if (!d) return { ok: false, errors: ['The card is not an object.'] };
  for (const k of ['id', 'trade', 'nation']) if (!isText(d[k])) e.push(`The ${k} is missing.`);
  if (!(Number.isInteger(d.number) && d.number >= 1)) e.push('The issue number must be a whole number from 1.');
  if (!hasInstant(d.sealedAt)) e.push('The sealedAt must be a date and time with a zone, such as 2026-11-11T09:00:00Z.');
  if (!isBlank(d.nextIssueAt) && !calendar(d.nextIssueAt)) e.push('nextIssueAt must be a calendar day written 2026-12-09, or null.');
  if (!isBlank(d.title) && !isText(d.title)) e.push('The title must be text.');
  if (!isBlank(d.headline) && !isText(d.headline)) e.push('The headline must be text.');
  const keys = Array.isArray(d.windows) ? d.windows : null;
  if (!keys || keys.length < 1 || !keys.every(k => WINDOW_KEYS.includes(k)) || new Set(keys).size !== keys.length) e.push(`The windows must be a list of one or more of ${WINDOW_KEYS.join(', ')}, each once, in the order shown.`);
  const shown = keys && keys.every(k => WINDOW_KEYS.includes(k)) ? keys : [];
  if (!Array.isArray(d.lines) || d.lines.length < 1 || d.lines.length > 12) e.push('The lines must be a list of 1 to 12.');
  else d.lines.forEach((l, i) => {
    const at = `Line ${i + 1}`;
    if (!isText(l?.label)) e.push(`${at}: the label is missing.`);
    else if (l.label.length > LABEL_MAX) e.push(`${at}: the label is longer than ${LABEL_MAX} characters.`);
    const n = l?.now;
    if (!n || typeof n !== 'object') e.push(`${at}: now must be { value, unit, asAt, provisional }.`);
    else {
      if (!(n.value === null || isNum(n.value))) e.push(`${at}: now.value must be a number, or null when there is no figure.`);
      if (!unitOf(n.unit)) e.push(`${at}: now.unit must be one of ${Object.keys(UNITS).join(', ')}.`);
      if (!asAtDate(n.asAt)) e.push(`${at}: now.asAt must be a day written 2026-11-02 or a month written 2026-09.`);
      if (n.provisional !== undefined && typeof n.provisional !== 'boolean') e.push(`${at}: now.provisional must be true or false.`);
    }
    for (const k of shown) {
      const v = l?.[k];
      if (v === undefined) e.push(`${at}: the ${SAY[k]} window is missing; write null when the source publishes no figure.`);
      else if (v !== null && !(v && typeof v === 'object' && isNum(v.amount) && unitOf(v.unit))) e.push(`${at}: the ${SAY[k]} window must be { amount, unit } or null when there is no figure.`);
    }
    if (!isDp(l?.dp)) e.push(`${at}: dp must be a whole number from 0 to 4.`);
    if (!isDp(l?.changeDp)) e.push(`${at}: changeDp must be a whole number from 0 to 4.`);
    const s = l?.source;
    if (!s || typeof s !== 'object' || !isText(s.name)) e.push(`${at}: the source name is missing.`);
    else {
      if (s.name.length > SOURCE_MAX) e.push(`${at}: the source name is longer than ${SOURCE_MAX} characters.`);
      if (!isBlank(s.note) && !(isText(s.note) && s.note.length <= SOURCE_MAX)) e.push(`${at}: the source note must be text of at most ${SOURCE_MAX} characters.`);
      if (!isBlank(s.url) && !isHttp(s.url)) e.push(`${at}: the source url must be an http or https address, or null.`);
      if (!isBlank(s.retrievedAt) && !hasInstant(s.retrievedAt)) e.push(`${at}: the source retrievedAt must be a date and time with a zone.`);
    }
  });
  if (d.notYet !== undefined && !(Array.isArray(d.notYet) && d.notYet.every(x => isText(x?.label) && isText(x?.reason)))) e.push('notYet must be a list of { label, reason }.');
  if (!shortHash(d.seal?.hash)) e.push('The seal hash must be hexadecimal, at least 8 characters.');
  if (!isHttp(d.seal?.verifyUrl)) e.push('The seal verifyUrl must be an http or https address.');
  if (d.method != null) {
    if (!isText(d.method?.text)) e.push('The method text is missing.');
    if (d.method?.link != null && !(isText(d.method.link.text) && isHttp(d.method.link.href))) e.push('The method link needs text and an http or https href.');
  }
  return { ok: !e.length, errors: e };
}

// ── the model ──────────────────────────────────────────────────────────────────────────────────────────
const has = (p, k) => p === true || (Array.isArray(p) && p.includes(k));
const trim1 = s => String(s).trim().replace(/\.$/, ''); // one trailing full stop off, so adding one never makes ".."
const proper = s => { const t = String(s).trim().replace(/-/g, ' '); return t === t.toLowerCase() ? t.replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : t; };
const withSuffix = (f, suffix) => (suffix && f.text ? { text: f.text + suffix, spoken: f.spoken + suffix } : f);

/** The card as plain data: every string it will show, already formatted. */
export function issueModel(d) {
  const keys = d.windows;
  const lines = d.lines.map(l => {
    const dpOf = l.dp === undefined ? undefined : { dp: l.dp };
    const cdp = l.changeDp === undefined ? undefined : { dp: l.changeDp };
    const n = l.now, [nu, nsuffix] = unitOf(n.unit);
    const f = n.value === null ? { text: SAY.none, spoken: SAY.none } : withSuffix(figure(n.value, nu, dpOf), nsuffix);
    const meta = `${SAY.asAt} ${asAtDate(n.asAt, { short: true })}${n.provisional ? `, ${SAY.provisional}` : ''}`;
    const s = l.source;
    return {
      id: String(l.key ?? ''),
      label: l.label,
      now: { text: f.text, spoken: f.spoken, none: n.value === null, meta, placeholder: has(l.placeholder, 'now') },
      changes: keys.map(k => {
        const v = l[k], ph = has(l.placeholder, k), label = SAY[k];
        if (v === null) return { key: k, label, none: true, arrow: '', text: '', word: SAY.none, spoken: SAY.none, placeholder: ph };
        const c = change(v.amount, unitOf(v.unit)[0], cdp);
        return { key: k, label, none: false, arrow: c.arrow, text: c.text, word: c.arrow === '▲' ? SAY.up : c.arrow === '▼' ? SAY.down : SAY.same, spoken: c.words, placeholder: ph };
      }),
      source: {
        name: trim1(s.name), url: s.url ?? null, note: s.note ? trim1(s.note) : '',
      },
    };
  });
  const url = d.seal.verifyUrl;
  return {
    title: d.title ?? null,
    issueLine: `${SAY.issue} ${d.number} · ${longDate(londonDay(d.sealedAt))}`,
    tradeLine: `${proper(d.trade)} · ${proper(d.nation)}`,
    headline: d.headline ?? null,
    windows: [{ key: 'now', label: SAY.now }, ...keys.map(k => ({ key: k, label: SAY[k] }))],
    lines,
    notYet: d.notYet?.length ? { label: SAY.notYet, items: d.notYet.map(x => ({ label: trim1(x.label), reason: trim1(x.reason) })) } : null,
    next: d.nextIssueAt ? `${SAY.next} ${longDate(d.nextIssueAt, { weekday: true })}` : null,
    seal: {
      codeLabel: SAY.code, code: d.id,
      sealed: `${SAY.sealed} ${londonTime(d.sealedAt)}`,
      hashLabel: SAY.hash, hash: shortHash(d.seal.hash),
      checkLabel: SAY.check, url, urlText: url.replace(/^https?:\/\/(www\.)?/i, ''),
      qrLabel: SAY.qr,
    },
    method: d.method ? { text: d.method.text, link: d.method.link ?? null } : null,
  };
}

// ── the markup ─────────────────────────────────────────────────────────────────────────────────────────
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => String(s).replace(/[&<>"']/g, c => ESC[c]);

const ph = (on, demo) => (on && demo ? ` <span class="sg-ic-ph">${SAY.placeholder}</span>` : '');
const meta = (text) => `<span class="sg-ic-meta">${esc(text)}</span>`;
function cell(f, on, demo) {
  // sighted text is aria-hidden when the spoken form differs, so "p/l" is read as "pence a litre"
  const body = f.none ? esc(f.text) : f.spoken && f.spoken !== f.text ? `<span aria-hidden="true">${esc(f.text)}</span><span class="sg-ic-sr">${esc(f.spoken)}</span>` : esc(f.text);
  return `<dd class="sg-ic-fig${f.none ? ' sg-ic-none' : ''}">${body}${ph(on, demo)}${meta(f.meta)}</dd>`;
}
function changeCell(c, demo) {
  if (c.none) return `<dd class="sg-ic-chg sg-ic-none">${esc(c.word)}${ph(c.placeholder, demo)}</dd>`;
  const arrow = c.arrow ? `<span class="sg-ic-arrow">${c.arrow}</span> ` : '';
  return `<dd class="sg-ic-chg"><span aria-hidden="true">${arrow}<span class="sg-ic-num">${esc(c.text)}</span> <span class="sg-ic-word">${esc(c.word)}</span></span><span class="sg-ic-sr">${esc(c.spoken)}</span>${ph(c.placeholder, demo)}</dd>`;
}
function sourceLine(s) {
  const name = s.url ? `<a href="${esc(s.url)}">${esc(s.name)}</a>` : esc(s.name);
  return `${name}.${s.note ? ` ${esc(s.note)}.` : ''}`;
}
/** A place for the consumer's artwork. It holds a plain hairline until the element fills it from a slot. */
const mount = (cls, slot) => `<div class="${cls}" data-slot="${slot}" aria-hidden="true"><hr class="sg-ic-hair"></div>`;

/**
 * The card as an HTML string. Every data string is escaped. `demo` marks placeholder figures in words.
 * `titleSlot` makes room for a title the page supplies (the element sets it). The ornament places (`data-slot`
 * "rule", "border") and the seal place hold plain defaults here; a page's own artwork replaces them in the element.
 * @param {ReturnType<typeof issueModel>} m
 * @param {{ demo?: boolean, id?: string, titleSlot?: boolean }} [o]
 */
export function issueHtml(m, { demo = false, id = 'sg-ic', titleSlot = false } = {}) {
  const [now, ...chg] = m.windows;
  const rows = m.lines.map(l => `
    <li class="sg-ic-line"><sg-hand-line hand="printed">
      <h3 class="sg-ic-label">${esc(l.label)}</h3>
      <dl class="sg-ic-win">
        <div class="sg-ic-w"><dt>${esc(now.label)}</dt>${cell(l.now, l.now.placeholder, demo)}</div>
        ${l.changes.map((c, i) => `<div class="sg-ic-w"><dt>${esc(chg[i].label)}</dt>${changeCell(c, demo)}</div>`).join('\n        ')}
      </dl>
      <p class="sg-ic-src" slot="source">${sourceLine(l.source)}</p>
    </sg-hand-line></li>`).join('');
  const not = m.notYet ? `\n  <section class="sg-ic-notyet"><p><strong>${esc(m.notYet.label)}</strong></p><ul>${m.notYet.items.map(x => `<li><strong>${esc(x.label)}.</strong> ${esc(x.reason)}.</li>`).join('')}</ul></section>` : '';
  const next = m.next ? `\n  <p class="sg-ic-next">${esc(m.next)}</p>` : '';
  const s = m.seal, me = m.method;
  const method = me ? `\n  <p class="sg-ic-method">${esc(me.text)}${me.link ? ` <a href="${esc(me.link.href)}">${esc(me.link.text)}</a>` : ''}</p>` : '';
  const hasTitle = !!(m.title || titleSlot);
  const named = hasTitle ? `${esc(id)}-title` : `${esc(id)}-issue`;
  return `<article class="sg-ic" aria-labelledby="${named}" data-windows="${m.windows.length}" lang="en-GB">
  ${hasTitle ? `<div class="sg-ic-titleband"><h2 class="sg-ic-pub" id="${esc(id)}-title" data-slot="title">${m.title ? esc(m.title) : ''}</h2></div>` : ''}
  <header class="sg-ic-head">
    <p class="sg-ic-issue" id="${esc(id)}-issue">${esc(m.issueLine)}</p>
    <p class="sg-ic-trade">${esc(m.tradeLine)}</p>${m.headline ? `\n    <p class="sg-ic-headline">${esc(m.headline)}</p>` : ''}
  </header>
  <div class="sg-ic-cols" aria-hidden="true"><span></span>${m.windows.map(w => `<span>${esc(w.label)}</span>`).join('')}</div>
  <ol class="sg-ic-lines">${rows}
  </ol>${not || next ? mount('sg-ic-rule', 'rule') : ''}${not}${next}${method}
  ${mount('sg-ic-rule', 'rule')}
  <footer class="sg-ic-seal">
    <div class="sg-ic-seal-text">
      <p class="sg-ic-code">${esc(s.codeLabel)} <span class="sg-ic-mono">${esc(s.code)}</span></p>
      <p class="sg-ic-check">${esc(s.checkLabel)} <a href="${esc(s.url)}">${esc(s.urlText)}</a></p>
      <p class="sg-ic-sealed">${esc(s.sealed)}</p>
      <p class="sg-ic-hash">${esc(s.hashLabel)} <span class="sg-ic-mono">${esc(s.hash)}</span></p>
    </div>
    <div class="sg-ic-seal-mark" data-slot="seal"><sg-qr value="${esc(s.url)}" label="${esc(s.qrLabel)}" register="quiet"></sg-qr></div>
  </footer>
  ${mount('sg-ic-border', 'border')}
</article>`;
}

// ── the lint ───────────────────────────────────────────────────────────────────────────────────────────
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/** The words a reader meets in `html`: text, plus aria-label, title and alt. Scripts and styles are not words. */
export function textOfHtml(html) {
  const s = String(html).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ');
  const attrs = [...s.matchAll(/\s(?:aria-label|aria-description|title|alt)="([^"]*)"/gi)].map(m => m[1]);
  return (s.replace(/<[^>]*>/g, ' ') + ' ' + attrs.join(' '))
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ').trim();
}

function* leaves(v, path = []) {
  if (typeof v === 'string') yield [path, v];
  else if (Array.isArray(v)) for (let i = 0; i < v.length; i++) yield* leaves(v[i], [...path, i]);
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) yield* leaves(v[k], [...path, k]);
}

const FIELD = { title: 'the title', trade: 'the trade', nation: 'the nation', headline: 'the headline', id: 'the code', source: 'the source line', label: 'the label' };
function whereIs(d, path) {
  const [a, b, c] = path;
  if (a === 'lines' && typeof b === 'number') {
    const l = d.lines?.[b], name = typeof l?.label === 'string' ? `"${l.label}"` : `line ${b + 1}`;
    return `${FIELD[c] ?? `the ${c ?? 'line'} field`} of ${c === 'label' ? `line ${b + 1}` : name}`;
  }
  if (a === 'notYet') return 'the "not yet on this card" list';
  if (a === 'method') return 'the method line';
  if (a === 'seal') return `the seal ${b ?? ''}`.trim();
  return FIELD[a] ?? `the ${path.join('.')} field`;
}

/** Whether `html`, read as a reader meets it, holds a second-person or forbidden word: `[{ word, where, text, kind }]`. */
export function lintHtml(html, { forbid = [] } = {}) {
  const hits = [];
  for (const p of textOfHtml(html).split(/(?<=[.:])\s+|\s{2,}/)) {
    for (const h of findSecondPerson(p, forbid)) hits.push({ word: h.word, where: 'the finished card', text: p, kind: h.kind });
  }
  return hits;
}

/**
 * The second-person lint (rulings P7), and the page's own forbidden words (`forbid`, a list or a comma-separated
 * string) read exactly the same way. Reads every string in the data, every string the card draws itself and the text
 * of the finished markup (aria-label and title included). `hits` is `[{ word, where, text, kind }]`; `read` counts
 * the strings looked at, so a test can show the lint really read something.
 * `extraStrings`: `[[where, text], ...]` the caller wants read too (a page's own title, its artwork's words).
 * `html`: the finished markup to read; the element passes the very string it is about to insert. Left out, the
 * card is rendered here from `data` when it is valid.
 */
export function lintIssue(data, { forbid = [], extraStrings = [], html } = {}) {
  const hits = [], seen = new Set();
  const f = parseForbid(forbid);
  let read = 0;
  const look = (where, text) => {
    read++;
    for (const h of findSecondPerson(text, f)) {
      const key = `${h.word}|${where}`;
      if (!seen.has(key)) { seen.add(key); hits.push({ word: h.word, where, text, kind: h.kind }); }
    }
  };
  for (const [path, text] of leaves(data)) look(whereIs(data ?? {}, path), text);
  for (const [where, text] of Object.entries(SAY)) look(`the card's own word "${where}"`, text);
  for (const [where, text] of extraStrings) look(where, text);
  const finished = html ?? (validateIssue(data).ok ? issueHtml(issueModel(data), { demo: true }) : null);
  if (finished != null) {
    for (const p of textOfHtml(finished).split(/(?<=[.:])\s+|\s{2,}/)) look('the finished card', p);
  }
  return { ok: !hits.length, hits, read };
}

/** The one plain line a refused card shows the public. It names no word and no field; those stay in the event and the console. */
export function refusal(lint) {
  return lint.hits.length ? REFUSED : '';
}

/** The sentence for a developer: the first word and where it sits. For the console and the event, never the page. */
export function refusalDetail(lint) {
  const h = lint.hits[0];
  if (!h) return '';
  return h.kind === 'forbidden'
    ? `Card rejected: forbidden word “${h.word}” found in ${h.where}.`
    : `Card rejected: second-person word “${h.word}” found in ${h.where}.`;
}
