# Ledger statement

`<sg-ledger-statement>` sets a statement as an entry in a ruled book. Each sentence sits on its own ruled line, and the one figure that matters is set in the display face and underlined twice, the way a column is totalled. Use it in place of a big number over a small label, for the single most important figure on a page.

It carries no built-in text. Sentences and figures come from your page, and the component formats them.

```html
<link rel="stylesheet" href="susegad/components/ledger-statement/ledger-statement.css">
<script type="module" src="susegad/components/ledger-statement/ledger-statement.js"></script>

<sg-ledger-statement>
  <p>This month the bakery took in <span slot="figure">₹1,84,250</span> across 412 orders.</p>
  <p>That is a little more than the month before.</p>
</sg-ledger-statement>
```

The stylesheet alone draws the ruled lines and the double rule, so the statement reads the same with JavaScript off.

## Three ways to populate it

- **As markup:** Write a `<p>` per sentence and wrap the figure in `<span slot="figure">`, leaving normal word spacing on each side.
- **From data:** Pass a data object in the browser or on a server:

```js
statement.data = { lines: [
  { before: 'This month the bakery took in', figure: { value: 184250, currency: '₹' }, after: 'across 412 orders.' },
  'That is a little more than the month before.',
] };
```

`statementMarkup(statementModel(data))` in `ledger-statement.core.js` returns the same paragraphs as one escaped string. It runs in Node or workers using only `core` number helpers, so server-rendered markup is adopted directly on hydration.

- **From a number (attributes):** Place a figure slot in markup and set `value` (plus `currency` for money) so the element formats the text through `core`'s `intl`:

```html
<sg-ledger-statement value="184250" currency="₹"><p>Took in <span slot="figure">0</span> today.</p></sg-ledger-statement>
```

## The figure: text or a number

The figure slot takes both, for two reasons. A page that has already written its figure, for example "£384" or "1,84,250", keeps it exactly as written, because those are its words and a library that reformatted them would sometimes be wrong. A page that holds a number gets the Indian way of writing it from `core`: "₹1,84,250", "₹1,23,45,678", "₹1,234.50" when there are paise, "12,34,567" for a count, and a thousands grouping for any currency that is not the rupee ("$48,250"). A string is always text. Only a number, or an object holding one, is formatted.

## What a statement must have

| | |
|---|---|
| Lines | One to eight, each 240 characters at most. |
| Figure | Exactly one, 32 characters at most. No figure, two figures or an empty one are refused. |
| Refusal | A statement that is refused draws nothing and fires `sg-ledger-statement-invalid { reason }`, where the reason is `no-lines`, `too-many-lines`, `bad-line`, `too-long`, `no-figure`, `two-figures` or `bad-figure`. A longer line is refused, never cut short. |
| A second figure in markup | Drawn as plain text, and the console says so once. |

## How the double rule is drawn

Two strips of the text ink, painted as the figure's own background, each 0.05 em thick with 0.085 em between them. Every length is in em of the figure, and each is rounded up to a whole pixel where the browser has `round()`, so a rule is never a blur and never fainter than one pixel.

It is drawn this way, and not as a border or a text underline, for four reasons:

- A `double` border or underline cannot be spaced, and browsers draw it differently.
- An inline SVG would be one more node for assistive technology, and it needs more markup.
- A background adds no node and no text, works with scripts off, and belongs to the inline figure, so when a figure wraps each line of it carries its own two rules.
- In em it scales with the text. At 200% text the rules are 4 px thick with 6 px between, where they were 2 px with 3 px (measured in `ledger-statement.check.mjs`).

The foot of the figure's box falls on the ruled line, so the lower rule covers the line's hairline: the total sits on the rule it totals. The sentences' line height is 2.7 em, rounded to a pixel, and it is also the spacing of the ruled lines, so the statement is always a whole number of lines tall and the words rest on the rules at any size.

## The lines and the figures

The sentences are in the body face with tabular figures, so counts in a sentence line up with the counts in the sentence above. The figure is in the display face, which has lining figures and proportional widths. A figure stands alone, and a column of figures that must line up should be set in the body face by the page.

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `value` | a number, written into the first figure slot through intl | absent |
| `currency` | a symbol or code (`₹`, `Rs`, `INR`, `$`, `£`): with `value`, the number is money | absent, so a count |
| `register` | `quiet`, `warm`, `playful` | inherited |

Property: `data`. Event, bubbling: `sg-ledger-statement-invalid { reason }`.

## Registers

