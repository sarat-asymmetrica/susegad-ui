# Receipt

## The prompt

Build a web component for a dated list of grants, purchases, and usage, plus a single time-stamped receipt layout. `<sg-receipt>` formats entries like ledger back pages rather than a multi-column pricing table. In list layout, render a paragraph showing the balance (`"Balance: 186 credits"`), followed by an ordered list of entries in exact input order without sorting. Each item renders date (`<time>` with full month name), entry kind, figure, unit, and optional note in consistent visual and DOM order both wide and stacked. Lay out list items on a five-column grid with subgrid rows so numeric figures share one right-aligned column in tabular numerals (`tabular-nums`). Below 34 rem container width, stack each line in order (date, then kind/figure/unit, then note). Never use `<table>`. Capitalized kind words (`Granted`, `Bought`, `Used`, or custom) alone distinguish additions from deductions: use identical colours, no +/- signs, no icons, and no kind-differentiated visual classes. Never compute running balances or totals from entries. In `single` layout, render a title and a `<dl>` whose first row is `"Date & time"`, formatted to the second with explicit time zone (`"Monday 9 November 2026, 08:31:07 UTC"` or `"UTC+05:30"`), followed by item rows. Format timestamps in the provided IANA time zone (defaulting to `UTC`, never the local browser zone) so output stays consistent everywhere. Use Indian digit grouping for counts and rupee formatting when `currency: '₹'`. Use static paper styling: zero border radius, shadow, filter, or motion in any register. Server-rendered markup must read identically with JavaScript disabled, with plain, direct defaults. Keep validation, formatting, time zones, and HTML generation pure and tested in Node, including tests verifying that injected styles, signs, or colour classes fail the markup audit.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| a dated list, as the back pages of a book | `ol` and `li`, a grid and a subgrid | A margin hairline after the date column, one hairline under each line, a head rule over the list, and no table. |
| the balance in words | `receiptMarkup()` | A paragraph from the `words.balance` sentence, with `{balance}` replaced by the figure in the display face and the unit after it. |
| in the order given | the model keeps the order | The piece never sorts. The document order is the date, kind, figure, unit and note, and the check asserts it is the order on the page. |
| the word carries it | `kind` | The kind is written with a capital and is the only difference between lines. There is no colour, sign, icon or class by kind, only a `data-kind` hook the consumer may use. |
| figures that line up | `tabular-nums` and a subgrid | Mukta's `tnum` gives every digit one width, and the figure column ends on one right edge. The balance is one figure in Castoro, which has no tabular figures and needs none. |
| a unit that agrees | `unit: { one, other }` | "1 credit", "2 credits". A string unit is used for every amount. |
| Indian grouping, money | `amountParts()` through core's intl | 1250 gives "1,250" and 1234567 gives "12,34,567"; with `currency: '₹'`, "₹1,250". |
| a single receipt with its time | `layout: 'single'` | A title, then "Date & time" with the moment to the second and its zone, then the lines the data gave, as a description list. |
| the zone, always | `zoneLabel()` | "UTC", "UTC+05:30", "UTC-08:00". Defaults to UTC, never the reader's zone. |
| narrow | `@container (max-width: 34rem)` | Each line stacks in the same order. The single receipt's labels sit above their values. |
| refused, not cut | `receiptModel()` | A bad balance, entry, date, kind, amount, note, unit, currency, zone, word or item, more than 500 entries, or a too-long label gives a reason, and nothing is drawn. |
| the server's markup | `receiptMarkup()` | The finished markup as one escaped string, the same one the element writes from `data`. |
| a paper object | CSS | No radius, shadow, filter, transform, transition or animation anywhere, in every register. |
