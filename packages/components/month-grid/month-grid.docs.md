# Month grid

`<sg-month-grid>` displays monthly counts across years. Rows represent years, columns represent months, and each cell holds one figure for metrics such as bookings, paid invoices, or orders.

It displays exact input figures without computed values: no heatmap shading, trend lines, totals, averages, or default captions. Numeric counts render directly, and `null` renders a blank cell.

```html
<link rel="stylesheet" href="susegad/components/month-grid/month-grid.css">
<script type="module" src="susegad/components/month-grid/month-grid.js"></script>

<sg-month-grid id="bookings"></sg-month-grid>
<script type="module">
  document.getElementById('bookings').data = {
    label: 'Studio bookings by month, 2024 to 2026',
    years: [
      { year: 2025, months: [2, 4, 8, 6, 5, 4, 3, 3, 5, 6, 4, 2] },
      { year: 2026, months: [3, 3, 7, 4, 4, 3, 2, 3, 3, 4, null, null] },
    ],
  };
</script>
```

## Two ways to fill it

- **As markup:** Render the table server-side so it works identically with JavaScript disabled. `gridMarkup(gridModel(data))` in `month-grid.core.js` returns an escaped HTML table using only `core` number helpers.

- **From data:** Set the `data` property in the browser to render the same table client-side.

## The data

| Field | What it is |
|---|---|
| `years` | A list of `{ year, months }`. `year` is a whole number, and each year appears once. `months` is a list of up to twelve numbers, January first, with `null` for a month that has no count. A short list is filled out with blanks. |
| `label` | Optional. It names the table for assistive technology and is never drawn. With no label the table has no caption and no name. |
| `names` | Optional. Twelve words for the months, for a page in another language. The short forms are the first three letters and the first letter of each word. |
| `yearLabel` | Optional. What a screen reader says for the top left header cell. The default is "Year". |
| `blank` | Optional. What a screen reader says for a blank cell. The default is "No figure". |

A zero is a zero and shows as `0`. A number is written with Indian grouping, so 1250 reads "1,250" and 1234567 reads "12,34,567". A cell that is not a finite number, a repeated year, more than twelve months, more than 60 years or a label over 160 characters is refused: nothing is drawn and the element sends `sg-month-grid-invalid` with a reason.

## What it never shows

No shading ladder, no trend line, no total, no average, no difference, no footer row and no graphic. Every cell has the same ground and the same ink. Two checks hold this. `month-grid.test.js` reads the finished markup and finds any number that is not one of the input's, any extra row or column, any footer and any graphic, and it also reads markup with each of those planted in it, so the check is known to fail. `month-grid.check.mjs` reads the page in a browser, counts the cells, reads the colour at the corner of every cell from the painted pixels and does the same on a grid the element drew from data. Each planted fault (`--break=total`, `average`, `trend`, `shade`, `caption`, `label`) turns its own clause red.

## On a phone

The table stays a table. Each month header holds the full month as visually hidden text, and beside it two short forms marked `aria-hidden="true"`: three letters (Jan) and one letter (J). The grid asks its own width, not the screen's. When its box is narrower than 34 rem it shows the single letters, J F M A M J J A S O N D, and otherwise the three letters. It works the same in a narrow column on a desktop.

The accessible name of a month header is the full month at both widths. The check reads it from the accessibility tree. The headers use neither `abbr`, `title` nor `aria-label`: the facts note on these pieces (in `docs/research/`, November 2026, section 3) found that `abbr` is not exposed by iOS Safari with VoiceOver and that `aria-label` on a header is poorly supported, while hidden full text is read.

If the numbers need more room than the box has, for example large counts across twelve months on a phone, or a long list of digits at 200%, the element scrolls sideways inside its own box. The page does not. With JavaScript the element then becomes keyboard focusable, so the arrow keys move it, and when the table has a label it also becomes a region with that name. The demo's three-year studio fixture (counts of one digit) fits a 390 px phone without scrolling, at normal text and at 200%. The demo's bakery grid, with 1,250 and 12,500 in it, scrolls inside its box at 390 px.

## Attributes and events

| | |
|---|---|
| `register` | `quiet`, `warm` or `playful`. Set by the page or by `data-register` on any ancestor. |
| `data` (property) | The data above. |
| `sg-month-grid-invalid` (event) | `{ reason }`, one of `no-years`, `too-many-years`, `bad-year`, `bad-months`, `bad-cell`, `too-long`, `bad-names` or `bad-word`. |

## Registers

| | Ground | Head rule | Year |
|---|---|---|---|
| quiet | the page's own surface | 1 px, in the text ink | the text ink |
| warm | raised paper | 2 px | the text ink |
| playful | the page's own surface | 3 px, in the accent colour | the accent text colour |

The numbers and the month headers keep one ink in every register, and every cell has the same ground.

## Styling hooks

`--sg-month-grid-measure` (the widest the grid gets, `46rem`). The piece reads `--sg-surface`, `--sg-surface-raised`, `--sg-text`, `--sg-text-soft`, `--sg-rule`, `--sg-accent` and `--sg-accent-text` from the tokens. Under forced colours the ink and the rules take the system colours, and in print the grid is black on white.

## Accessibility

