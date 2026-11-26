# Receipt

`<sg-receipt>` displays grants, purchases, and usage as a dated ledger with a balance summary, or as a single time-stamped receipt for one action such as a deletion or purchase. Its layout uses ruled lines and a hairline-separated date column rather than a multi-column pricing table.

Static paper styling: zero border radius, zero shadow, and zero motion in every register.

```html
<link rel="stylesheet" href="susegad/components/receipt/receipt.css">
<script type="module" src="susegad/components/receipt/receipt.js"></script>

<sg-receipt id="credits"></sg-receipt>
<script type="module">
  document.getElementById('credits').data = {
    label: 'Credits, newest first',
    balance: 186,
    unit: { one: 'credit', other: 'credits' },
    timeZone: 'Europe/London',
    entries: [
      { at: '2026-11-09T09:12:00', kind: 'used', amount: 1, note: 'Reading a message' },
      { at: '2026-09-14T10:00:00', kind: 'granted', amount: 200, note: 'Given when the account was opened' },
    ],
  };
</script>
```

## Two ways to fill it

**As markup.** Write the receipt into the page, which is what a server does, and it reads as written with JavaScript off. `receiptMarkup(receiptModel(data))` in `receipt.core.js` returns the finished markup as one escaped string. It runs in Node and in a worker and imports only `core`'s money and time helpers.

**From data**, in the browser, with the `data` property as above. The element writes the same markup.

## The list

| Field | What it is |
|---|---|
| `balance` | The balance, a number. It is said in a sentence, with the figure inside it. |
| `entries` | A list of `{ at, kind, amount, note? }`, shown in the order given. The piece never sorts. |
| `at` | When. An ISO text such as `2026-11-09T09:12:00` (with no offset it is read in `timeZone`) or milliseconds. |
| `kind` | One word, up to 24 characters: "granted", "bought", "used", or whatever the page calls it. It is written with a capital. |
| `amount` | A size, never negative. The kind says which way it went. |
| `note` | Optional, up to 200 characters. |
| `unit` | Optional. A string for every amount, or `{ one, other }` for 1 and everything else. |
| `currency` | Optional, for money: `₹` writes "₹1,250", and the rupee groups as lakh and crore. With a currency there is no unit. |
| `timeZone` | Optional IANA name. The default is `UTC`, never the reader's own zone. |
| `label` | Optional. It names the list for assistive technology and is never drawn. |
| `words` | Optional. `balance` (the sentence, with `{balance}` where the figure goes), `empty`, `when`, `title`. |

A count is written with Indian grouping, so 1250 reads "1,250" and 1234567 reads "12,34,567". A balance or an amount that is not a finite number, an amount below zero, a date that is not on the calendar, a kind over 24 characters, a note over 200 characters, more than 500 entries or a zone the browser does not know is refused: nothing is drawn and the element sends `sg-receipt-invalid` with a reason.

Nothing is worked out from the entries. There is no running balance and no total: every number on the page is one the consumer gave.

## The single receipt

```js
receipt.data = {
  layout: 'single',
  title: 'Receipt for a deletion',
  at: '2026-11-09T08:31:07Z',
  timeZone: 'UTC',
  items: [
    { label: 'Deleted', value: 'Entries dated March 2026: 6 entries, 2 photos and 9 messages' },
    { label: 'Copy taken', value: 'At 08:29:40 UTC, 3.1 MB' },
  ],
};
```

It renders a title followed by labelled rows. The first row is always "Date & time", formatted to the second with an explicit time zone: "Monday 9 November 2026, 08:31:07 UTC", or "Tuesday 3 November 2026, 16:20:44 UTC+05:30". Identical timestamps render identically across client time zones (verified in both Auckland and Los Angeles browser contexts). The `<time>` element includes the full offset.

## Which colour, which sign

None. A "granted" line and a "used" line have one ink, one ground, one weight and no sign in front of the amount. The kind word is what tells them apart. `receipt.test.js` reads the finished markup and finds an inline style, a colour attribute, a class that names a direction, a sign before an amount, or an icon, and it reads markup with each of those planted in it, so the audit is known to fail. `receipt.check.mjs` compares the computed colours of every part of a granted line and a used line, and the painted ink of the kind word and the figure on each. `--break=kindcolour` colours one kind and the clause goes red, and `--break=sign` writes a sign.

