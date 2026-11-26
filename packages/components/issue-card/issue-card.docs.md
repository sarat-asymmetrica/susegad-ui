# Issue card

`<sg-issue-card>` draws a sealed public document from JSON: a title between two rules, the issue and its trade, lines that each carry a level and as many windows as the data lists, a source under every line, pending items, the next issue, and a footer with the code, verification address, and seal. Built for printing, image sharing, and price verification, it keeps the layout plain, exact, legible, and fair.

It has no border radius, no box shadow, and no motion in any register. The three registers differ only in paper and ink.

The card carries no brand name, mark, or default artwork: a host page passes its title, ornaments, and seal through slots, and its forbidden words through `forbid`.

## Use

```html
<link rel="stylesheet" href="susegad/components/hand/hand.css">
<link rel="stylesheet" href="susegad/components/qr/qr.css">
<link rel="stylesheet" href="susegad/components/issue-card/issue-card.css">
<script type="module" src="susegad/components/issue-card/issue-card.js"></script>

<sg-issue-card src="/issues/BK-BAK-ENG-2611.json" forbid="Persona,Other name">
  <span slot="title">Cost card</span>
</sg-issue-card>
```

The data comes from one of three places, in this order: the `data` property (an object or a JSON string), a `<script type="application/json">` child, or the `src` attribute. Without JavaScript nothing is drawn; a server that must send HTML can run the same pure functions (`issueHtml(issueModel(data), { titleSlot })` from `issue-card.core.js`) and send the string.

## The data shape

The shape is the consumer's (`Almanac`'s `Issue` type, ruling W1, 10 November 2026) rather than a library-defined schema. The library's first version had a separate shape under ruling P4, which this reverses. Nothing had vendored the card, so the old shape is removed. `fixtures/issue.json` is a complete example with neutral content; `fixtures/issue.joinery.json` is the consumer's fixture (see "The consumer's fixture").

```json
{
  "id": "BK-BAK-ENG-2611",
  "trade": "bakery",
  "nation": "england",
  "number": 3,
  "sealedAt": "2026-11-04T09:00:00Z",
  "nextIssueAt": "2026-12-02",
  "windows": ["m1", "m3", "y1"],
  "lines": [
    {
      "key": "diesel",
      "label": "Diesel for the delivery van",
      "now": { "value": 198.58, "unit": "p/l", "asAt": "2026-11-02", "provisional": false },
      "m1": { "amount": 4.1, "unit": "p" },
      "m3": { "amount": 9.2, "unit": "p" },
      "y1": null,
      "source": { "name": "DESNZ weekly road fuel prices", "url": "https://www.gov.uk/government/statistics/weekly-road-fuel-prices", "note": "Week of 2 Nov 2026", "retrievedAt": "2026-11-04T07:30:00Z" }
    }
  ],
  "notYet": [{ "label": "Wages", "reason": "Not yet on the card." }],
  "seal": { "hash": "bff6d511617a86456600df7ed73e8517faff29c2524ed2783ce84f5f7013eaee", "verifyUrl": "https://cards.example/c/BK-BAK-ENG-2611" },
  "method": { "text": "Figures are read from the sources named.", "link": { "text": "Method and corrections", "href": "https://cards.example/method" } }
}
```

| Field | Type | Rule |
|---|---|---|
| `id` | text | the code, shown in the foot |
| `trade`, `nation` | text | shown as "Bakery · England". Lower-case codes are capitalised and hyphens become spaces |
| `number` | whole number | from 1 |
| `sealedAt` | date and time with a zone | the issue date (the UK day) and the sealed time, "4 November 2026, 09:00 GMT" |
| `nextIssueAt` | `YYYY-MM-DD` or `null` | written with its weekday |
| `windows` | list of `m1`, `m3`, `y1` | the windows shown, each once, in the order shown. "On the month", "3 months", "1 year" |
| `lines[]` | 1 to 12 | each below |
| `lines[].key` | text | optional; not shown |
| `lines[].label` | text, 120 characters at most | required |
| `lines[].now` | `{ value, unit, asAt, provisional }` | the level. `value` is a number or `null`. `asAt` is a day (`2026-11-02`) or a month (`2026-09`). It shows under the figure as "as at September 2026, provisional" |
| `lines[].m1`, `.m3`, `.y1` | `{ amount, unit }` or `null` | one for each key in `windows`. `null` is a window the source does not publish. Leaving a listed key out is an error, never a gap |
| `lines[].source` | `{ name, url, note, retrievedAt }` | `name` required (240 characters at most). `url` is a link or `null`. `note` is optional (240 at most). `retrievedAt` is optional; it is validated and kept in the data but not drawn |
| `lines[].dp`, `.changeDp` | whole number 0 to 4 | optional fixed decimals for the figure and the changes |
| `lines[].placeholder` | `true` or a list of `now`, `m1`, `m3`, `y1` | marks invented values. See below |
| `notYet` | list of `{ label, reason }` | optional; trailing full stops are stripped before appending one period, preventing double periods |
| `seal.hash` | hex, 8 characters or more | the first 8 show; `sha256:` is dropped |
| `seal.verifyUrl` | http or https address | the link and the QR code |
| `title`, `headline` | text | optional. A server that has no slot sends the title here |
| `method` | `{ text, link }` | optional closing line |

