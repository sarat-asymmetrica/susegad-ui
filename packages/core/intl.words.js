// Core: British number words. Pure, no DOM, runs in Node.
//
//   numberToWords(315)            "three hundred and fifteen"
//   numberToWords(1005)           "one thousand and five"
//   numberToWords(12.5)           "twelve point five"        (digits after the point are read one by one)
//   moneyToWords(12.5, 'GBP')     "twelve pounds and fifty pence"
//   wordsToNumber('a hundred')    100
//   wordsToNumber('nineteen ninety')  null                   (a year is not a quantity; no guessing)
//
// The "and" is British: it sits before the last two digits when something larger
// came before them (a hundred and one, a thousand and five). Reading is tolerant of
// case, hyphens, commas and the "and"; it is strict about the grammar, so a phrase it
// cannot read whole gives null, never a best guess.

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
const LIMIT = 1e12;

const below100 = n => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''));
const below1000 = (n, joinAnd) => {
  const h = Math.floor(n / 100), r = n % 100;
  if (!h) return below100(r);
  return ONES[h] + ' hundred' + (r ? (joinAnd ? ' and ' : ' ') + below100(r) : '');
};

function wholeWords(n) {
  if (n === 0) return 'zero';
  const out = [];
  let rest = n;
  for (const [size, name] of SCALES) {
    const g = Math.floor(rest / size);
    if (g) out.push(below1000(g, true) + ' ' + name);
    rest -= g * size;
  }
  if (rest) out.push((out.length && rest < 100 ? 'and ' : '') + below1000(rest, true));
  return out.join(' ');
}

/** Number to British words. Fractions read digit by digit ("twelve point five"); a negative starts "minus". Not finite, or a trillion and over, gives ''. Only 'en-GB' is written. */
export function numberToWords(n, locale = 'en-GB') {
  if (locale !== 'en-GB' || n == null || n === '') return '';
  const t = typeof n === 'number' ? n : Number(String(n).trim());
  if (!Number.isFinite(t) || Math.abs(t) >= LIMIT) return '';
  const text = String(Math.abs(t));
  if (/e/.test(text)) return '';
  const [int, frac] = text.split('.');
  const body = wholeWords(Number(int)) + (frac ? ' point ' + [...frac].map(d => ONES[d]).join(' ') : '');
  return (t < 0 && Number(text) ? 'minus ' : '') + body;
}

/**
 * Pence, as an integer, from a non-negative amount in pounds: round half up on the digits of the shortest text of the
 * number (1.005 is 101p, 0.145 is 15p), never on the float, so the words say what the text shows (intl.gb.js rounds the same way).
 */
export function minorUnits(x) {
  const q = String(x);
  if (q.includes('e')) return Math.round(x * 100);
  const [i, f = ''] = q.split('.'), d = (f + '000').slice(0, 3);
  return Number(i + d.slice(0, 2)) + (d[2] >= '5' ? 1 : 0);
}

/** Money to words, pounds then pence: "twelve pounds and fifty pence", "one pound", "fifty pence", "one penny". Only 'GBP'; anything else gives ''. */
export function moneyToWords(n, currency = 'GBP') {
  if (String(currency).toUpperCase() !== 'GBP' || n == null || n === '') return '';
  const t = typeof n === 'number' ? n : Number(String(n).trim());
  if (!Number.isFinite(t) || Math.abs(t) >= LIMIT) return '';
  const minor = minorUnits(Math.abs(t)), p = Math.floor(minor / 100), c = minor % 100;
  const pounds = p ? wholeWords(p) + (p === 1 ? ' pound' : ' pounds') : '';
  const pennies = c ? wholeWords(c) + (c === 1 ? ' penny' : ' pence') : '';
  const body = pounds && pennies ? `${pounds} and ${pennies}` : pounds || pennies || 'zero pounds';
  return (t < 0 && minor ? 'minus ' : '') + body;
}

