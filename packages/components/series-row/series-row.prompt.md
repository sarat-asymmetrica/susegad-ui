# Series row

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