Units are `p/l` (pence a litre), `percent`, `points`, `index`, `p` (pence), `pounds` and `pounds a year`. They become figures and changes through `intl.gb.js`.

`correctedBy`, `correctionOf` and `errata`, which the consumer's type adds to a withdrawn card and its correction, are not drawn here. They are read and linted as data like any other field.

A card of the wrong shape is refused with `data-invalid="shape"`. The element never half draws a card.

### Windows as data

The card shows the level, then each window `windows` lists, in that order. Two, three or four columns follow the data; nothing is hard-wired to three. A window the source does not publish is `null`, and so is a level with no figure (`now.value`). Both read **no figure**, in the faint ink (`--sg-text-faint`), in a cell of the same size as its neighbours. The card never leaves a gap or a dash, and never writes an interpolated value.

A line that rose over one window and fell over another shows both, at one size, one weight and one colour.

### Placeholders

`placeholder` exists for fixtures. The element draws a visible "placeholder" tag beside each marked value only when the card has the `demo` attribute. A production renderer never emits it. The render page (`render.html`) leaves `demo` off, so a screenshot of it is clean; the fixture's own page opts in with `?demo=1`.

## What stays fixed

- **Direction:** Shown by arrow, sign, and word (`"▲ +3.2% up"`, `"▼ −1.1% down"`, `"0% no change"`) from `intl.gb.js` `change()`. Rises and falls share identical size, weight, and colour with no colour ladder. Arrows are hidden from screen readers, which read the spoken form instead (`"down 0.4 points"`).
- **No composite number:** Each series stands alone.
- **Source under every row:** Rendered in the printed hand (`hand="printed"` on an `sg-hand-line`), linked when the source has a URL.
- **Tabular numerals:** Applied to every figure (Mukta's `tnum`; its default digits are proportional).

## Slots

Slots are light DOM. Put an element with a `slot` attribute inside `<sg-issue-card>`; the card copies its contents into its own markup and hides the original. Add or remove one and the card draws again.

| Slot | What it holds | Default |
|---|---|---|
| `title` | the publication's name, set in tracked capitals between a thick rule (4 px) above and a thin rule (1 px) below. Text or artwork | no title band at all |
| `rule` | artwork for the rule between sections. It is copied into each place the card rules off a section | a hairline |
| `border` | artwork for the border under the foot | a hairline |
| `seal` | the seal, at the bottom right of the foot. It takes the place of the QR code, so put `sg-qr` inside it if the page wants both; the verify address stays in words on the left either way | a QR code of the verify address |

```html
<sg-issue-card src="/issues/BK-BAK-ENG-2611.json">
  <span slot="title">Cost card</span>
  <div slot="rule"><svg viewBox="0 0 240 10" aria-hidden="true">...</svg></div>
  <div slot="border"><svg viewBox="0 0 240 12" aria-hidden="true">...</svg></div>
  <div slot="seal"><sg-seal name="..." date="2026-11-04" number="0003" hash="bff6d511"></sg-seal></div>
</sg-issue-card>
```

Ornament artwork is decoration: the card marks the places `aria-hidden`. Keep ids out of it, since each copy repeats them. The foot keeps clear space: 1.1 em between the rule above and the seal's top, and 1.1 em between the foot and the border below. The card imports no other piece; a page that wants `sg-seal` loads it itself.

## The second-person lint, and forbidden words

The card refuses to speak to the reader or for the writer. The words `you`, `your`, `yours`, `we`, `our`, `ours` and `us` are searched as whole words, in any case, in every string: all of the data, every word the card draws itself, the text of the finished markup including `aria-label` and `title`, and the words of every slot. Zero-width characters (U+200B to U+200D, U+2060, U+FEFF) are removed first, so "y\u200Bou" is still "you". An upper-case `US` (the country, as in "US crude") is not the pronoun and passes; `us`, `Us` and `uS` are caught. An all-caps "TELL US" therefore passes as well: the exemption is that wide.

`forbid` is a list a page adds, checked in exactly the same way, so a persona's name can never appear on a sealed card:

```html
<sg-issue-card forbid="Persona,Another name" src="...">
```

```js
import { lintIssue, lintHtml, findSecondPerson } from 'susegad/components/issue-card/issue-card.core.js';
lintIssue(data, { forbid: ['Persona'] });   // { ok, hits: [{ word, where, text, kind }], read }
lintHtml(html, { forbid: ['Persona'] });    // the finished markup read on its own: [{ word, where, text, kind }]
```

`kind` is `second-person` or `forbidden`. Forbidden words do not get the `US` exemption.

| Mode | What happens |
|---|---|
| production | the host gets `data-invalid="second-person"` (or `"forbidden-word"` when only a forbidden word was found, or `"shape"`) and shows one line, **"This card could not be shown."** It names no word and no field. None of the card is shown |
| development (`data-dev` on the card or an ancestor, or `?dev` in the page address) | the error is reported to the console and nothing is drawn. The console error names the word and where it sits (`"Card rejected: second-person word “your” found in the source line of ..."`). `data-invalid` is still set |

The word and the place stay available to the page that built the card: the event `sg-issue-card-refused` carries `{ reason, words, hits, errors, detail }` in both modes, and `.lint.hits` holds the last lint. The author sees the word in the console or the event, the public sees only that the card could not be shown. `fixtures/second-person.json` is the seeded card the tests use.

## The consumer's fixture

`fixtures/issue.joinery.json` is a read-only copy of Almanac's own card, `packages/kernels/fixtures/shape/issue.joinery.json` in the `C:\Projects\almanac` repository, read on 10 November 2026 (the repository's last commit on that file is `cc70f34`). It is here so the card is proved against the shape its consumer really sends: four lines, a null level, windows the source does not publish, a source without an address. The check draws it with the consumer's persona name in `forbid`, expects it to pass, and expects a seeded copy that carries that name to be refused. It is the only consumer content in the library; nothing else here uses it, and the demo does not show it. A change to the consumer's contract comes back as a request, never a patch to this copy.

