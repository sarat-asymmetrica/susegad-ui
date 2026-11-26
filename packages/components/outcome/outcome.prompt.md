# Outcome chips

## The prompt

Make a web component for recording an outcome with one tap. It wraps a real `<fieldset>` with a `<legend>` and native radios inside `<label>`s, so it posts as a form with JavaScript off and keeps the browser's arrow keys and grouping. Draw each label as a chip at least 48 px each way, with a ring that fills when the chip is chosen, and stretch the invisible radio over the whole chip so the input is the target. Give every chip, whatever it says, one set of colours: ink on raised paper with a strong edge when open, paper on ink with a filled dot when chosen. One option can be named quiet (the "nothing happened" choice); it is marked `data-quiet` for the page's use and the stylesheet never reads that mark, so it is never green, red or paler than the rest. Take the options as text, one per line or split by a bar, and make the form value from each label. Put every string in with `textContent`, so a label with markup in it shows as text. Three registers that change only the corner and edge weight: quiet is a small corner and a hairline, warm a rounder corner, playful a pill. Draw the focus ring from `:focus-visible` and also from a `data-kbd` mark the element sets on arrow, Tab and Space keys, because WebKit drops `:focus-visible` from a radio an arrow key has focused. Fire `sg-outcome { value, quiet }` when a chip is chosen. Under forced colours the chosen chip takes the system highlight.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| one tap, a native radio group | native first | `<fieldset>`, `<legend>` and `<input type="radio">` in `<label>`; the group is announced by its legend, the arrows move and choose, one name allows one choice, the form posts the value. |
| 48 px targets | hit area | The label is `min-block-size: 48px; min-inline-size: 48px`; the radio is `position: absolute` over the label's border box with `opacity: 0`, so the input measures the same as the chip. |
| options as text | pure core | `parseOptions` splits on newlines or `\|`, trims, drops empties and makes unique form values with `valueOf` (letters and digits of any script, hyphens between). |
| the quiet option | data | `outcomeModel` returns `quietValue` and `quiet: true` on one option. Nothing else about an option differs, and the model has no tone, class or colour field. |
| never styled good or bad | one colour set | `outcome.css` draws every chip from the same custom properties; nothing reads `[data-quiet]`. The check chooses each chip in turn in 24 palette, theme and register cells and compares computed colours. |
| posts as a form with JavaScript off | progressive enhancement | The written fieldset is the component; `outcome.css` draws it with `:has()` and no script. The check disables JavaScript, chooses a chip and submits. |
| text is data | `textContent` | Labels, the legend and the name are set as text, or escaped by `markup()`; `<img src=x onerror=...>` shows as characters. |
| the chosen chip is not colour alone | dot | `label::before` is a ring that fills with `currentColor` when `input:checked`. |
| focus visible | key mark | `:focus-visible` plus `sg-outcome[data-kbd] label:has(> input:focus)`; `outcome.js` sets `data-kbd` on arrow, Tab and Space keys and clears it on `pointerdown`. |
| tell the page | event | `sg-outcome` with `{ value, quiet }`, bubbling and composed. |

## Registers

| | Corner | Edge |
|---|---|---|
| quiet | `--sg-radius-1` | hairline |
| warm | `--sg-radius-2` | 1.5 px |
| playful | pill | 2 px, medium weight |

The colours are the same in all three.
