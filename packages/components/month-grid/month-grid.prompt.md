# Month grid

## The prompt

Build a web component for monthly counts across years. `<sg-month-grid>` renders a semantic HTML `<table>` with year row headers (`<th scope="row">`), month column headers (`<th scope="col">`), and one figure per cell (`null` renders an empty cell with visually hidden `"No figure"`). Display input values verbatim without computed values: no heatmap shading, trend lines, totals, averages, differences, footer rows, charts, or default captions. Keep identical background and ink across every cell. When `label` is provided, render a visually hidden `<caption>`; when omitted, render no caption or accessible name. Format counts in `tabular-nums` with Indian digit grouping (`"1,250"`, `"12,34,567"`). In each month header, include the full month name in visually hidden text alongside two `aria-hidden="true"` short forms: three-letter abbreviations by default and single letters (`J F M A M J J A S O N D`) below 34 rem container width. Do not rely on `abbr`, `title`, or `aria-label` on `<th>` elements due to mobile screen-reader gaps. Keep the table orientation fixed rather than pivoting or converting to a list. When content exceeds container width, scroll horizontally inside the host container with `tabindex="0"` and a labelled region (when captioned) so keyboard users can scroll without horizontal page overflow. Server-rendered tables must work without JavaScript. Keep validation, number formatting, markup generation, and a test asserting no computed values pure and tested in Node.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| years down, months across, a number in each cell | a real `table` | A `th scope="row"` for each year, a `th scope="col"` for each month and for the year column, and a `td` for each count. |
| a null is a blank | `td.sg-mg-blank` | The cell shows nothing and holds visually hidden text ("No figure" by default, or the consumer's `blank`), so a screen reader says what the blank is. |
| no total, average, trend or shade | the model writes only the input | The table has the years' rows and twelve cells in each, and every number is one the consumer gave. Every cell has the one ground and the one ink. A test and the browser check each assert this and were written to fail first. |
| no default caption | `label` | Without a `label`, omit `<caption>` and table name; with one, render a visually hidden `<caption>` for assistive technology. |
| single letters on a phone | `@container (max-width: 34rem)` | The grid asks its own width, not the screen's. The three-letter form is hidden and the one-letter form shown, both `aria-hidden`. |
| a screen reader says the full month | `span.sg-vh` in the header | The accessible name of each month header is "January" to "December" at every width, read from the accessibility tree. |
| tabular figures | `font-variant-numeric: tabular-nums` | Mukta carries `tnum`, so every digit is the same width and the columns line up. |
| Indian grouping | `cellText()` through core's intl | 1250 reads "1,250" and 1234567 reads "12,34,567". |
| refused, not cut | `gridModel()` | No years, more than 60, a year that is not a whole number or is repeated, more than twelve months, a cell that is not a number, a label over 160 characters, odd month names or odd words each give a reason, and nothing is drawn. |
| the server's markup | `gridMarkup()` | The finished table as one escaped string, the same one the element writes from `data`. |
| wider than the box | `#fit()` | The element scrolls inside itself and gets `tabindex="0"`, and `role="region"` with an `aria-label` when the table has a caption. The page does not scroll. |
| a quiet object | CSS | No radius, shadow, filter, transform, transition or animation anywhere, in every register. |
