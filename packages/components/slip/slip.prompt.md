# Slip

## The prompt

Make a web component for a slip: one line of a public figures card, sealed on its own, that prints on an A7 page. It takes `{ line, seal, issueRef }` as JSON, in a child script or a `data` property. Style it with flat document rules: no radius, no shadow, no motion in any register. Show the issue it came from, the label, the figure large in tabular numerals, two change windows (3 months and 1 year) each as an arrow, a signed number and the change in words, the source and when it was retrieved, a seal line with the sealed time in London time and the first eight hex characters of the hash as the check code, a QR code of the check link, the check link printed and linked, and the closing line "Standard verification slip." Format every figure and change with the British figures helpers, never colour the changes, and make a rise and a fall identical. Put the text in full ink on paper for 7:1 contrast and keep every text at 18 px or more on a phone. Lint every string the element draws, plus its labels, for the whole words you, your, yours, we, our, ours and us in any case; in production mark the element `data-invalid="second-person"` and draw one plain refusal line, in development throw and draw nothing. Refuse incomplete data the same way. Print black on white at 7.5 pt so the slip fits one 74 by 105 mm page.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| one line, sealed on its own | data shape | `slipModel({ line, seal, issueRef })` returns a `view` of text and a `strings` list; the element only draws the view. |
| not UI, no radius, no shadow, no motion | document rules | `slip.css` sets `border-radius: 0`, `box-shadow: none` and `animation: none` on every descendant; the registers change paper and rule only. |
| arrow, signed number and words | `intl.gb.js` `change()` | `▲ +2.4%` is aria-hidden; "up 2.4 per cent" is the readable text. A zero change has no arrow. |
| a rise and a fall exactly alike | one code path | `windowRow` builds both windows from one function; the check compares their computed styles and arrow boxes. |
| tabular numerals | font feature | `font-variant-numeric: tabular-nums` on the slip; Mukta's `tnum` is real. |
| sealed time in London time | pure formatting | `sealedWhen` uses `Intl.DateTimeFormat` with `timeZone: 'Europe/London'`, so the machine's zone never shows. |
| check code | hash short form | `shortHash` takes the first eight hex characters, lower case. |
| lint every string | whole-word pattern | `lintStrings` runs a Unicode whole-word match for you, your, yours, we, our, ours and us over the strings of `view`; they are the strings the element draws. |
| mark it invalid in production | state | `data-invalid="second-person"`, the event `sg-slip-invalid { reason, words }`, one `p.sg-slip-refusal`. |
| throw in development | dev mode | `data-dev` on an ancestor or `?dev`: the setter throws and nothing is drawn. |
| 7:1 on text | contrast | Every text is `--sg-text` on the slip's paper; the check reads computed colours in 4 palettes x 2 themes x 3 registers. |
| 18 px at 390 px | type floor | Base `max(18px, 1.125rem)`; everything is `1em` or more. |
| prints at A7 | print | `@media print` at 7.5 pt in black; the page sets `@page { size: 74mm 105mm; margin: 0 }`; the check counts pages in a PDF. |
| QR code | `qr` | `<sg-qr register="quiet" value="...">`, radius and shadow zeroed. |

## Registers

| | Paper | Rule |
|---|---|---|
| quiet | the page's own | hairline edge |
| warm | raised cream | double rule on top |
| playful | raised cream | laterite rule on top, dashed cut line above the seal |

None of them moves.
