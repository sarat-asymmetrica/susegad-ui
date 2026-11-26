# Stat

*A figure with its unit, its label and the date it is as at. And a pair: two figures side by side, with nothing between them.*

`<sg-stat>` displays a single figure in document style: label, large tabular number, and `"as at"` date. `<sg-stat-pair>` places two stats side by side at identical size and colour without computing deltas, dividers, arrows, or adjectives. By design (ruling S1), pairing daily takings beside daily cost prevents the UI from nudging pricing decisions.

```html
<link rel="stylesheet" href="susegad/components/stat/stat.css">
<script type="module" src="susegad/components/stat/stat.js"></script>

<sg-stat id="floor" label="Cost of a working day" value="384" unit="gbp" as-at="2026-11-08"></sg-stat>

<sg-stat-pair role="group" aria-label="Takings and cost, two figures">
  <sg-stat label="Takings per working day" value="412" unit="gbp" as-at="2026-11-08"></sg-stat>
  <sg-stat label="Cost of a working day" value="384" unit="gbp" as-at="2026-11-08"></sg-stat>
</sg-stat-pair>
```

## The prompt

Make a stat for a document or a dashboard of public and personal numbers: a label, a figure with its unit, and the date it is as at, set as printed type with tabular numerals. Format the figure with the library's British figures (pounds, pence, pence per litre, per cent, percentage points, an index) so it is formatted once, the same on a server and in the browser. Make a pair layout that puts two stats side by side at exactly one size, one weight and one colour, stacked and still equal on a phone, with nothing between them: no divider, no generated text, no element, no words, no arrow, no difference and no comparative word anywhere in the pair. The pair computes nothing: pass two stats and it renders only those two. If extra elements are inserted, or if either stat compares the two figures, hide both figures and display a single notice line. Nothing moves.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| figure with its unit | pure core | `statModel()` in `stat.core.js` calls `intl.gb` `figure()`: `£384`, `198.58p/l`, `6.63%`, `0.4 pt`, `112.4`. `dp` fixes the decimals so two stats line up. |
| the date it is as at | pure core | `dateOf('2026-11-08')` writes "8 Nov 2026" with no locale lookup; the element wraps it in `<time datetime>`. A stat with no date is still shown and says `data-undated`; it never invents one. |
| formatted once, the same on a server | markup tree | `statParts()` returns a small tree; `statHtml()` writes it as an escaped string for a server, and the element writes the same tree as DOM. The check compares the two. With no script the server's text is already the truth. |
| read as words where the symbol is wrong | accessibility | For pence a litre and points the symbol is `aria-hidden` and the words ("198.58 pence a litre") are visually hidden text. |
| tabular numerals | font feature | `font-variant-numeric: tabular-nums` on the stat and its value. Mukta's default digits are proportional, so this is needed; its `tnum` is real. The check measures 111.11 and 100.00 at the same width, and measures them differently with it off. |
| side by side, then stacked, equal | grid | `sg-stat-pair` is a two-column grid of `minmax(0, 1fr)` columns, one column under 36rem. No rule picks a position (`:first-child`, `:nth-*`, `+`), and `stat.test.js` reads the stylesheet to prove it. |
| nothing between them | structure | The pair accepts exactly two `sg-stat` children, whitespace and comments. Another element or any words between or after them refuses the pair. The stylesheet draws no rule, border, fill or generated content in the pair. The check looks at the pixels of the gap and finds one tone. |
| computes nothing | pure rule | `pairModel(a, b)` returns `{ ok, reason, stats: [a, b], offences }` and nothing else. `stat.test.js` runs 2,000 seeded pairs and asserts every string in the output is one the two stats hold, in the order given. |
| no delta, arrow or comparative word | text lint | `lintPairText()` finds arrows and `±`, a number with a leading `+`, and whole words such as difference, gap, change, more, less, higher, lower, than, up, down, versus, compared, saving, shortfall. Whole words only, so "upholstery" and "download" pass. |
| hide both and say so | refusal | A refused pair sets `data-invalid` (`not-two-stats`, `compares` or `stat-invalid`), hides both stats, shows one plain line, writes one `console.error` and fires `sg-stat-pair-invalid`. Put it right and the figures return. |
| one colour, one size | tokens | Both values are `--sg-text`, the same size and weight, in every register and theme. The two are told apart by nothing but their labels. |

## Attributes (on `sg-stat`)

