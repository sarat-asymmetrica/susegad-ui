# Stat

## The prompt

Make a stat for a document or a dashboard of public and personal numbers: a label, a figure with its unit, and the date it is as at, set as printed type with tabular numerals. Format the figure with the library's British figures (pounds, pence, pence per litre, per cent, percentage points, an index) so it is formatted once, the same on a server and in the browser. Make a pair layout that puts two stats side by side at exactly one size, one weight, and one colour, stacked and equal on mobile, with nothing between them: no divider, no generated text, no extra element, no arrow, no difference, and no comparative word anywhere in the pair. The pair computes nothing: pass two stats and it renders only those two. If extra nodes are inserted, or if either stat compares the two figures, hide both figures and display a single notice line. Nothing moves.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| figure with its unit | pure core | `statModel()` in `stat.core.js` calls `intl.gb` `figure()`: `£384`, `198.58p/l`, `6.63%`, `0.4 pt`, `112.4`. `dp` fixes the decimals. |
| the date it is as at | pure core | `dateOf('2026-11-08')` writes "8 Nov 2026"; the element wraps it in `<time datetime>`. No date is shown as none and marked `data-undated`. |
| formatted once, the same on a server | markup tree | `statParts()` returns a tree; `statHtml()` writes it escaped for a server; the element writes the same tree as DOM. |
| tabular numerals | font feature | `font-variant-numeric: tabular-nums`; the check measures 111.11 and 100.00 at one width. |
| side by side, then stacked, equal | grid | `sg-stat-pair` is two `minmax(0, 1fr)` columns, one column under 36rem; no rule picks a position. |
| nothing between them | structure | exactly two `sg-stat` children plus whitespace; anything else refuses the pair; the stylesheet draws nothing in the gap. |
| computes nothing | pure rule | `pairModel(a, b)` returns only the two stats; 2,000 seeded pairs in `stat.test.js` assert it. |
| no delta, arrow or comparative word | text lint | `lintPairText()`: arrows, `±`, a leading `+`, and whole words such as difference, gap, more, less, higher, than, up, down. |
| hide both and say so | refusal | `data-invalid`, both stats hidden, one plain line, one `console.error`, `sg-stat-pair-invalid`. |
| one colour, one size | tokens | both values `--sg-text`, same size and weight in every register. |
