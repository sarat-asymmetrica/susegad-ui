# Issue card

*A sealed public document: the level and any windows the data lists, a source under every row, no second person, and the page's own words kept off it.*

```html
<link rel="stylesheet" href="susegad/components/hand/hand.css">
<link rel="stylesheet" href="susegad/components/qr/qr.css">
<link rel="stylesheet" href="susegad/components/issue-card/issue-card.css">
<script type="module" src="susegad/components/issue-card/issue-card.js"></script>

<sg-issue-card src="/issues/BK-BAK-ENG-2611.json" forbid="Persona">
  <span slot="title">Cost card</span>
</sg-issue-card>
```

## The prompt

Make a web component that draws a sealed public document from JSON, to be printed, sent as a picture, and used for price verification. Style it as a static document with no border radius, no shadow, and no motion; its three registers (`quiet`, `warm`, `playful`) change only paper and ink. The data uses the consumer's schema: a code, a trade and nation, an issue number, a sealed time, a next-issue day, an ordered list of window keys (on the month, 3 months, 1 year), one to twelve lines, a list of pending items, and a seal with a hash and verification address. Each line has a label, a level (a number or null, a unit, the as-at date, and whether it is provisional), one entry per window key (amount with unit or null), and a source with a name, optional URL, note, and retrieval time. Draw the level and each listed window in order as columns. A window the source does not publish, and a level with no figure, read "no figure" in faint ink inside a cell sized identically to its neighbours: never a gap, a dash, or an interpolated value. Format figures and changes with the British figure formatter, never by hand: a change shows an arrow, a sign, and a word (`up`, `down`, or `no change`), with rises and falls rendered at identical size, weight, and colour, with no colour ladder and no composite number. Set figures in tabular numerals. Put a title slot above the head in tracked capitals between a thick rule and a thin one. Put the code and verification address on the left of the foot, a seal slot on the right (a QR code of the address by default), clear space between the rule above and the seal and between the foot and its border below, and slots for custom rule and border artwork (plain hairlines by default). Refuse to address the reader: search every string in the data, the card's own labels, the slot text, and the finished markup for the whole words `you`, `your`, `yours`, `we`, `our`, `ours`, and `us` in any case, ignoring zero-width characters, and search any `forbid` list the same way. In production mark the element `data-invalid` and show `"This card could not be shown."` without exposing any word or field; in development (`data-dev` or `?dev`) report a console error naming the word and location, and render nothing; in both modes emit the refusal event with the word and location. Refuse invalid shapes the same way. Keep all text at 7:1 contrast or higher, except `"no figure"` in faint ink at 4.5:1. On mobile, keep text at 18 px or larger and stack each row: label, then level and windows, then source. Print on A6 portrait with a top-left punch ring and on A4, one page each, with directional words at 7 pt or larger. Include a `1080 x 1350` PNG render mode that scales type down if needed for fit.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| data in as JSON | contract | `validateIssue(data)` in `issue-card.core.js` returns plain-sentence errors; the element reads the `data` property, a JSON script child or `src`. The shape is Almanac's `Issue` (ruling W1). |
| the British figure formatter | reuse | `figure()` and `change()` from `core/intl.gb.js`. Nothing in the card formats a number. |
| windows as data | structure | `windows` is a list of keys; `data-windows` on the article sets `--sg-ic-n`, the number of columns. A listed key that a line leaves out is an error. |
| no figure | text | A `null` window or level becomes a cell with the words "no figure" and `color: var(--sg-text-faint)`; the check asserts 4.5:1 and a non-empty box. |
| a rise and a fall exactly the same | structure | The markup has no class, style or attribute chosen by direction; a Node test compares a rise and a fall with only the arrow, sign, figure and word swapped. The browser check compares computed styles. |
| arrow, sign and word | text | `▲ +3.2% up`, `▼ −1.1% down`, `0% no change`. The visible form is `aria-hidden`; a visually hidden span holds the spoken form (`down 0.4 points`). |
| the printed hand | reuse | Each row is `<sg-hand-line hand="printed">` with the source as `slot="source"`. The card sets its own ink over hand's softer grey so every colour passes 7:1. |
| a title between two rules | slot | `slot="title"`; the band has `border-block-start: 4px` and `border-block-end: 1px`, the heading is upper-case with `letter-spacing: 0.2em`. |
| the foot | layout | `.sg-ic-seal` is a grid of `1fr auto`: code, address, sealed time and hash on the left; the seal slot (a QR by default) on the right. |
| ornament slots | slot | `slot="rule"` and `slot="border"`: the element copies the slot's contents into the places the card marks `data-slot`, which hold an `hr` hairline until then. Artwork is `aria-hidden`; its words are linted. |
| refuse the second person | lint | `findSecondPerson` is a Unicode whole-word regex (`you|your|yours|we|our|ours|us`, case-insensitive, zero-width characters removed). `lintIssue` reads every data string, the card's own words, the slots' words and the finished markup, including `aria-label` and `title`. `lintHtml` reads finished markup alone. |
| forbid a word | lint | `forbid="A,B"` (or `lintIssue(data, { forbid })`): the same regex over the page's words, no `US` exemption. A hit has `kind: "forbidden"`. |
| production and development | mode | `data-invalid="second-person"`, `"forbidden-word"` or `"shape"` and the line `This card could not be shown.`; or `reportError(new SecondPersonError(...))` and an empty element when `data-dev` is on the card or an ancestor or `?dev` is in the address. `sg-issue-card-refused` carries `{ reason, words, hits, errors, detail }`. |
| 7 to 1 | contrast | Every text is `--sg-ic-ink` on `--sg-ic-paper`; the three skins only set those two properties. "no figure" is `--sg-text-faint`. The check reads every text element's computed colour. |
| tabular numerals | font feature | `font-variant-numeric: tabular-nums` on the card (Mukta's `tnum`). |
| 18 px at 390 px | size | A base of `max(18px, 1.125rem)`, every other size an `em` of one or more on a phone; the check reads every text element. |
| one window to a line | container query | Under 34rem of card width, each `dl` row becomes label and figure side by side. Wider, a column for each window with a caption over it. |
| A6 with a punch mark | print | `@media print`: 8pt, black on white, a radial-gradient ring at 3.5 mm, a ledger layout, the up and down word at 0.8em of a 1.1em figure (7 pt). From 150 mm wide: A4, 11pt, no mark. `@page sg-ic-sheet { margin: 0 }`. |
| 1080 by 1350 | fixed frame | `data-render="png"`: a fixed-size host, a ledger layout, 33 px type, shrunk a pixel at a time (not below 14) until nothing scrolls. |
| no radius, shadow or motion | invariant | None in the stylesheet (a Node test reads it) and none on any computed element (the check walks them and has a control that plants a radius). |