Each line carries `data-kind="used"` (the kind in lower case, hyphenated) as a hook. The piece never styles by it. A page that colours by it has chosen to.

## Reading order

The list is an ordered list, `ol`, and each entry is a `li` that reads as one run in the order the eye meets it: the date, the kind, the figure, the unit and the note. The balance sentence comes first as a paragraph. The recorded tree is:

```
- paragraph: Balance: 186 credits
- list "Credits, newest first":
  - listitem:
    - time: 9 November 2026
    - text: Used 1 credit Reading a message
```

Using an ordered list rather than a table or loose paragraphs preserves sequential meaning, announces item count and position ("list, 5 items") in screen readers, and lets users skip past it. A table implies columnar comparison across rows, which does not fit heterogeneous ledger events, while plain paragraphs lose item count. Placing the date first in each item ensures users hear when before what. Browser checks verify that visual top-to-bottom, left-to-right reading order matches DOM order at 1440 px, 390 px (stacked), 200% zoom, and custom text spacing.

## Figures

The figures in the list are Mukta with `tabular-nums`: every digit is the same width, which the check measures (six 1s and six 8s are 55.09 px wide each), and every figure ends on one right edge, because each line is a subgrid of one five-column grid. The balance is a single figure in the display face, Castoro. Castoro has lining figures but no tabular ones (`docs/research/2026-11-almanac-facts.md`, measured), which does not matter for one number, and the balance is set with lining figures. Mukta has `tnum` and its default figures are proportional, so `tabular-nums` is needed, and the check goes red without it (`--break=tabular`). A page that wants figures to align in columns anywhere else should keep them in Mukta.

## On a phone

The layout asks its own width, not the screen's. When the box is narrower than 34 rem each line stacks: the date on a line of its own, then the kind, the figure and the unit as one phrase, then the note. The document order is the same in both. With text at 200% or with the text-spacing overrides (line height 1.5, letters 0.12 em, words 0.16 em) nothing scrolls sideways and no two parts overlap, at 390 px and at 1440 px. The single receipt's labels sit above their values in a narrow box.

## Attributes and events

| | |
|---|---|
| `register` | `quiet`, `warm` or `playful`. Set by the page or by `data-register` on any ancestor. |
| `data` (property) | The data above. |
| `sg-receipt-invalid` (event) | `{ reason }`, one of `no-data`, `bad-zone`, `bad-word`, `bad-layout`, `bad-balance`, `bad-entries`, `too-many-entries`, `bad-unit`, `bad-currency`, `too-long`, `bad-entry`, `bad-date`, `bad-kind`, `bad-amount`, `bad-note`, `bad-title` or `bad-items`. |

## Registers

| | Ground | Head rule |
|---|---|---|
| quiet | the page's own surface | 1 px, in the text ink |
| warm | raised paper | 2 px |
| playful | the page's own surface | 3 px, in the accent colour |

The words, the figures and the dates keep one ink in every register, and a granted line and a used line keep the same ink in all three.

## Words

The default words are plain and say what is there. They are for the Kathakar pass.

| Where | Default |
|---|---|
| Balance line | "Balance: {balance}" |
| Empty list | "No entries yet." |
| First row of a single receipt | "Date & time" |
| Default single-receipt title | "Receipt" |

## Styling hooks

`--sg-receipt-measure` (the widest it gets, `40rem`). The piece reads `--sg-surface`, `--sg-surface-raised`, `--sg-text`, `--sg-text-soft`, `--sg-rule`, `--sg-rule-strong` and `--sg-accent` from the tokens. Under forced colours the ink and the rules take the system colours, and in print the receipt is black on white.

## Accessibility

- A paragraph for the balance and an ordered list for the entries, each entry reading date, kind, figure, unit and note, so the list is read as dated sentences in order. The single receipt is a title and a description list, so each label is announced with its value.
- Dates are `<time>` elements with a `datetime`. The date in the list is written with the whole month name. A moment is written to the second with its zone.
- Colour and signs carry nothing. The kind word does.
- The piece has no controls and takes no focus.
- The recorded accessibility tree of the demo is `tools/a11y-baseline/packages__components__receipt__demo.html.aria.yml`.