- A real `table`, with `th scope="col"` for each month and for the year column, `th scope="row"` for each year, and `td` for each count. It never turns on its side and has no list alternative.
- The accessible name of each month header is the full month, from visually hidden text. The short forms are `aria-hidden`.
- A blank cell holds visually hidden text that says what it is, so a screen reader does not skip over it.
- Without a `label`, the table omits any `<caption>` and accessible name; with a `label`, it renders a visually hidden `<caption>`.
- The component has no interactive controls. When horizontally scrollable, it becomes keyboard focusable (`tabindex="0"`).
- Recorded demo accessibility tree: `tools/a11y-baseline/packages__components__month-grid__demo.html.aria.yml`.

### Pending promotion checks

A manual VoiceOver pass on iOS and TalkBack pass on Android swiping cell-to-cell across a 12-column row at 390 px. Previous research checks did not cover column-header announcements at narrow mobile widths (the most recent systematic mobile screen-reader test for column headers dates to February 2022), so real-device verification remains outstanding.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The grid draws no image and no graphic (`month-grid.check.mjs`: "no computed value is rendered" finds no `svg`, `canvas` or `img`). |
| 1.3.1 Info and relationships | Meets | A real table with row and column headers, read from the accessibility tree at 1440 px and 390 px, and with JavaScript off (`month-grid.check.mjs`: "1440 quiet", "the accessible name of each month header", "JavaScript off"). |
| 1.4.1 Use of color | Meets | Colour carries nothing: there is no shading and no colour coding, and every number has one ink (`month-grid.check.mjs`: "no shading ladder"). |
| 1.4.3 Contrast (minimum) | Meets | `month-grid.check.mjs`: "AA on paper and on dark" reads the painted numbers, years and month headers, the aria-hidden letters included, in 4 palettes, 2 themes and 3 registers, 4.5:1 or more. |
| 1.4.4 Resize text | Meets | `month-grid.check.mjs`: "200% text" at 1440 px and at 390 px. No cell cuts its words and no two numbers overlap. At 390 px the grid that needs more room scrolls inside its own box and the arrow keys move it. |
| 1.4.10 Reflow | Meets | The grid scrolls inside its own box, never the page, at 390 px and at 200% text (`month-grid.check.mjs`: "390", "200% text at 390"). A table is data in two dimensions, for which the criterion allows scrolling. |
| 1.4.11 Non-text contrast | Meets | The head rule is 3:1 or more against its ground in all 24 cells, lowest 4.37:1 (`month-grid.check.mjs`: "AA on paper and on dark"). The hairlines between rows are decoration: the numbers carry the meaning. |
| 1.4.12 Text spacing | Meets | `month-grid.check.mjs`: "text spacing" applies line height 1.5, letter spacing 0.12 em and word spacing 0.16 em at 1440 px and 390 px: nothing overlaps, no cell cuts its words, the page does not scroll sideways. |
| 2.1.1 Keyboard | Meets | A grid wider than its box takes focus and the arrow keys scroll it (`month-grid.check.mjs`: "200% at 390"). |
| 2.1.2 No keyboard trap | Meets | The scrolling grid takes focus only when it is wider than its box, and Tab leaves it as for any element. The arrow keys scroll it and nothing captures them (`month-grid.check.mjs`: "200% at 390"). |
| 2.4.3 Focus order | Meets | The grid is one tab stop, in the page's own order, and only when it scrolls. It has no tabindex above 0 (`tools/touch.check.mjs`). |
| 2.4.7 Focus visible | Meets | `month-grid.css` draws a 2 px outline on `:focus-visible` (`tools/touch.check.mjs`). |
| 2.4.11 Focus not obscured (minimum) | Meets | The grid sits in the page flow with nothing fixed over it, so a focused grid is not covered (`tools/touch.check.mjs`). |
| 2.5.3 Label in name | Not applicable | The grid has no visible label to match: its accessible name, when it has one, is the visually hidden caption and nothing is drawn. |
| 2.5.8 Target size (minimum) | Not applicable | There is no pointer target: the grid has no buttons or links, and the focusable scroll region is moved by keys, touch or wheel, not by pressing a control. |
| 4.1.2 Name, role, value | Meets | Native table elements. axe reports 0 violations at 1440 px quiet light, at 390 px playful dark, at 200% text with the grid scrolling and focused, and with JavaScript off (`month-grid.check.mjs`). |

**The page author owns:**

- The words: the label, the month names for another language, the blank, and the language of the page with `lang`.
- Counts that are real counts. The grid does not check what the numbers mean.
- The viewport meta.

## Budget

| File | Bytes |
|---|---|
| `month-grid.js` | about 3.2 KB |
| `month-grid.core.js` | about 5.2 KB |
| `skins/*.js` | about 0.2 KB each |
| `month-grid.css` | about 5 KB |

The declared budget is 12 KB of JavaScript. Nothing runs per frame. The element writes its table when the data changes and watches its own size so that it can become reachable when it scrolls.

## Known limits

- Large counts across twelve months do not fit a 390 px phone (the demo's bakery grid, with 1,250 and 12,500, needs 93 px more than the box has), so the grid scrolls inside its own box there. The numbers are never squeezed against one another. Where a count of three digits stops fitting has not been measured.
- A single letter is ambiguous to a sighted reader for J, M and A. The year heading and the order of the months make the columns clear, and a screen reader hears the full month. A page that wants more can pass its own `names` and style the short form.
- The short forms are the first letters of the names, which suits Latin scripts. A page in another script should check them.
- Without JavaScript a grid that overflows its box still scrolls, but it cannot take keyboard focus.
