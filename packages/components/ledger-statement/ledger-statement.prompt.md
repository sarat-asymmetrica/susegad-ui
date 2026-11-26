# Ledger statement

## The prompt

Build a web component for a statement formatted as a ruled ledger entry. `<sg-ledger-statement>` renders one `<p>` per sentence, each aligned to a repeating horizontal rule spaced to match the line height. One word or number in the statement sits in `slot="figure"`, set larger in the display face with a double underline like a totalled column, its lower rule flush with the baseline hairline. Paint the double underline as background gradients on the figure rather than a CSS `border` or `text-decoration`, sized in `em` and rounded up to whole pixels so rules scale cleanly at 200% zoom and follow wrapped text. Accept either preformatted text (rendered verbatim) or a numeric `value` formatted via `core` `intl` with Indian digit grouping (`"₹1,84,250"` or `"12,34,567"`). Restrict each statement to one figure: strip extra figure slots back to plain text and warn once. Expose plain paragraphs to screen readers with no extra roles, tables, images, generated text, or duplicate announcements. Use static paper styling with zero border radius, shadow, filter, or motion in any register, and identical static rendering without JavaScript. Keep figure formatting, validation, HTML generation, and em rule geometry pure and tested in Node.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| one sentence to a ruled line | a `p` for each sentence, and a repeating gradient | The host's line height is 2.7 em of its text, rounded to a whole pixel, and the same length is the pitch of a gradient of hairlines. The statement is always a whole number of ruled lines tall. |
| a figure in the display face | `[slot="figure"]` | An inline span in the display face at 1.9 em, with a line height small enough that it never makes its line taller than a ruled line. |
| underlined twice, the way a column is totalled | two gradient strips on the figure's background | Each strip is 0.05 em thick with 0.085 em between, rounded up to whole pixels, and the foot of the figure's box falls on the ruled line. Not a `border` and not `text-decoration`. |
| survives 200% text | em throughout | The rules, the gap, the figure and the line height all scale with the text, so the pair keeps its proportion and stays clear of the next line. |
| Indian grouping and the rupee | `figureText()` through core's intl | A number gives "₹1,84,250" with a currency, "12,34,567" without, and "$48,250" for a currency that is not the rupee. A string is the page's own words and is kept exactly. |
| refused, not cut | `statementModel()` | No figure, two figures, no lines, a bad figure, more than eight lines, a line over 240 characters or a figure over 32 characters each give a reason, and nothing is drawn. |
| the server's markup | `statementMarkup()` | A `p` for each sentence with the figure in its slot, escaped, the same string the element writes from `data`. |
| a screen reader gets sentences | plain paragraphs | No role and no aria. The double rule has no node, and the stylesheet generates no text. |
| one figure | `#tidy()` | A second figure slot loses its slot and is plain text, and the console says so once. |
| static styling | CSS | Zero radius, shadow, filter, transform, transition, or animation across all registers. |

## Registers

| | Paper | Margin rule |
|---|---|---|
| quiet | the page's own surface | one hairline |
| warm | raised paper | two hairlines |
| playful | raised paper | a 4 px bar in the accent colour |

The sentences, the figure and the double rule are the text ink in all three. The ruled lines are the strong rule colour, 3:1 or more on every ground.
