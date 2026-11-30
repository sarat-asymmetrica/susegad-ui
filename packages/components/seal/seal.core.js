// The pure core of <sg-seal>: a date-stamp ring as an SVG string, from
// { name, date, number, hash }. No DOM, no clock, no randomness beyond the
// seed: the same input makes byte-identical SVG, and it runs in Node.
//
//   sealSvg({ name, date, number, hash }, { register, seed, ink, paper })  → '<svg …>'
//   sealModel(input)                                                       → the measured layout (what the tests read)
//   toIcon({ size, maskable, …fields })                                    → an icon-sized '<svg …>'
//
// Layout is by measurement. Text sits on circular paths, so it can only be as
// long as its arc. Each string is measured with a width table (em units, a
// Times-like serif, bold allowed for), then fitted: the name tightens its
// letter-spacing, then steps down a size, then is cut with an ellipsis (the
// full name stays in <title> and aria-label). The measured width goes into
// `textLength`, so a different installed serif is stretched or squeezed to the
// planned arc instead of running off the end of the path.
//
// Laterite on cream. The raw laterite pigment is 4.17:1 on cream, below AA, so
// the ink is the token step made for text (`accent-text`, 5.11:1).

import { parseWhen, wall, IST } from '../../core/intl.core.js';

// The token values, copied so the icon (which has no stylesheet) and the Node core need no token tables;
// seal.test.js fails if they drift from tokens.js.
export const INK = '#A3482C'; // susegad light accent-text, laterite as text
export const PAPER = '#F1EDE4'; // susegad light paper: handmade cream
export const LATERITE = '#B3563A'; // the raw pigment, kept only so the test can show it misses AA

const FONT = "'Times New Roman','Liberation Serif',Times,'Noto Serif Devanagari','Nirmala UI','Noto Serif Kannada',serif";
const BOLD = 1.06; // bold serif capitals run about 6% wider than the regular table
const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ── measurement ──────────────────────────────────────────────────────────

// Advance widths in em (Times New Roman, units per 1000).
const W = {};
const put = (chars, w) => { for (const c of chars) W[c] = w; };
put(' ', 0.25); put('0123456789', 0.5);
Object.assign(W, { A: .722, B: .667, C: .667, D: .722, E: .611, F: .556, G: .722, H: .722, I: .333, J: .389, K: .722, L: .611, M: .889, N: .722, O: .722, P: .556, Q: .722, R: .667, S: .556, T: .611, U: .722, V: .722, W: .944, X: .722, Y: .722, Z: .611 });
Object.assign(W, { a: .444, b: .5, c: .444, d: .5, e: .444, f: .333, g: .5, h: .5, i: .278, j: .278, k: .5, l: .278, m: .778, n: .5, o: .5, p: .5, q: .5, r: .333, s: .389, t: .278, u: .5, v: .5, w: .722, x: .5, y: .5, z: .444 });
Object.assign(W, { '.': .25, ',': .25, '-': .333, '\'': .18, '’': .333, '&': .778, '(': .333, ')': .333, ':': .278, '·': .25, '…': 1, '/': .278, '№': 1 });

/** Width of `text` at `size`, no tracking. Latin from the table; other scripts 0.7 em a letter, marks (vowel signs) nothing. */
export function textWidth(text, size) {
  let em = 0;
  for (const ch of String(text)) em += W[ch] ?? (/\p{M}/u.test(ch) ? 0 : ch.codePointAt(0) > 0x24f ? 0.7 : 0.6);
  return em * size;
}

const isLatin = s => !/[^\u0000-ɏ -⁯·№]/.test(s);

// ── input ────────────────────────────────────────────────────────────────

/** The longest a name and a number may be, in characters: more is cut at this length, with an ellipsis. */
export const MAX_NAME = 120, MAX_NUMBER = 40;