**Owed at promotion:** a real VoiceOver pass on an iPhone and a real TalkBack pass on an Android phone, moving through the list and the single receipt at 390 px. The tree is read from the browser, not from a screen reader.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The piece draws no image, icon or graphic. The rules are borders (`receipt.check.mjs`: "no amount is written with a sign, and nothing is drawn beside the words" finds no generated text; `receipt.test.js`: "the real markup has no colour, no sign and no class" finds no `svg` or `img`). |
| 1.3.1 Info and relationships | Meets | A paragraph, an ordered list with a name when given, `time` for each date, and a description list for a single receipt, read from the accessibility tree at 1440 px and with JavaScript off (`receipt.check.mjs`: "the tree is a paragraph with the balance", "the single receipt reads as its title"). |
| 1.3.2 Meaningful sequence | Meets | The document order is the order on the page wide, stacked, at 200% and with text spacing (`receipt.check.mjs`: "each reads date, kind, figure, unit, note left to right in document order", "quiet 390: each line stacks"; `--break=order` goes red). |
| 1.4.1 Use of color | Meets | A gain and a spend are told apart by a word and by nothing else. A granted line and a used line have one set of computed colours and one painted ink (`receipt.check.mjs`: "a granted line and a used line have one set of colours"; `--break=kindcolour` goes red). |
| 1.4.3 Contrast (minimum) | Meets | `receipt.check.mjs`: "AA on paper and on dark" reads every painted word and figure of the six receipts in 4 palettes, 2 themes and 3 registers, 4.5:1 or more (`--break=contrast` goes red, with axe). |
| 1.4.4 Resize text | Meets | `receipt.check.mjs`: "200% text" at 1440 px and at 390 px. Nothing scrolls sideways, nothing runs out of its box or overlaps. |
| 1.4.10 Reflow | Meets | `receipt.check.mjs`: "quiet 390" and "200% text at 390 px". Each line stacks in a narrow box and the page does not scroll sideways (`--break=scroll` goes red). |
| 1.4.11 Non-text contrast | Meets | The head rules are 4.37:1 or more and the margin hairline and the slip's border 3.10:1 or more against the paper, read from the painted colours in 24 cells (`receipt.check.mjs`: "AA on paper and on dark"). The hairlines between lines are decoration: the words carry the meaning. |
| 1.4.12 Text spacing | Meets | `receipt.check.mjs`: "text spacing" applies line height 1.5, letter spacing 0.12 em, word spacing 0.16 em and two ems under paragraphs at 1440 px and 390 px: nothing overlaps, nothing is cut, the page does not scroll sideways. |
| 4.1.2 Name, role, value | Meets | Native `p`, `ol`, `li`, `time`, `dl`. axe reports 0 violations at 1440 px quiet light, at 390 px playful dark and with JavaScript off (`receipt.check.mjs`). |

**The page author owns:**

- The words: the kinds, the unit, the notes, the labels and the language of the page, with `lang` on any part in another language.
- The zone. A time is written in the zone the data names, and UTC when it names none.
- Numbers that are real. The piece does not check that a balance agrees with its entries.
- The viewport meta.

## Budget

| File | Bytes |
|---|---|
| `receipt.js` | about 1.5 KB |
| `receipt.core.js` | about 10 KB |
| `skins/*.js` | about 0.2 KB each |
| `receipt.css` | about 7 KB |

The declared budget is 12 KB of JavaScript. Nothing runs per frame. The element writes its markup when the data changes and does nothing else.

## Known limits

- Dates and times are written in English, with English month and day names and a 24-hour clock. A page in another language writes its own markup.
- A unit follows its figure in the list, so two units of different widths do not align on the right. The figures do.
- The zone is written as an offset ("UTC+05:30"), not as a name such as IST, because names differ between engines and offsets do not.
- A balance and the entries are not reconciled.
- The list has no heading of its own. A page puts one above it, at the level it needs.
