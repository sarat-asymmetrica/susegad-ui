import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rupees } from './intl.core.js';
import { pounds, pence, figure, change, numberToWords, moneyToWords, wordsToNumber } from './intl.gb.js';

test('intl.core.js does not import the British files, so Indian consumers load nothing extra', () => {
  const src = readFileSync(new URL('./intl.core.js', import.meta.url), 'utf8');
  assert.ok(src.length > 0);
  assert.equal(importsBritish(src), false);
  assert.doesNotMatch(src, /import\s*\(/, 'no dynamic import either');
  const gb = readFileSync(new URL('./intl.gb.js', import.meta.url), 'utf8');
  assert.match(gb, /from '\.\/intl\.core\.js'/, 'the control: the check can see an import when there is one');
});

const MINUS = '−';

test('pounds group in thousands and show pence only when there are some', () => {
  assert.equal(pounds(1250), '£1,250');
  assert.equal(pounds(12.5), '£12.50');
  assert.equal(pounds(-500), '-£500');
  assert.equal(pounds(1234567.89), '£1,234,567.89');
  assert.equal(pounds(1250, { paise: true }), '£1,250.00');
  assert.equal(pounds(0), '£0');
  for (const bad of [NaN, Infinity, null, undefined, '', 'soon']) assert.equal(pounds(bad), '', String(bad));
  assert.equal(rupees(125000), '₹1,25,000', 'the rupee is untouched');
});

test('pence', () => {
  assert.equal(pence(198.6), '198.6p');
  assert.equal(pence(198.58), '198.58p');
  assert.equal(pence(200), '200p');
  assert.equal(pence(0.1 + 0.2), '0.3p', 'no float noise');
  assert.equal(pence(1250), '1,250p');
  assert.equal(pence(-4.5), MINUS + '4.5p');
  assert.equal(pence(198.6, { dp: 2 }), '198.60p');
  for (const bad of [NaN, null, 'x']) assert.equal(pence(bad), '');
});

test('figures carry their unit and a spoken form', () => {
  assert.deepEqual(figure(198.58, 'ppl'), { text: '198.58p/l', spoken: '198.58 pence a litre' });
  assert.deepEqual(figure(6.63, 'pct'), { text: '6.63%', spoken: '6.63 per cent' });
  assert.deepEqual(figure(0.4, 'pt'), { text: '0.4 pt', spoken: '0.4 points' });
  assert.deepEqual(figure(1, 'pt'), { text: '1 pt', spoken: '1 point' });
  assert.deepEqual(figure(112.4, 'index'), { text: '112.4', spoken: '112.4' });
  assert.deepEqual(figure(1234.5, 'index'), { text: '1,234.5', spoken: '1,234.5' });
  assert.deepEqual(figure(12.5, 'gbp'), { text: '£12.50', spoken: 'twelve pounds and fifty pence' });
  assert.equal(figure(6.6, 'pct', { dp: 2 }).text, '6.60%', 'dp fixes the decimals for a column');
  assert.equal(figure(6.636, 'pct', { dp: 1 }).text, '6.6%');
  assert.equal(figure(1.005, 'pct', { dp: 2 }).text, '1.01%', 'half up on the shortest digits');
  assert.equal(figure(-0.4, 'pt').text, MINUS + '0.4 pt');
  assert.equal(figure(-0.4, 'pt').spoken, 'minus 0.4 points');
  assert.equal(figure(-0.001, 'pct').text, '0%', 'a negative that rounds to nothing has no sign');
  for (const bad of [NaN, null, 'soon']) assert.deepEqual(figure(bad, 'pct'), { text: '', spoken: '' });
  assert.deepEqual(figure(1, 'furlongs'), { text: '', spoken: '' });
});

test('change: arrow, sign, text and words; no colour in the result', () => {
  assert.deepEqual(change(3.2, 'pct'), { arrow: '▲', sign: '+', text: '+3.2%', words: 'up 3.2 per cent' });
  assert.deepEqual(change(-0.4, 'pt'), { arrow: '▼', sign: MINUS, text: MINUS + '0.4 pt', words: 'down 0.4 points' });
  assert.deepEqual(change(1.2, 'ppl'), { arrow: '▲', sign: '+', text: '+1.2p/l', words: 'up 1.2 pence a litre' });
  assert.equal(change(-12.5, 'gbp').text, MINUS + '£12.50');
  assert.equal(change(-12.5, 'gbp').words, 'down twelve pounds and fifty pence');
  assert.deepEqual(change(0, 'pt'), { arrow: '', sign: '', text: '0 pt', words: 'no change' });
  assert.equal(change(0.001, 'pct').words, 'no change', 'a change that rounds to nothing is no change');
  assert.equal(change(-0.001, 'pct').arrow, '');
  assert.deepEqual(change(NaN, 'pct'), { arrow: '', sign: '', text: '', words: '' });
  assert.deepEqual(Object.keys(change(1, 'pct')).sort(), ['arrow', 'sign', 'text', 'words'], 'no colour, no tone');
});

// a small seeded generator, so a failure names its inputs
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('property: the arrow and the sign always agree', () => {
  const r = rng(20261108), units = ['gbp', 'pence', 'ppl', 'pct', 'pt', 'index'];
  for (let i = 0; i < 4000; i++) {
    const d = (r() - 0.5) * 10 ** Math.floor(r() * 7 - 3), unit = units[i % 6], dp = i % 3 === 0 ? undefined : i % 4;
    const c = change(d, unit, { dp });
    const ok = (c.arrow === '▲' && c.sign === '+' && c.text.startsWith('+') && c.words.startsWith('up '))
      || (c.arrow === '▼' && c.sign === MINUS && c.text.startsWith(MINUS) && c.words.startsWith('down '))
      || (c.arrow === '' && c.sign === '' && c.words === 'no change' && !/^[+−-]/.test(c.text));
    assert.ok(ok, `${d} ${unit} dp=${dp}: ${JSON.stringify(c)}`);
    if (c.arrow) assert.equal(c.arrow === '▲', d > 0, `direction of ${d}`);
  }
});

test('numberToWords, the British way', () => {
  const cases = [[0, 'zero'], [7, 'seven'], [13, 'thirteen'], [21, 'twenty-one'], [100, 'one hundred'], [101, 'one hundred and one'], [315, 'three hundred and fifteen'],
    [1000, 'one thousand'], [1005, 'one thousand and five'], [1100, 'one thousand one hundred'], [12345, 'twelve thousand three hundred and forty-five'],
    [100000, 'one hundred thousand'], [1000000, 'one million'], [1000050, 'one million and fifty'], [-7, 'minus seven'], [12.5, 'twelve point five'],
    [0.05, 'zero point zero five'], [999999, 'nine hundred and ninety-nine thousand nine hundred and ninety-nine']];
  for (const [n, want] of cases) assert.equal(numberToWords(n, 'en-GB'), want, String(n));
  for (const bad of [NaN, Infinity, null, '', 'soon', 1e12, 1e21]) assert.equal(numberToWords(bad), '', String(bad));
  assert.equal(numberToWords(5, 'fr-FR'), '', 'only en-GB is written');
});

test('moneyToWords says pounds and pence in full', () => {
  assert.equal(moneyToWords(12.5, 'GBP'), 'twelve pounds and fifty pence');
  assert.equal(moneyToWords(1, 'GBP'), 'one pound');
  assert.equal(moneyToWords(0.5, 'GBP'), 'fifty pence');
  assert.equal(moneyToWords(0.01, 'GBP'), 'one penny');
  assert.equal(moneyToWords(315, 'GBP'), 'three hundred and fifteen pounds');
  assert.equal(moneyToWords(-2, 'GBP'), 'minus two pounds');
  assert.equal(moneyToWords(0, 'GBP'), 'zero pounds');
  assert.equal(moneyToWords(5, 'USD'), '');
  assert.equal(moneyToWords(NaN, 'GBP'), '');
});

test('wordsToNumber reads what numberToWords writes, and a little more', () => {
  const cases = [['three hundred and fifteen', 315], ['Three Hundred AND Fifteen', 315], ['a hundred', 100], ['a thousand and five', 1005], ['twelve point five', 12.5],
    ['twenty-one', 21], ['twenty one', 21], ['one thousand, two hundred and five', 1205], ['minus seven', -7], ['negative seven', -7], ['one million', 1e6],
    ['zero', 0], ['three point one four', 3.14], ['five hundred thousand', 5e5], ['  seven  ', 7], ['two million three hundred thousand', 2.3e6]];
  for (const [t, want] of cases) assert.equal(wordsToNumber(t, 'en-GB'), want, t);
});

test('wordsToNumber returns null rather than guess', () => {
  for (const t of ['nineteen ninety', 'twenty twenty', 'twelve five', 'one two three', 'and five', 'five and', 'hundred', 'one hundred hundred', 'thousand five', 'one thousand one million',
    'twelve point', 'point five', 'twelve point fifteen', 'seven apples', 'about seven', '', '   ', 'minus', 'a', 'zero five', 'one hundred hundred', 'fifteen hundred thousand', 'two thousand fifteen hundred', 'twenty-', 'twenty -', '--twenty', 'minus -twenty', 'three hundred and fifteen apples.', '£315', 'three hundred and fifteen!!x'])
    assert.equal(wordsToNumber(t), null, JSON.stringify(t));
  for (const t of [315, null, undefined, {}]) assert.equal(wordsToNumber(t), null);
  assert.equal(wordsToNumber('seven', 'fr-FR'), null);
});

// the round trip, parameterised so the test can be pointed at a broken pair and watched to fail
function firstBreak(toWords, fromWords, values) {
  for (const n of values) { const w = toWords(n); if (fromWords(w) !== n) return { n, w, back: fromWords(w) }; }
  return null;
}
const SEED = 20261108, SIZE = 20000;
const sample = (() => {
  const r = rng(SEED), out = new Set([...Array(1101).keys(), 1e6, 999999, 100000, 10000, 1001, 100001, 1000, 999000, 110000, 1010, 10100]);
  while (out.size < SIZE) out.add(Math.floor(r() * 1000001));
  return [...out];
})();

test(`property: ${SIZE} integers from 0 to 1,000,000 (seed ${SEED}, with 0 to 1,100 all in) round-trip through words`, () => {
  assert.equal(firstBreak(n => numberToWords(n, 'en-GB'), t => wordsToNumber(t, 'en-GB'), sample), null);
});

test('the round-trip property can fail: planted bugs are caught', () => {
  const to = n => numberToWords(n, 'en-GB'), from = t => wordsToNumber(t, 'en-GB');
  assert.ok(firstBreak(n => to(n).replace(/seventy/g, 'seventeen'), from, sample), 'seventy written as seventeen');
  assert.ok(firstBreak(n => (n === 100000 ? 'one hundred' : to(n)), from, sample), 'a dropped group');
  assert.ok(firstBreak(to, t => from(t.replace('twenty-one', 'twenty')), sample), 'a reader that skips a word');
});

test('wordsToNumber tolerates the punctuation of a spoken sentence and reads a leading minus', () => {
  const cases = [['three hundred and fifteen.', 315], ['Three hundred and fifteen!', 315], ['three hundred and fifteen?', 315], ['"three hundred"', 300], ['“three hundred”.', 300],
    ["'seven'", 7], ['seven;', 7], ['seven,', 7], ['-twenty', -20], ['−twenty', -20], ['- twenty', -20], ['-twenty-one', -21], ['minus twenty.', -20],
    ['twenty–one', 21], ['twenty‑one', 21], ['-zero', 0]];
  for (const [t, want] of cases) assert.equal(wordsToNumber(t), want, t);
});

test('wordsToNumber reads hundreds the way people say them: fifteen hundred, twenty-five hundred', () => {
  const cases = [['fifteen hundred', 1500], ['twelve hundred', 1200], ['twenty-five hundred', 2500], ['twenty one hundred', 2100], ['ninety nine hundred', 9900], ['nineteen hundred and five', 1905],
    ['fifteen hundred and fifty', 1550], ['a hundred', 100], ['a thousand', 1000], ['a million', 1e6], ['a hundred and five', 105], ['one hundred', 100], ['ten hundred', 1000]];
  for (const [t, want] of cases) assert.equal(wordsToNumber(t), want, t);
  assert.equal(wordsToNumber('nineteen ninety'), null, 'a year is still not a quantity');
});

// the pence a text names, and the pence a spoken amount names, both as integers
const textPence = text => {
  const neg = text.startsWith('-') || text.startsWith(MINUS);
  const [i, f = ''] = text.replace(/[^0-9.]/g, '').split('.');
  return (neg ? -1 : 1) * (Number(i) * 100 + Number((f + '00').slice(0, 2)));
};
function spokenPence(spoken) {
  const neg = spoken.startsWith('minus '), body = neg ? spoken.slice(6) : spoken;
  if (body === 'zero pounds') return 0;
  const m = body.match(/^(?:(.+?) pounds?)?(?: and )?(?:(.+?) pen(?:ce|ny))?$/);
  const p = m[1] ? wordsToNumber(m[1]) : 0, c = m[2] ? wordsToNumber(m[2]) : 0;
  return (neg ? -1 : 1) * (p * 100 + c);
}
// parameterised so the test can be pointed at the old float rounding and watched to fail
function firstMismatch(speak, amounts) {
  for (const x of amounts) {
    const f = figure(x, 'gbp'), said = speak(x, f);
    if (textPence(f.text) !== spokenPence(said)) return { x, text: f.text, spoken: said };
  }
  return null;
}
const MONEY = (() => {
  const r = rng(20261109), out = [1.005, 0.145, 2.675, 1.255, 0.285, 1.115, 8.345, 0.575];
  while (out.length < 200000) {
    const dp = 1 + Math.floor(r() * 3), whole = Math.floor(r() * 2000);
    out.push(Number((whole + Math.floor(r() * 10 ** dp) / 10 ** dp).toFixed(dp)) * (r() < 0.1 ? -1 : 1));
  }
  return out;
})();
// the words the old code wrote: Math.round on the float
const oldMoneyWords = x => {
  const minor = Math.round(Math.abs(x) * 100), p = Math.floor(minor / 100), c = minor % 100;
  const pounds = p ? numberToWords(p, 'en-GB') + (p === 1 ? ' pound' : ' pounds') : '', pennies = c ? numberToWords(c, 'en-GB') + (c === 1 ? ' penny' : ' pence') : '';
  return (x < 0 && minor ? 'minus ' : '') + (pounds && pennies ? `${pounds} and ${pennies}` : pounds || pennies || 'zero pounds');
};

test('property: 200,000 seeded amounts with up to three decimals, the text and the words always name the same pence', () => {
  assert.equal(firstMismatch((x, f) => f.spoken, MONEY), null);
  assert.deepEqual(figure(1.005, 'gbp'), { text: '£1.01', spoken: 'one pound and one penny' });
  assert.equal(figure(0.145, 'gbp').spoken, 'fifteen pence');
  assert.equal(moneyToWords(1.005), 'one pound and one penny', 'moneyToWords alone rounds the same way');
  assert.equal(moneyToWords(-0.145), 'minus fifteen pence');
});
test('the money property can fail: the old float rounding is caught', () => {
  assert.ok(firstMismatch(oldMoneyWords, MONEY.slice(0, 20000)), 'Math.round on the float');
});
test('with no pence shown (dp 0) the words are the pounds shown; pence and ppl speak what they show', () => {
  assert.deepEqual(figure(1.5, 'gbp', { dp: 0 }), { text: '£2', spoken: 'two pounds' });
  assert.equal(figure(2.4, 'gbp', { dp: 0 }).spoken, 'two pounds');
  const r = rng(20261110);
  for (let k = 0; k < 20000; k++) for (const unit of ['pence', 'ppl']) {
    const x = Number((r() * 400).toFixed(1 + Math.floor(r() * 3))), f = figure(x, unit);
    assert.equal(Number(f.text.replace(/[^0-9.]/g, '')), Number(f.spoken.match(/[0-9.,]+/)[0].replace(/,/g, '')), `${unit} ${x}`);
  }
});
test('one penny a litre is a penny, not "1 pence"', () => {
  assert.equal(figure(1, 'ppl').spoken, '1 penny a litre');
  assert.equal(figure(198.58, 'ppl').spoken, '198.58 pence a litre');
});

// does a source file import the British files? comments stripped; one statement may span lines
const importsBritish = src => {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  return /(?:^|\n)\s*(?:import|export)\b[^;]*?\bfrom\s*['"]\.\/intl\.(?:words|gb)\.js['"]/.test(code) || /(?:^|\n)\s*import\s*['"]\.\/intl\.(?:words|gb)\.js['"]/.test(code);
};
test('the import pin sees a multi-line import', () => {
  assert.ok(importsBritish("import { x } from './intl.gb.js'"));
  assert.ok(importsBritish('export * from "./intl.gb.js"'));
  assert.ok(importsBritish("import './intl.words.js'"));
  assert.ok(importsBritish("import {\n  numberToWords,\n  wordsToNumber,\n} from './intl.words.js';"), 'the formatted, multi-line form');
  assert.ok(!importsBritish("// import { x } from './intl.gb.js'\nconst a = 1;"), 'a comment is not an import');
  assert.ok(!importsBritish("import { x } from './other.js';"));
});

test('"oh" is an interjection, not a zero: never read as a number', () => {
  for (const t of ['oh', 'Oh!', 'oh.', 'oh five', 'oh, three hundred']) assert.equal(wordsToNumber(t), null, t);
  for (const t of ['zero', 'nought', 'Nought.']) assert.equal(wordsToNumber(t), 0, t);
});

test('the scale-order guard: a scale never repeats or rises, so these are null, not a wrong number', () => {
  for (const t of ['one thousand one thousand', 'one million one million', 'one thousand one million', 'two million three hundred thousand one thousand', 'one billion one billion'])
    assert.equal(wordsToNumber(t), null, t);
  assert.equal(wordsToNumber('two million three hundred thousand one hundred'), 2300100, 'the control: a falling scale still reads');
});

test('money is shown in whole pounds or in pence: dp 1 and dp 2 both show two decimals, and the words agree', () => {
  assert.equal(figure(1234.5, 'gbp', { dp: 1 }).text, '£1,234.50');
  assert.equal(figure(1234.5, 'gbp', { dp: 1 }).spoken, 'one thousand two hundred and thirty-four pounds and fifty pence');
  assert.equal(figure(1234.5, 'gbp', { dp: 2 }).text, '£1,234.50');
  assert.equal(figure(1234.5, 'gbp', { dp: 0 }).text, '£1,235');
  assert.equal(figure(1234.5, 'gbp', { dp: 0 }).spoken, 'one thousand two hundred and thirty-five pounds');
});