const clean = (s, what, max = Infinity) => {
  if (s == null || typeof s === 'object' && !(s instanceof String)) throw new TypeError(`seal: ${what} is required`);
  // eslint-disable-next-line no-control-regex
  let t = String(s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) throw new TypeError(`seal: ${what} is required`);
  // cut by code point before anything measures it: a million characters must cost no more than a hundred and twenty
  if (t.length > max) { const cps = Array.from(t.length > max * 4 ? t.slice(0, max * 4) : t); if (cps.length > max) t = cps.slice(0, max - 1).join('').trimEnd() + '…'; }
  return t;
};

/** "a1b2·c3d4": the first 8 hex characters of a hash, lower case, grouped 4·4. */
export function shortHash(hash) {
  const t = clean(hash, 'hash').replace(/^[A-Za-z][\w-]*:/, '');
  if (!/^[0-9a-f]{8}/i.test(t)) throw new TypeError('seal: hash needs at least 8 hex characters');
  const h = t.slice(0, 8).toLowerCase();
  return `${h.slice(0, 4)}·${h.slice(4)}`;
}

const YEARS = [1900, 2999];
const yearError = y => new TypeError(`seal: the year ${y} is outside ${YEARS[0]} to ${YEARS[1]}`);

function ymd(date, zone) {
  // bare numbers are ambiguous: 20261202 may be YYYYMMDD or epoch milliseconds, and 0 is 1970
  if (typeof date === 'number') throw new TypeError('seal: date needs an ISO date (2026-12-02), a date-time or a Date, not a number');
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    const [y, m, d] = date.trim().split('-').map(Number);
    const back = new Date(Date.UTC(y, m - 1, d));
    if (back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) throw new TypeError(`seal: ${date} is not a calendar day`);
    if (y < YEARS[0] || y > YEARS[1]) throw yearError(y);
    return { y, m, d };
  }
  const at = date instanceof Date ? date.getTime() : typeof date === 'string' ? parseWhen(date, zone) : date;
  const w = Number.isFinite(at) ? wall(at, zone) : null;
  if (w && (w.y < YEARS[0] || w.y > YEARS[1])) throw yearError(w.y);
  if (!w) throw new TypeError('seal: date needs an ISO date, a date-time or a Date');
  return w;
}

/** Format date as spoken English day-month-year, e.g. "2 December 2026". */
export function dateWords(date, zone = IST) {
  const { y, m, d } = ymd(date, zone);
  return `${d} ${MONTH_LONG[m - 1]} ${y}`;
}

// ── layout ───────────────────────────────────────────────────────────────

const NAME_SIZES = [17, 15, 13, 11.5, 10, 9];
const NAME_R = 68, NAME_HALF = 110; // baseline radius; degrees either side of the top
const NAME_ARC = Math.round(NAME_R * 2 * NAME_HALF * Math.PI / 180 * 100) / 100;
const HASH_R = 79, HASH_SIZE = 11, HASH_TRACK = 0.14;
const DATE_SIZES = [18, 16, 14, 12], NUM_SIZES = [13, 11.5, 10, 9];
const DATE_Y = 103, NUM_Y = 129, RULE_Y = 112, ROSETTE_Y = 73, R_IN = 56;
const room = (y, margin = 5) => 2 * (Math.sqrt(R_IN * R_IN - (y - 100) * (y - 100)) - margin);
const n2 = x => Math.round(x * 100) / 100;

function fitName(full) {
  const text = full.toUpperCase();
  const latin = isLatin(text);
  const gaps = Math.max(1, [...text].length - 1);
  const trackMax = latin ? 0.14 : 0;
  for (const size of latin ? NAME_SIZES : NAME_SIZES.filter(z => z <= 13)) { // Indic letters stand taller than Latin capitals: keep them clear of the outer rule
    const floor = latin ? (size === 9 ? -0.02 : 0) : 0;
    const nat = textWidth(text, size) * BOLD;
    const track = Math.min(trackMax, (NAME_ARC - nat) / (gaps * size));
    if (track >= floor) return { latin, text, size, tracking: n2(Math.max(track, floor)), width: n2(nat + Math.max(track, floor) * gaps * size), arc: NAME_ARC, truncated: false, full };
  }
  const size = 9, tracking = latin ? -0.02 : 0;
  const chars = [...text];
  while (chars.length > 1) {
    chars.pop();
    const t = chars.join('').trimEnd() + '…';
    const w = textWidth(t, size) * BOLD + tracking * (chars.length) * size;
    if (w <= NAME_ARC) return { latin, text: t, size, tracking, width: n2(w), arc: NAME_ARC, truncated: true, full };
  }
  return { latin, text: '…', size, tracking, width: n2(textWidth('…', size)), arc: NAME_ARC, truncated: true, full };
}