| | Paper | Margin rule |
|---|---|---|
| quiet | the page's own surface | one hairline |
| warm | raised paper | two hairlines |
| playful | raised paper | a 4 px bar in the accent colour |

A statement uses static paper styling: zero border radius, shadow, filter, or motion in any register. Quiet is the baseline design, while warm and playful vary the surface and margin rule. Sentences, figures, and double underlines share the text ink colour across all three.

## Styling hooks

`--sg-ledger-measure` (the widest the statement gets, `40rem`). The piece reads `--sg-surface`, `--sg-surface-raised`, `--sg-text`, `--sg-rule-strong` and `--sg-accent` from the tokens. Under forced colours the ink and the rules take the system colours, and in print the statement is black on white with the rules kept.

## Accessibility

- It reads as plain sentences. The accessibility tree is one paragraph for each sentence, with the figure inside its sentence, and nothing is read twice. There is no role, no aria, no table and no figure role.
- The double rule is decorative: it is a background, so it has no node, and the stylesheet generates no text.
- The piece has no controls and takes no focus.
- With JavaScript off the markup is the page. The demo's recorded accessibility tree is `tools/a11y-baseline/packages__components__ledger-statement__demo.html.aria.yml`.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The piece draws no image. The ruled lines and the double rule are CSS backgrounds with no node, and the stylesheet generates no text (`ledger-statement.check.mjs`: "the double rule is decorative"). |
| 1.3.1 Info and relationships | Meets | One paragraph for each sentence, the figure inside its sentence, no role or table (`ledger-statement.check.mjs`: "the accessibility tree is plain paragraphs"). The demo's recorded tree is `tools/a11y-baseline/packages__components__ledger-statement__demo.html.aria.yml`. |
| 1.4.1 Use of color | Meets | Colour carries nothing. The figure is marked by its size, its face and the double rule, all of which show in one ink (`ledger-statement.check.mjs`: "AA on paper and on dark"). |
| 1.4.3 Contrast (minimum) | Meets | `ledger-statement.check.mjs`: "AA on paper and on dark" reads the painted words in 4 palettes, 2 themes and 3 registers, 4.5:1 or more; `ledger-statement.test.js` reads the tokens on both papers. |
| 1.4.4 Resize text | Meets | `ledger-statement.check.mjs`: "200% text" at 1440 px measures the figure, the two rules (4 px each with 6 px between) and the statement's height in whole ruled lines, with nothing sideways. |
| 1.4.10 Reflow | Meets | `ledger-statement.check.mjs`: "quiet 390" and the 30-character figure that wraps inside the statement, nothing scrolling sideways. |
| 1.4.11 Non-text contrast | Meets | The double rule is the text ink (9.5:1 or more) and the ruled lines are the strong rule colour (3.1:1 or more), read from painted pixels in 24 cells (`ledger-statement.check.mjs`: "AA on paper and on dark"). A control with the second rule removed fails it. |
| 1.4.12 Text spacing | Meets | Every length is in em and nothing has a fixed height (`ledger-statement.test.js`: "no text has a fixed pixel height"). The line height is already 2.7 times the text, above the 1.5 the criterion asks for, and letter and word spacing only make the sentences wrap sooner. |
| 4.1.2 Name, role, value | Meets | Native `p` and `span`. axe reports 0 violations at 1440 px quiet light, at 390 px playful dark and with JavaScript off (`ledger-statement.check.mjs`). |

**The page author owns:**

- The words: the sentences and the figure, in the language of the page, with `lang` on any part in another language.
- Putting only the one figure that matters in the figure slot.
- A figure that means what the sentence says: the piece sets it and does not check it.
- The viewport meta.

## Budget

| File | Bytes |
|---|---|
| `ledger-statement.js` | about 3.5 KB |
| `ledger-statement.core.js` | about 6.8 KB |
| `skins/*.js` | about 0.2 KB each |
| `ledger-statement.css` | about 6 KB |

The declared budget is 12 KB of JavaScript. Nothing runs per frame. The element reads its markup when it changes and animates nothing.

## Known limits

- The place of the double rule is measured for the library's two faces, Castoro for the figure and Mukta for the sentences. A page that sets other faces keeps the two rules, but the lower one may sit a pixel or two off the ruled line.
- A figure that wraps keeps two rules on each of its lines, and the lines of a wrapped figure are closer together than the ruled lines, so the second line sits against the rules of the first.
- A figure in the display face is proportional. Figures that must align in columns belong in a table.
- A page that forces its own line height with `!important` on the statement changes the lines but not the spacing of the ruled lines, so the words drift off the rules. Change `--ledger-pitch` instead.
