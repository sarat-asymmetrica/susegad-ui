# Series row

*One dated line of a series, for a list.*

`<sg-series-row>` renders a dated ledger row: the series label, current value, change since a reference date, source attribution and retrieval date, and either the tracked public series or `"No public source yet"`. Rises and falls use identical size, weight, and colour; the arrow and sign carry direction visually, and hidden text carries it for screen readers.

```html
<link rel="stylesheet" href="susegad/components/series-row/series-row.css">
<script type="module" src="susegad/components/series-row/series-row.js"></script>

<ul>
  <li>
    <sg-series-row label="Diesel" value="198.58" unit="ppl" change="-1.2" since="2026-10-05"
      source="DESNZ weekly road fuel prices" source-href="https://www.gov.uk/government/statistics/weekly-road-fuel-prices"
      retrieved="2026-11-08"
      follows="DESNZ diesel" follows-href="https://www.gov.uk/government/statistics/weekly-road-fuel-prices"></sg-series-row>
  </li>
  <li>
    <sg-series-row label="Van insurance" value="38" unit="gbp" change="0" since="2026-01-12"
      source="the owner's own policy" retrieved="2026-11-08" no-public-line value-hand="ink"></sg-series-row>
  </li>
</ul>
```

The row goes inside an `<li>`. It does not touch the list; set `list-style: none` on the `ul` yourself if you want no markers.

## The prompt

Make a dated series line for a list. It shows a label, a value with its unit, the change with an arrow, a sign and words, "since [date]", the source and the date it was retrieved, and either an optional "follows" link ("follows: DESNZ diesel") or `"No public source yet"`. Format numbers with the library's British figures so server and browser output match. Rises and falls render identically in size, weight, colour, and arrow width; the arrow and sign carry direction, and spoken text ("down 1.2 pence a litre") is available to screen readers. Zero change renders `"no change"` with no arrow. A change without a `"since"` date is withheld and flagged. Tabular numerals align columns vertically, and `value-hand` styles the value using `hand.css`. Server-rendered rows remain readable with JavaScript off. Quiet uses a bottom hairline, warm adds a dotted leader, and playful sets the value on a tinted tab with a laterite dot. Nothing moves, and mobile text stays at 18 px or larger.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| value with its unit | pure core | `rowModel()` in `series-row.core.js` calls `intl.gb` `figure()`: `198.58p/l`, `6.63%`, `£1,250`. `dp` fixes the decimals so a column lines up. |
| change with arrow, sign and words | pure core | `change()` from `intl.gb`: `{ arrow: '▼', sign: '−', text: '−1.2p/l', words: 'down 1.2 pence a litre' }`. The arrow and the sign always agree. `change-unit` lets a percentage series move in points (`+0.4 pt`). |
| rises and falls the same | one rule | The markup of a rise and a fall differs only in text; there is no direction attribute or class, and the stylesheet has no selector for one. The check compares colour, size, weight, style, background and the arrow's box, in every register and theme, and goes red when a colour or size is planted on either. |
| no change | pure core | A change that rounds to nothing at the decimals shown is "no change" with no arrow and no sign. |
| "since [date]" | pure core | `since` is `YYYY-MM-DD`, written "5 Oct 2026" in a `<time datetime>`. A change with no valid `since` is withheld and the row sets `data-issue="change-needs-since"` and writes one console warning. A `since` with no change is not shown. |
| source and retrieval date | pure core | "Source: DESNZ weekly road fuel prices, retrieved 8 Nov 2026"; the name is a link when `source-href` is a safe address (http, https, mailto, or a path on the same site). A row missing either part says so in `data-issue` (`unsourced`, `no-retrieved`) and prints what it has. |
| `"follows"` link or empty state | markup | `follows` (and `follows-href`) writes `"follows: DESNZ diesel"`; `no-public-line` writes `"No public source yet"`. With neither, nothing renders. Given both, `"follows"` wins and the row sets `follows-and-none`. |
| tabular numerals | font feature | `font-variant-numeric: tabular-nums`. Mukta's default digits are proportional, so it is needed. The check measures 111.11p/l and 100.00p/l at one width, and at different widths with it off. |
| read as words | accessibility | The visible change and, for pence a litre and points, the visible value are `aria-hidden`; visually hidden text carries the words. |
| the value may carry a hand | composition by markup | `value-hand="printed|pencil|ink"` sets the `hand` attribute on the value; load `hand.css` to style it. This piece does not import `hand`'s element. |
| works in a list | structure | The element sits in an `<li>`. No script needed to read it when a server wrote it with `rowHtml()`. |
| hand written, no script | progressive enhancement | A row with a `value` attribute rewrites its children from the attributes; a row without one is left as written. |

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `label` | the series | required |
| `value` | a number | required |
| `unit` | `gbp`, `pence`, `ppl`, `pct`, `pt`, `index` | required |
| `dp` | 0 to 6 | up to two decimals, zeros dropped |
| `change` | a number, signed | none |
| `change-unit` | as `unit` | the row's `unit` |
| `since` | `YYYY-MM-DD` | none (a `change` without it is withheld) |
| `source`, `source-href` | the name and its link | none (`data-issue="unsourced"`) |
| `retrieved` | `YYYY-MM-DD` | none (`data-issue="no-retrieved"`) |
| `follows`, `follows-href` | the public series it follows, and its link | none |
| `no-public-line` | boolean | off |
| `value-hand` | `printed`, `pencil`, `ink` | none |
| `register` | `quiet`, `warm`, `playful` | inherited |

An `id` passes through untouched. A row refused for a bad value, unit, or label shows `"Row unavailable."` and sets `data-invalid`.

