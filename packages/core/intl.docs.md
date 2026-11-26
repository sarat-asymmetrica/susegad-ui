# Rupees and the Indian clock

Pure functions for money and time, the same on every machine. Import from `susegad/core/intl.core.js`. Nothing in it reads the clock or the machine's zone: you pass the instant, and the zone is Asia/Kolkata unless you say otherwise.

## Money

```js
rupees(125000)                 // ₹1,25,000
rupees(12500000)               // ₹1,25,00,000
rupees(99.5)                   // ₹99.50   (paise when the amount has them)
rupees(1250, { paise: true })  // ₹1,250.00
rupees(99.5, { paise: false }) // ₹100
rupees(-500)                   // -₹500
rupees(0)                      // ₹0
rupees('soon')                 // ''       (never "NaN"; also '' for an amount too big to keep its paise)
rupees(1.005, { paise: true }) // ₹1.01    (half a paisa rounds up, as Intl does)
formatMoney(1234567, 'USD')    // USD 1,234,567
```

The grouping is written by hand (the last three digits, then pairs) so no browser, Node build or locale can change it. A currency other than the rupee, Rs. or INR groups in thousands. `groupIndian()` and `groupWestern()` are the pieces.

## Time and dates

```js
istDay(date)                       // "2026-10-06", the IST calendar day, even on a phone set to New York
clock(date)                        // "11 pm", "6:30 am", "12 noon"
clock24(date)                      // "23:00"
formatTime(date, { locale })       // the clock the locale writes: en-IN "11 pm", de-DE "23:00"
weekday(date)                      // "Tue" (long: true for "Tuesday")
formatDate(date, IST, { year })    // "Tue 6 Oct", "Tue 6 Oct 2026"
formatWhen(start, end)             // "Sun 4 Oct, 11 am to 1 pm"
relativeDay(now, then)             // "today", "tomorrow", "yesterday", "in 5 days"
parseWhen('2026-10-04T11:00')      // the instant, reading the clock time as IST
```

Days are counted on the IST calendar, not in 24-hour spans: at 11 pm, 1 am is "tomorrow". Any other IANA zone name can be passed where a function takes a zone. There is no Temporal here on purpose; it is not in stable Safari yet, and `Intl.DateTimeFormat` does the zone arithmetic.

## Pounds and British figures

For the Almanac's issue cards: pounds, pence, rates and signed changes in British English. Pure, like the rest: you pass the number, nothing reads the machine's locale. Import from `susegad/core/intl.gb.js`, which also re-exports the number words; `intl.core.js` does not load it, so a page that never writes pounds pays nothing.

```js
import { pounds, figure, change, numberToWords, wordsToNumber } from 'susegad/core/intl.gb.js';
```

```js
pounds(1250)                    // £1,250    (thousands grouping; pence when the amount has them, same options as rupees)
pounds(12.5)                    // £12.50
pounds(-500)                    // -£500
pence(198.6)                    // 198.6p    ('' for bad input, never "NaN")
figure(198.58, 'ppl')           // { text: '198.58p/l', spoken: '198.58 pence a litre' }
figure(6.63, 'pct')             // { text: '6.63%',     spoken: '6.63 per cent' }
figure(0.4, 'pt')               // { text: '0.4 pt',    spoken: '0.4 points' }
figure(112.4, 'index')          // { text: '112.4',     spoken: '112.4' }
figure(6.6, 'pct', { dp: 2 })   // 6.60%     (dp fixes the decimals so a column lines up)
```

Units are `gbp`, `pence`, `ppl` (pence per litre), `pct`, `pt` (percentage points) and `index`. Without `dp` a figure shows up to two decimals with trailing zeros dropped. **Money takes 0 or 2:** `figure(x, 'gbp', { dp: 0 })` shows whole pounds, and any other `dp` (1 included) shows pounds and pence, because tenths of a penny are not money; the spoken form always names what the text shows. A negative figure uses a real minus sign (U+2212), except `pounds()`, which mirrors `rupees()` and writes `-`. These functions return plain text, not markup: the consumer sets `font-variant-numeric: tabular-nums` where the figures are drawn (the library's own `slip`, `issue-card`, `stat` and `series-row` do). The text and the spoken form of a money figure come from one rounding, to the pence shown, so a screen reader says what the page shows (1.005 is £1.01 and "one pound and one penny").

```js
change(3.2, 'pct')   // { arrow: '▲', sign: '+', text: '+3.2%',     words: 'up 3.2 per cent' }
change(-0.4, 'pt')   // { arrow: '▼', sign: '−', text: '−0.4 pt',   words: 'down 0.4 points' }
change(0, 'pt')      // { arrow: '',  sign: '',  text: '0 pt',      words: 'no change' }
```

The arrow and the sign always agree. A change that rounds to nothing at the decimals shown is no change, so you never see "▲ +0.00%". There is deliberately no colour or tone in the result: a fall is not bad and a rise is not good until the page that knows the subject says so, and the arrow and the words carry the meaning without it.

### Number words

```js
numberToWords(315)                  // "three hundred and fifteen"
numberToWords(1005)                 // "one thousand and five"
numberToWords(12345)                // "twelve thousand three hundred and forty-five"
numberToWords(-7)                   // "minus seven"
numberToWords(12.5)                 // "twelve point five"   (decimals are read digit by digit)
moneyToWords(12.5, 'GBP')           // "twelve pounds and fifty pence"
moneyToWords(1, 'GBP')              // "one pound"
moneyToWords(0.5, 'GBP')            // "fifty pence"
wordsToNumber('a hundred')          // 100
wordsToNumber('Twelve point five')  // 12.5
wordsToNumber('nineteen ninety')    // null
```

The "and" is British: before the last two digits when something bigger came first. `numberToWords` writes up to 999 billion and gives `''` for more, or for anything that is not a number. `moneyToWords` writes the long form ("pounds and … pence") on purpose; it is unambiguous read aloud. Only `'en-GB'` and `'GBP'` are written.

`wordsToNumber` reads whole phrases only. It is tolerant of case, hyphens between words, commas, "and", quotes around the phrase, a full stop, comma, colon or mark at the end, a leading minus ("-twenty" is -20) and the spoken hundreds ("fifteen hundred" is 1500, "twenty-five hundred" is 2500, "a hundred", "a thousand"); it is strict about grammar. It returns `null` when it cannot read the whole phrase, and never a best guess: "nineteen ninety" is a year, not 109; "twelve five" is not 17; "about three hundred" and "three or four hundred" are `null` because it does not look for a number inside a sentence. A parser built on top (`approx`, `transcript`) finds the number span itself, hands it over, and treats `null` as "not read", never as zero. It does not read money words. The two together are tested by a seeded round trip over 20,000 integers from 0 to 1,000,000, and the test points the same check at planted bugs to show it can fail. The word functions live in `intl.words.js` and are re-exported from `intl.gb.js`.

## Where it is used

`data-table` (money cells), `menu` and `wa-order` (prices, the order total, the earliest order day), `event-card` and `event-list` (the clock and the dates) and the `room-details` recipe (the rate). The booking kernels keep their own `rupees` because they are copied out as a drift-tested unit.

The tests fake the instant and also run a child process with `TZ` set to New York, London and Auckland, and with other locales, to show the answers do not move.
