// Core: British figures (en-GB). Pure, no DOM, runs in Node.
//
// Pounds, pence, rates and signed changes for the Almanac's issue cards, and the
// number words, behind one import. This is its own file on purpose: intl.core.js
// (shared by data-table, menu, wa-order, event-card and more) does not import it,
// so a page that never writes pounds never loads it. The caller passes the number;
// nothing here reads the machine's locale.

import { formatMoney, groupWestern } from './intl.core.js';
import { moneyToWords } from './intl.words.js';
export { numberToWords, moneyToWords, wordsToNumber } from './intl.words.js';

const num = n => (n == null || n === '' ? NaN : typeof n === 'number' ? n : Number(String(n).trim()));
/** "£1,250", "£12.50", "-£500": pounds grouped in thousands, pence when the amount has them. Same options as rupees(). */
export const pounds = (n, opts) => formatMoney(n, '£', opts);

// Round half away from zero on the digits of the shortest text (1.005 gives 1.01, no float noise).
function fixed(x, dp) {
  const q = String(Math.abs(x));
  if (/e/.test(q)) return Math.abs(x).toFixed(dp);
  const [i, f = ''] = q.split('.'), d = f.padEnd(dp + 1, '0');
  const s = (BigInt(i + d.slice(0, dp)) + (d[dp] >= '5' ? 1n : 0n)).toString().padStart(dp + 1, '0');
  return dp ? s.slice(0, -dp) + '.' + s.slice(-dp) : s;
}
// Absolute value as grouped digits: two decimals at most with the zeros dropped, or exactly `dp`.
function digits(x, dp) {
  const s = dp === undefined ? fixed(x, 2).replace(/\.?0+$/, '') : fixed(x, dp);
  const [i, f] = s.split('.');
  return groupWestern(i) + (f ? '.' + f : '');
}
const MINUS = '−';

/** "198.6p". Pence, up to two decimals unless `dp` is given. '' for anything that is not a finite number. */
export const pence = (n, { dp } = {}) => {
  const t = num(n);
  if (!Number.isFinite(t)) return '';
  const s = digits(t, dp);
  return (t < 0 && /[1-9]/.test(s) ? MINUS : '') + s + 'p';
};

const UNITS = {
  gbp: [],
  pence: [v => v + 'p', v => v + (v === '1' ? ' penny' : ' pence')],
  ppl: [v => v + 'p/l', v => (v === '1' ? '1 penny a litre' : v + ' pence a litre')],
  pct: [v => v + '%', v => v + ' per cent'],
  pt: [v => v + ' pt', v => v + (v === '1' ? ' point' : ' points')],
  index: [v => v, v => v],
};

/**
 * One figure as `{ text, spoken }`. Units: 'gbp' (£), 'pence' (p), 'ppl' (pence per litre,
 * "198.58p/l", spoken "198.58 pence a litre"), 'pct' ("6.63%", "6.63 per cent"), 'pt' (percentage
 * points, "0.4 pt", "0.4 points"), 'index' ("112.4"). Up to two decimals, trailing zeros dropped,
 * unless `dp` fixes the count (a column of figures wants dp). A negative takes a real minus sign
 * (U+2212), except 'gbp', which mirrors pounds(). Bad input or an unknown unit gives empty strings.
 * @param {number|string} value
 * @param {'gbp'|'pence'|'ppl'|'pct'|'pt'|'index'} unit
 * @param {{ dp?: number }} [opts]
 */
export function figure(value, unit, { dp } = {}) {
  const none = { text: '', spoken: '' }, t = num(value);
  if (!Number.isFinite(t) || !(unit in UNITS)) return none;
  if (unit === 'gbp') {
    // round once, to the pence (or the pound when dp is 0) shown, and let the text and the words both come from that one amount
    const r = (t < 0 ? -1 : 1) * Number(fixed(t, dp === 0 ? 0 : 2));
    const text = pounds(r, dp === undefined ? undefined : { paise: dp > 0 });
    return text ? { text, spoken: moneyToWords(r, 'GBP') } : none;
  }
  const v = digits(t, dp);
  const neg = t < 0 && /[1-9]/.test(v) ? MINUS : '';
  const [a, b] = UNITS[unit];
  return { text: neg + a(v), spoken: (neg ? 'minus ' : '') + b(v) };
}

/**
 * A signed change for people and screen readers: `{ arrow, sign, text, words }`.
 * +3.2 pct gives "▲", "+", "+3.2%", "up 3.2 per cent"; -0.4 pt gives "▼", "−", "−0.4 pt", "down 0.4 points".
 * The arrow and the sign always agree. A change that rounds to nothing is no change: no arrow,
 * no sign, words "no change". There is no colour or tone in the result, on purpose; a fall is
 * not bad and a rise is not good until the page that knows the subject says so.
 */
export function change(delta, unit, { dp } = {}) {
  const t = num(delta), f = Number.isFinite(t) ? figure(Math.abs(t), unit, { dp }) : null;
  if (!f || !f.text) return { arrow: '', sign: '', text: '', words: '' };
  if (!/[1-9]/.test(f.text)) {
    const z = figure(0, unit, { dp });
    return { arrow: '', sign: '', text: z.text, words: 'no change' };
  }
  const up = t > 0;
  return { arrow: up ? '▲' : '▼', sign: up ? '+' : MINUS, text: (up ? '+' : MINUS) + f.text, words: (up ? 'up ' : 'down ') + f.spoken };
}

