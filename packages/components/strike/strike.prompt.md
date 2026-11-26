# Strike

## The prompt

Make a web component for a struck-through line and its correction. It wraps two children: the old text in a `<del>` and the new text in an `<ins datetime="YYYY-MM-DD">`. The old text stays on the page, legible, with a 1 px line through it, in soft ink that still meets 4.5:1 on every surface; the new text sits beneath it in full ink with its own date, "Corrected 8 Nov 2026" in British English. The date is required: with none, or an invalid day, mark the element `data-invalid="no-date"`, render one plain visible line saying so, and show both texts as plain text. A screen reader hears "Previous: " before the old text and "Corrected: " before the new, as real text. Strings are plain text, never markup. Never edit in place: no contenteditable, no input. No radius, no shadow, no motion in any register; the registers change only a left rule.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| old text, new text | children | `<del>` and `<ins datetime>`; `strikeModel({ old, new, date })` is the pure core and `strike.data` sets them from script. |
| stays legible with a line through it | style | `.sg-strike-old` is `--sg-text-soft` with `text-decoration: line-through`, 1px. `strike.test.js` reads the CSS and computes contrast for every palette, theme and surface. |
| carries its own date | `dateOf`, `onDate` | an ISO date is required; shown as `<time datetime>` "Corrected 8 Nov 2026" in en-GB, read in UTC. |
| missing date is visible | state | `data-invalid="no-date"`, `p.sg-strike-refusal`, event `sg-strike-invalid { reason }`. |
| hears "Previous: ... Corrected: ..." | spoken text | `span.sg-strike-sr` with `STRUCK` and `REPLACED`, before each text. |
| never edits in place | no editing | no contenteditable, no form control; the element replaces its children only from the model. |
| text is data | `textContent` | markup and `javascript:` strings render as characters. |