const WORD = new Map([...ONES.map((w, i) => [w, i]), ...TENS.map((w, i) => [w, i * 10]).filter(([w]) => w), ['nought', 0]]);
// punctuation around a spoken phrase, by code point so no escape can be mangled: quotes, sentence stops, and the dashes (hyphen, non-breaking hyphen, en dash, minus sign)
const chars = codes => String.fromCharCode(...codes);
const QUOTES = chars([0x22, 0x27, 0x201c, 0x201d, 0x2018, 0x2019]);
const STOPS = chars([0x2e, 0x2c, 0x3b, 0x3a, 0x21, 0x3f]);
const DASHES = chars([0x2d, 0x2011, 0x2013, 0x2212]);
const isLetter = c => c !== undefined && c >= 'a' && c <= 'z';
const BIG = new Map(SCALES.map(([size, name]) => [name, size]));

function readWhole(tokens) {
  let total = 0, g = 0, small = 0, hundred = false, tall = false, last = Infinity, any = false;
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    if (w === 'a' && (tokens[i + 1] === 'hundred' || BIG.has(tokens[i + 1])) && !any) { g = 1; small = 1; any = true; continue; }
    if (w === 'hundred') {
      // "three hundred", and the spoken "fifteen hundred" (1500) or "twenty-five hundred": a lone group of 1 to 99, with nothing before it
      if (hundred || !g || g > 99 || small !== g || (g > 9 && (total || last !== Infinity))) return null;
      if (g > 9) tall = true;
      g *= 100; small = 0; hundred = true; continue;
    }
    if (BIG.has(w)) {
      const size = BIG.get(w);
      if (!g || size >= last || tall) return null;
      total += g * size; last = size; g = 0; small = 0; hundred = false; continue;
    }
    if (!WORD.has(w)) return null;
    const v = WORD.get(w);
    any = true;
    if (v === 0) { if (tokens.length !== 1) return null; return 0; }
    if (v >= 10) { if (small) return null; g += v; small = v; }
    else { if (small && !(small >= 20 && small % 10 === 0)) return null; g += v; small += v; }
  }
  return any ? total + g : null;
}

/** British words to a number, or null when the whole phrase cannot be read. Tolerant of case, hyphens, commas and "and"; strict about grammar ("nineteen ninety" is null, not 109). */
export function wordsToNumber(text, locale = 'en-GB') {
  if (locale !== 'en-GB' || typeof text !== 'string') return null;
  let s = text.toLowerCase().trim();
  // a sentence's own punctuation: quotes around it, and a stop, comma, colon or mark at the end
  while (s && (QUOTES.includes(s[0]))) s = s.slice(1).trim();
  while (s && (QUOTES.includes(s[s.length - 1]) || STOPS.includes(s[s.length - 1]))) s = s.slice(0, -1).trim();
  // a typed minus at the front is a minus
  let neg = false;
  if (s && DASHES.includes(s[0]) && !DASHES.includes(s.slice(1).trim()[0] ?? '-')) { neg = true; s = s.slice(1).trim(); }
  // between two letters a hyphen is a space; a comma is a space; any other dash is not a number word
  let flat = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === ',' || ch.trim() === '') flat += ' ';
    else if (DASHES.includes(ch)) {
      if (!isLetter(s[i - 1]) || !isLetter(s[i + 1])) return null;
      flat += ' ';
    } else flat += ch;
  }
  const raw = flat.split(' ').filter(w => w.trim());
  // "and" is welcome between words, never at either end
  if (raw[0] === 'and' || raw[raw.length - 1] === 'and') return null;
  const tokens = raw.filter(w => w !== 'and');
  if (tokens[0] === 'minus' || tokens[0] === 'negative') { if (neg) return null; neg = true; tokens.shift(); }
  const p = tokens.indexOf('point');
  const head = p < 0 ? tokens : tokens.slice(0, p);
  if (!head.length) return null;
  const whole = readWhole(head);
  if (whole === null) return null;
  let value = whole;
  if (p >= 0) {
    const digits = tokens.slice(p + 1);
    if (!digits.length || digits.some(d => !WORD.has(d) || WORD.get(d) > 9)) return null;
    value = Number(whole + '.' + digits.map(d => WORD.get(d)).join(''));
  }
  return neg ? (value === 0 ? 0 : -value) : value;
}