## Attributes and properties

| | Values | Default |
|---|---|---|
| `src` | a JSON address | none |
| `forbid` | words, comma-separated | none |
| `data-render` | `png` | none. A fixed 1080 by 1350 picture |
| `demo` | boolean | off. Marks placeholders in words |
| `register` | `quiet`, `warm`, `playful` | inherited |
| `.data` | the object | read from the script child or `src` |
| `.forbid` | the words as a list | from the attribute |
| `.cardState` | `drawn`, `refused`, `invalid`, `empty` | |
| `.lint` | the last lint | |

## Print

`@media print` sets A6 portrait as the default: black ink on white, type at 8 pt, a small ring punch mark at the top left (drawn as a gradient), the rows in a ledger layout with the level and each window in its own column. The up and down words and the date under a level are 7 pt or more. A page 150 mm wide or more gets the A4 layout at 11 pt with no punch mark. The stylesheet names its own page (`@page sg-ic-sheet { margin: 0 }`) so the card owns its margins; choose the paper size in the print dialog or with `@page` on your page. `render.html?mode=a6` and `?mode=a4` are pages that hold the card alone (add `&src=` for other data and `&forbid=` for a list). The check prints the fixture and the consumer's fixture with `page.pdf` at A6 and A4 and counts one page each, with four windows.

## The picture