| Attribute | Values | Default |
|---|---|---|
| `label` | the words above the figure | required; a stat with no label is refused |
| `value` | a number | required; a stat with no `value` attribute is left exactly as written |
| `unit` | `gbp`, `pence`, `ppl`, `pct`, `pt`, `index` | required |
| `dp` | 0 to 6 | up to two decimals, trailing zeros dropped |
| `as-at` | `YYYY-MM-DD` | none: shown without a date and marked `data-undated` |
| `register` | `quiet`, `warm`, `playful` | inherited |

An `id` passes through untouched so external anchors can target a stat. A stat refused for a bad value, unit, or date shows `"Figure unavailable."` and sets `data-invalid`.

`sg-stat-pair` takes no component-specific attributes. Label it with `role="group"` and `aria-label` (or `aria-labelledby`) when the pair needs an accessible group name.

## Server rendering

```js
import { statHtml } from 'susegad/components/stat/stat.core.js';
statHtml({ id: 'floor', label: 'Cost of a working day', value: 384, unit: 'gbp', asAt: '2026-11-08' });
```

Write the result inside the page. With no script the figures read in full; with the script the element writes the same text again from the attributes.

## Registers

| | Look | Motion |
|---|---|---|
| quiet | a hairline above each stat | none |
| warm | a short laterite bar above each stat, on a pale rule | none |
| playful | each stat on a faint laterite tint with a radius, and the bar | none |

The registers differ in the ground and the mark above a stat, never in the figure's size, weight or colour, and never between the two stats of a pair. Nothing moves, so reduced motion changes nothing. At 390 px every text is at least 18 px.

## Accessibility

- Every text is at least 4.5:1 on its own ground (the check computes it on the real ground in all registers and both themes). Label and date use `--sg-text-soft`, the figure `--sg-text`.
- The figure is text, never an image. Pence a litre and points are read as words.
- Order is label, figure, date, so a screen reader hears what the figure is before it hears the number.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | There is no image, icon or drawn mark with meaning: the figure, label and date are text; the register's bar is a background with no words in it. `packages/components/stat/stat.check.mjs`: "a stat writes its label, value, unit and as-at date". |
| 1.3.1 Info and relationships | Meets | Label, value and date are separate blocks in that order, the date is a `<time datetime>`, and a pair is two stats the author may group with `role="group"` and a name. `stat.check.mjs`: axe with and without JavaScript, 0 violations. |
| 1.4.1 Use of color | Meets | Nothing is carried by colour: the two figures of a pair are one colour on purpose, and no state is shown by a hue. `stat.check.mjs`: "one colour, one size, equal widths" in every register and theme. |
| 1.4.3 Contrast (minimum) | Meets | `packages/components/stat/stat.check.mjs`: "every text is AA on its own ground" computes the colour of every text against its composited ground in 3 registers, 2 themes and 2 widths (lowest 4.5:1 or better). |
| 1.4.4 Resize text | Meets | Manual test, 2026-11-08: demo with the root font size at 200 percent, three registers, at 320 and 1280 px: document width 320 and 1280, no sideways scroll and no clipped text (throwaway Playwright script). |
| 1.4.10 Reflow | Meets | `stat.check.mjs`: "the page does not scroll sideways" at 320 and 390 px in all three registers; a pair stacks under 36rem. |
| 1.4.11 Non-text contrast | Meets | There is no control or graphic that carries meaning; the register bar and tint are decoration and nothing depends on them. `stat.check.mjs`: "nothing animates or transitions". |
| 1.4.12 Text spacing | Meets | Manual test, 2026-11-08: the WCAG text-spacing values (line height 1.5, letter 0.12em, word 0.16em, paragraph 2em) injected on the demo at 390 px, three registers: document width 390, 0 elements clipped (throwaway Playwright script). |
| 4.1.2 Name, role, value | Meets | Nothing to operate. A pair may be named by the author (`role="group"`, `aria-label`); the demo does. `stat.check.mjs`: axe, closed and on a refused pair, 0 violations. |

**The page author owns:**

- The label's words, and a label that says what the figure is (a figure with a vague label is still vague).
- That the date is true: "as at" is the date the figure was read, not the date of the page.
- Naming a pair with `role="group"` and `aria-label` when its two figures are a set.
- `lang` on text in another language (3.1.2).

## Known limits

- The comparative-word list is English and short on purpose. A label that really means "up" (a "set up fee") is refused; reword it. The structural guarantee does not depend on the list: a pair still holds only its two stats.
- The pair shows nothing between the two figures, so it cannot indicate whether they are equal or close.
- `sg-stat` formats with the British figures only (`gbp`, `pence`, `ppl`, `pct`, `pt`, `index`). Another unit is refused, not guessed.