function fitLine(raw, sizes, y, tracking, bold = 1) {
  const r = room(y);
  const chars = [...raw];
  for (const size of sizes) {
    const w = (textWidth(raw, size) + tracking * size * (chars.length - 1)) * bold;
    if (w <= r) return { latin: isLatin(raw), text: raw, size, tracking, width: n2(w), room: n2(r), y, truncated: false };
  }
  const size = sizes.at(-1);
  while (chars.length > 1) {
    chars.pop();
    const t = chars.join('').trimEnd() + '…';
    const w = (textWidth(t, size) + tracking * size * chars.length) * bold;
    if (w <= r) return { latin: isLatin(raw), text: t, size, tracking, width: n2(w), room: n2(r), y, truncated: true };
  }
  return { latin: isLatin(raw), text: '…', size, tracking, width: n2(textWidth('…', size)), room: n2(r), y, truncated: true };
}

const ZERO_WIDTH = /[\u200b-\u200d\u2060\ufeff]/g;
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function checkForbid(name, forbid) {
  const list = (typeof forbid === 'string' ? forbid.split(',') : Array.isArray(forbid) ? forbid : [])
    .map(w => String(w ?? '').replace(ZERO_WIDTH, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!list.length) return;
  const cleanName = name.replace(ZERO_WIDTH, '');
  const re = new RegExp(`(?<![\\p{L}\\p{N}_])(${list.map(w => escRe(w).replace(/ /g, '\\s+')).join('|')})(?![\\p{L}\\p{N}_])`, 'iu');
  const m = re.exec(cleanName);
  if (m) throw new TypeError(`seal: name contains forbidden word "${m[1]}"`);
}

/** Everything measured, nothing drawn: what the tests read and the drawing follows. */
export function sealModel(input, { zone = IST, forbid = [] } = {}) {
  const name = clean(input?.name, 'name', MAX_NAME), number = clean(input?.number, 'number', MAX_NUMBER);
  checkForbid(name, forbid);
  const short = shortHash(input?.hash);
  const date = ymd(input?.date, zone);
  const dateText = `${date.d} ${MONTH_SHORT[date.m - 1]} ${date.y}`;
  const hashW = textWidth(short, HASH_SIZE) + HASH_TRACK * HASH_SIZE * (short.length - 1);
  return {
    dateText,
    name: fitName(name),
    date: fitLine(dateText, DATE_SIZES, DATE_Y, 0.06, BOLD),
    number: fitLine(`No. ${number}`, NUM_SIZES, NUM_Y, 0.04),
    hash: { text: short, size: HASH_SIZE, tracking: HASH_TRACK, width: n2(hashW) },
    label: `Seal: ${name}, sealed ${dateWords(input.date, zone)}, number ${number}, check code ${short.replace('·', ' ')}`,
    key: `${name}|${dateText}|${number}|${short}`,
  };
}

// ── text safety ──────────────────────────────────────────────────────────

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' };
const esc = s => String(s).replace(/[&<>"']/g, c => ESC[c]);
const colour = (c, what) => {
  if (!/^[#\w(),.%\s-]+$/.test(c)) throw new TypeError(`seal: ${what} is not a plain colour`);
  return c;
};

// ── seeded ink (warm, playful) ───────────────────────────────────────────

const fnv = s => { let h = 0x811c9dc5; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; };
const rng = seed => { let a = fnv(seed); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

function inkMask(seed, id, amount) {
  const r = rng(`${seed}|ink`);
  const bits = [];
  const specks = Math.round(150 * amount);
  for (let i = 0; i < specks; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 93;
    bits.push(`<ellipse cx="${n2(100 + d * Math.cos(a))}" cy="${n2(100 + d * Math.sin(a))}" rx="${n2(0.35 + r() * 1.0)}" ry="${n2(0.35 + r() * 0.9)}" fill="#000"/>`);
  }
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 80;
    bits.push(`<circle cx="${n2(100 + d * Math.cos(a))}" cy="${n2(100 + d * Math.sin(a))}" r="${n2(4 + r() * 6)}" fill="#000" fill-opacity="${n2(0.22 + r() * 0.2)}"/>`);
  }
  return `<mask id="${id}-ink" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><rect width="200" height="200" fill="#fff"/>${bits.join('')}</mask>`;
}

// ── drawing ──────────────────────────────────────────────────────────────

const pt = (deg, r) => [n2(100 + r * Math.sin(deg * Math.PI / 180)), n2(100 - r * Math.cos(deg * Math.PI / 180))];

function rosette(cx, cy, r, rin, n = 8) {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n, rr = i % 2 ? rin : r;
    p.push(`${n2(cx + rr * Math.sin(a))} ${n2(cy - rr * Math.cos(a))}`);
  }
  return `M${p.join('L')}Z`;
}

function diamond(cx, cy, r) {
  return `M${cx} ${n2(cy - r)}L${n2(cx + r)} ${cy}L${cx} ${n2(cy + r)}L${n2(cx - r)} ${cy}Z`;
}

/** The ring's drawing in a 200 x 200 box (no <svg> wrapper), plus the defs it needs. */
function body(m, { register, seed, ink, paper, id, backing }) {
  const warm = register === 'warm' || register === 'playful';
  const heavy = register === 'playful';
  const [nx1, ny1] = pt(-NAME_HALF, NAME_R), [nx2, ny2] = pt(NAME_HALF, NAME_R);
  const [hx1, hy1] = pt(230, HASH_R), [hx2, hy2] = pt(130, HASH_R);
  const hashArc = HASH_R * 100 * Math.PI / 180;
  const sep = pt(134, 72), sep2 = pt(-134, 72);
  const st = `fill:${ink}`;
  // Latin is fitted to its measured length. Other scripts flow at their natural spacing, centred by the path: stretching would pull conjuncts apart.
  const tp = (pid, off, w, t, size, weight, latin = true) => latin
    ? `<text style="${st}" font-size="${size}" font-weight="${weight}"><textPath href="#${id}-${pid}" startOffset="${n2(off)}" textLength="${n2(w)}" lengthAdjust="spacing">${esc(t)}</textPath></text>`
    : `<text text-anchor="middle" style="${st}" font-size="${size}" font-weight="${weight}"><textPath href="#${id}-${pid}" startOffset="50%">${esc(t)}</textPath></text>`;
  const nameArc = n2(NAME_R * 2 * NAME_HALF * Math.PI / 180);
  const lineAt = (l, weight) => `<text x="100" y="${l.y}" text-anchor="middle" style="${st}" font-size="${l.size}" font-weight="${weight}"${l.latin ? ` textLength="${l.width}" lengthAdjust="spacing"` : ''}>${esc(l.text)}</text>`;
  const defs = [
    `<path id="${id}-n" d="M${nx1} ${ny1}A${NAME_R} ${NAME_R} 0 1 1 ${nx2} ${ny2}" fill="none"/>`,
    `<path id="${id}-h" d="M${hx1} ${hy1}A${HASH_R} ${HASH_R} 0 0 0 ${hx2} ${hy2}" fill="none"/>`,
    warm ? inkMask(seed, id, heavy ? 1.5 : 1) : '',
  ].join('');
  const ring = `stroke:${ink};fill:none`;
  const parts = [
    backing ? `<circle cx="100" cy="100" r="94" style="fill:${paper}"/>` : '',
    `<circle cx="100" cy="100" r="${heavy ? 93.5 : 94}" style="${ring}" stroke-width="${heavy ? 3.4 : 2.6}"/>`,
    `<circle cx="100" cy="100" r="88.5" style="${ring}" stroke-width="0.9"/>`,
    `<circle cx="100" cy="100" r="${R_IN}" style="${ring}" stroke-width="0.9"/>`,
    tp('n', (nameArc - m.name.width) / 2, m.name.width, m.name.text, m.name.size, 700, m.name.latin),
    tp('h', (hashArc - m.hash.width) / 2, m.hash.width, m.hash.text, m.hash.size, 500),
    `<path d="${diamond(sep[0], sep[1], 2.6)}" style="fill:${ink}"/>`,
    `<path d="${diamond(sep2[0], sep2[1], 2.6)}" style="fill:${ink}"/>`,
    `<path data-part="rosette" d="${rosette(100, ROSETTE_Y, 6.2, 2.5)}" style="fill:${ink}"/>`,
    lineAt(m.date, 700),
    `<path d="M72 ${RULE_Y}H128" style="stroke:${ink};fill:none" stroke-width="0.9"/>`,
    lineAt(m.number, 600),
  ].filter(Boolean).join('');
  let g = `<g font-family="${FONT}"${warm ? ` mask="url(#${id}-ink)"` : ''}>${parts}</g>`;
  if (heavy) {
    const r = rng(`${seed}|tilt`);
    const deg = n2((2.5 + r() * 2) * (r() < 0.5 ? -1 : 1));
    g = `<g transform="rotate(${deg} 100 100)">${g}</g>`;
  }
  return { defs, g };
}

const idFor = (m, seed) => `sgs-${fnv(`${seed ?? m.key}|id`).toString(36)}`;

/**
 * The seal as an SVG string, 200 x 200 viewBox, `role="img"` with the words as its name.
 * @param {{ name: string, date: string|Date, number: string, hash: string }} input
 * @param {{ register?: 'quiet'|'warm'|'playful', seed?: string, ink?: string, paper?: string, idPrefix?: string, zone?: string }} [opts]
 */
export function sealSvg(input, { register = 'quiet', seed, ink = INK, paper = PAPER, idPrefix, zone, forbid } = {}) {
  const m = sealModel(input, { zone, forbid });
  const s = seed ?? m.key;
  // an id and a url(#id) must be plain: word characters and hyphens only, or the derived one
  const id = String(idPrefix ?? '').replace(/[^\w-]/g, '') || idFor(m, seed);
  const { defs, g } = body(m, { register, seed: s, ink: colour(ink, 'ink'), paper: colour(paper, 'paper'), id });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="${esc(m.label)}"><title>${esc(m.label)}</title><defs>${defs}</defs>${g}</svg>`;
}

const ICON_FIELDS = { name: 'Sealed', date: '2026-01-01', number: '0001', hash: '5e5e9ad05e5e9ad0' };

/**
 * An icon of the seal at `size` px. Fields default to a neutral seal; the consumer passes its own.
 * The ordinary icon is the ring on a cream disc with transparent corners. The maskable icon is a solid
 * cream square to the edges, with the ring inside the 80% safe circle, so any mask a launcher cuts keeps it whole.
 */
export function toIcon({ size = 512, maskable = false, register = 'quiet', seed, ink = INK, paper = PAPER, ...fields } = {}) {
  if (!Number.isFinite(size) || size <= 0) throw new RangeError('seal: icon size must be a positive number');
  const m = sealModel({ ...ICON_FIELDS, ...fields });
  const s = seed ?? m.key, id = idFor(m, seed);
  const { defs, g } = body(m, { register, seed: s, ink: colour(ink, 'ink'), paper: colour(paper, 'paper'), id, backing: true });
  const OUTER = 95.3; // the outer rule's outside edge in the 200 box
  const reach = maskable ? 0.4 * size * 0.985 : 0.5 * size * 0.97;
  const k = reach / OUTER, c = size / 2;
  const bg = maskable ? `<rect x="0" y="0" width="${size}" height="${size}" fill="${paper}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(m.label)}" data-reach="${n2(reach)}"><title>${esc(m.label)}</title><defs>${defs}</defs>${bg}<g transform="translate(${n2(c)} ${n2(c)}) scale(${n2(k * 1000) / 1000}) translate(-100 -100)">${g}</g></svg>`;
}