`data-render="png"` fixes the card at 1080 by 1350 px with a ledger layout and large type (33 px base) for a headless browser to screenshot. If a long card does not fit, the element shrinks the type a pixel at a time, down to 14 px, never the frame. `data-png-size` reports the size used. The source lines in the picture are the base size. The check saves `.shots/issue-card/issue-1080x1350.png`, asserts its size, asserts no element leaves the frame (for the fixture and the consumer's fixture) and decodes the QR code from the pixels. `render.html?mode=png` is the page to screenshot.

## Registers

| | Paper | Ink |
|---|---|---|
| quiet | the raised surface | the text colour |
| warm | the theme's paper | the text colour |
| playful | paper tinted 9% toward the accent | ink warmed 5% toward the accent |

Nothing else changes. The QR plate is light in every theme so it scans.

## The core, in Node

```js
import { validateIssue, lintIssue, lintHtml, issueModel, issueHtml, shortHash, longDate, londonTime } from './issue-card.core.js';

validateIssue(data);                 // { ok, errors: ['Line 2: now.unit must be one of ...'] }
issueHtml(issueModel(data), { demo: false });
londonTime('2026-07-01T09:00:00Z');  // "1 July 2026, 10:00 BST"
```

Nothing here reads the machine's locale or time zone.

## Accessibility

- AAA contrast: every text colour is the card's ink on its paper, 10.8:1 or more in all six theme and register pairs, asserted in the check from computed styles. The words "no figure" are the faint ink and are asserted at 4.5:1 or more (AA) in the same six pairs.
- 18 px is the smallest text at 390 px. The picture and print use their own sizes.
- Each row reads top to bottom: label, the level and the windows (as a description list), then its source. The article is named by its title, or by its issue line when there is no title.
- The verify, source and method links are real links with a 3 px focus outline.
- Artwork in the slots is `aria-hidden`; its words, if it has any, are linted.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The QR code is a labelled picture, and its address is also text beside it; ornament artwork is hidden decoration; `issue-card.check.mjs` reads the foot. |
| 1.3.1 Info and relationships | Meets | An article with a title, an ordered list of lines, a description list of windows per line (`issue-card.core.js` `issueHtml`); axe: 0 violations in every register, theme and width. |
| 1.4.1 Use of color | Meets | Direction is the arrow, the sign and the word; no colour carries meaning. `issue-card.test.js` asserts the markup has nothing chosen by direction. |
| 1.4.3 Contrast (minimum) | Meets | 7:1 or more (AAA) on every text colour but "no figure", which holds 4.5:1 or more, in light and dark, three registers: `issue-card.check.mjs`, "all text colours are 7:1". |
| 1.4.4 Resize text | Meets | Sizes are `em` from an 18 px base; the layout reflows (`issue-card.css`). |
| 1.4.10 Reflow | Meets | `issue-card.check.mjs`: no sideways scroll at 390 px in three registers. |
| 1.4.11 Non-text contrast | Meets | Rules and the punch mark are the ink; the QR plate is dark modules on light, decoded in `issue-card.check.mjs`. |
| 1.4.12 Text spacing | Meets | Text is in flowing blocks with no fixed heights on the screen layout (`issue-card.css`); the picture is a fixed frame by design. |
| 2.4.4 Link purpose (in context) | Meets | The verify link's text is its address, a source link is its name, and the method link says "Method and corrections" (`issue-card.core.js` `issueHtml`). |
| 4.1.2 Name, role, value | Meets | Native article, list, description list and links; the QR has a name (`issue-card.core.js`). axe: 0 violations in `issue-card.check.mjs`. |

**The page author owns:**

- The words of every line, label and source (the lint refuses the second person and the page's forbidden words but cannot judge accuracy).
- A page title and a skip link; the card is a region of a page.
- Sending the real figures. `placeholder` is for fixtures.

## Known limits

- The picture's type is large for a picture, about 12 px when a phone shows the whole 1080 px frame. It is a document to read at full size or to print.
- Without JavaScript the element draws nothing; use the core on a server.
- The QR plate keeps its own light ground in dark mode.
- Slot artwork is copied, so a script that changes a slot's inner markup after the card has drawn is not seen until the card draws again (set `data`, or add or remove a slot element).

## Budget

See `registry.json`. The card also loads `hand` and `qr`, which carry their own budgets. Nothing runs per frame.

## Credit

The printed rate card and the market-board price slip: columns, a rule, a source in small print. No motif is borrowed. Tier: everyday.