## Server rendering

```js
import { rowHtml } from 'susegad/components/series-row/series-row.core.js';
rowHtml({ id: 'diesel', label: 'Diesel', value: 198.58, unit: 'ppl', change: -1.2, since: '2026-10-05', source: 'DESNZ', retrieved: '2026-11-08', follows: 'DESNZ diesel' });
```

## Registers

| | Look | Motion |
|---|---|---|
| quiet | a hairline under each line | none |
| warm | a dotted leader runs from the label to the value, as in a ledger | none |
| playful | a laterite dot before the label; the value on a faint tinted tab | none |

The text colours are the same in every register. Nothing moves, so reduced motion changes nothing. At 390 px every text is at least 18 px.

## Accessibility

- Every text, links included, is at least 4.5:1 on its own ground, measured in all registers and both themes.
- Direction is the arrow, the sign and the words; colour is not used for it at all.
- The links are native `<a>` with the library's focus ring.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The arrows are text glyphs with their words beside them for assistive technology; the dot and leader are background and border with no meaning. `packages/components/series-row/series-row.check.mjs`: "value with unit … read as 'down 1.2 pence a litre'". |
| 1.3.1 Info and relationships | Meets | A row in an `<li>` of a `<ul>`; dates are `<time datetime>`; links are `<a>`. `series-row.check.mjs`: "a row sits in an <li> of a <ul>", axe with and without JavaScript, 0 violations. |
| 1.4.1 Use of color | Meets | A rise and a fall are the same colour; direction is the arrow, the sign and the words. `series-row.check.mjs`: "a rise and a fall have the same size, weight, colour and arrow box" in every register and theme, and "probe goes red" on a planted colour. Links are underlined. |
| 1.4.3 Contrast (minimum) | Meets | `packages/components/series-row/series-row.check.mjs`: "every text is AA on its own ground" for every text of the demo (94 texts) in 3 registers, 2 themes and 2 widths; lowest 5.11:1. |
| 1.4.4 Resize text | Meets | Manual test, 2026-11-08: demo with the root font size at 200 percent, three registers, at 320 and 1280 px: document width 320 and 1280, no sideways scroll and no clipped text (throwaway Playwright script). |
| 1.4.10 Reflow | Meets | `series-row.check.mjs`: "the page does not scroll sideways" at 320 and 390 px in all three registers. |
| 1.4.11 Non-text contrast | Meets | No control or graphic carries meaning on its own; the links' focus ring is the library's 2 px outline. `series-row.check.mjs`: "Tab reaches the source and follows links in order, each with a visible outline". |
| 1.4.12 Text spacing | Meets | Manual test, 2026-11-08: the WCAG text-spacing values (line height 1.5, letter 0.12em, word 0.16em, paragraph 2em) injected on the demo at 390 px, three registers: document width 390, 0 elements clipped (throwaway Playwright script). |
| 2.1.1 Keyboard | Meets | Every control is a native link. `packages/components/series-row/series-row.check.mjs`: "Tab visits every link in the page's order, once each".
| 2.1.2 No keyboard trap | Meets | `packages/components/series-row/series-row.check.mjs`: the same clause presses Tab once more after the last link and focus has left the series-row.
| 2.4.3 Focus order | Meets | Links are in reading order and none has a `tabindex`; `packages/components/series-row/series-row.check.mjs`: the Tab order equals the document order of the links.
| 2.4.4 Link purpose (in context) | Meets | The links read "DESNZ weekly road fuel prices" and "DESNZ diesel", inside "Source:" and "follows:". `series-row.check.mjs`: "'follows: DESNZ diesel' is a link, and so is the source". |
| 2.4.7 Focus visible | Meets | A 2 px outline on `a:focus-visible` and a press state on `a:active` (`series-row.css`); `packages/components/series-row/series-row.check.mjs`: "a focused link ... has a 2 px ring".
| 2.4.11 Focus not obscured (minimum) | Meets | Nothing is sticky or fixed inside the series-row; `packages/components/series-row/series-row.check.mjs`: "a focused link is on screen, is not covered by anything" (`elementFromPoint` at the link's centre).
| 2.5.3 Label in name | Meets | Links are named by their own visible text, with no `aria-label` or `title`; `packages/components/series-row/series-row.check.mjs`: "each link is named by its own visible text".
| 2.5.8 Target size (minimum) | Meets | The links are inline in the row's own lines and are 24 px tall as set (`series-row.css`), so the rule is met by size and not only by the inline-link exception. `packages/components/series-row/series-row.check.mjs`: "each link is at least 24 px tall".
| 4.1.2 Name, role, value | Meets | Native links in a native list; nothing else to operate. `series-row.check.mjs`: axe, closed, 6 combinations of register and theme, and with no JavaScript, 0 violations. |

**The page author owns:**

- The label's words, the source's name and the dates, in the language of the page, and `lang` on text in another language (3.1.2).
- That `retrieved` is the date the figure was read, and `since` the date the change is measured from.
- An accurate `follows` link: output `"No public source yet"` rather than naming a series that does not track the cost.
- Putting the row in an `<li>` of a list.

## Known limits

- The element does not align columns across rows; each row is its own grid. The value is right-aligned and tabular so figures in a list line up at their right edge.
- A change figure is the amount the page gives it. The row does not compute a change from two values; give it the number.
- Only the British figures are formatted (`gbp`, `pence`, `ppl`, `pct`, `pt`, `index`). Another unit is refused, not guessed.
- A value with a pencil hand wears the hand's generated "(AI)" after the value when `hand.css` is loaded. Use a line of text with `sg-hand-line` for a signed sentence.
