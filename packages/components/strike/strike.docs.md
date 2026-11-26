# Strike

An old line with a line through it, and the correction beneath it with its own date. The old text stays where it was, legible; nothing is edited in place. A booking record, an order log and a proposal's change history all want the same thing: the earlier words kept, the new words dated.

## Use

```html
<link rel="stylesheet" href="susegad/components/strike/strike.css">
<script type="module" src="susegad/components/strike/strike.js"></script>

<sg-strike>
  <del>Reception opens at 9 am.</del>
  <ins datetime="2026-11-08">Reception opens at 10 am.</ins>
</sg-strike>
```

The two children are the browser's own `<del>` (old) and `<ins>` (new). The `datetime` on `<ins>` is required and is the date of the correction (`2026-11-08`, or a full ISO time). With JavaScript off the browser still draws the old text with a line through it and the new text below it; the element adds the date line, the spoken labels and the checks.

Or set `strike.data = { old, new, date }` from script. Strings are always text: markup in them shows as the characters it is, and a `javascript:` string is not a link.

## What it draws

| Part | What | Notes |
|---|---|---|
| old | `del.sg-strike-old` | soft ink, a 1px line through it, 4.5:1 or more on every surface in every palette and theme |
| new | `ins.sg-strike-new` | full ink, beneath the old text |
| date | `time.sg-strike-date` | "Corrected 8 Nov 2026" (en-GB), machine-readable `datetime` |
| spoken | `span.sg-strike-sr` | real text before each part: "Previous: " and "Corrected: " |

A screen reader hears "Previous: Reception opens at 9 am." then "Corrected: Reception opens at 10 am." then the date. The recorded accessibility tree confirms this order.

## When it is refused

- **Missing or invalid date:** The element sets `data-invalid="no-date"`, displays `"Missing correction date; shown as plain text."`, renders both texts as written without strikethrough, and emits `sg-strike-invalid { reason }`.
- **Missing old or new text:** Sets `data-invalid="incomplete"`, displays `"Correction requires both original and updated text."`, and emits `sg-strike-invalid { reason }`.

## Registers

Strike uses static document styling with no border radius, box shadow, or motion in any register. Quiet renders the plain line; warm adds a fine ink rule on the left; playful uses a laterite rule. Legibility stays identical across all three.

## Limits

This component is read-only and includes no `contenteditable` or input controls. Author attribution and cryptographic sealing belong to `erratum` and `slip`; this component handles two strings and a date.

## Accessibility

Native elements first, text for every fact, and nothing that moves. The checks below are in `strike.check.mjs` and `strike.test.js`.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Not applicable | The strike is text and a date; it draws no picture and no icon (`packages/components/strike/strike.css`). |
| 1.3.1 Info and relationships | Meets | Native `<del>`, `<ins>`, and `<time datetime>`, with `"Previous: "` and `"Corrected: "` as real text (`strike.check.mjs` reads `deletion`, `insertion`, and `time` in order). |
| 1.4.1 Use of color | Meets | The old text is marked by a 1 px strikethrough and the spoken prefix `"Previous:"`, not by softer ink alone (`strike.test.js`, `strike.check.mjs`). |
| 1.4.3 Contrast (minimum) | Meets | `strike.test.js` computes 4.5:1 from token values for the struck text, the new text, and the date on every surface, palette, and theme (lowest 4.93:1); `strike.check.mjs`: "the lowest of 144 measured is 5.49:1" on painted pixels, with a planted pale grey as the control. |
| 1.4.4 Resize text | Meets | Sized in `rem` and `em` with no fixed heights (`strike.css`), so it scales with root font size. |
| 1.4.10 Reflow | Meets | `strike.check.mjs`: "390 px: nothing scrolls sideways, nothing clipped to hide it"; long words wrap (`overflow-wrap: anywhere`). |
| 1.4.11 Non-text contrast | Not applicable | No interactive control or meaningful graphic; the left rule in warm and playful is decorative. |
| 1.4.12 Text spacing | Meets | No fixed heights and no clipping in `strike.css`; text is in normal flow. Not separately run with the WCAG spacing values. |
| 4.1.2 Name, role, value | Meets | No control. The deletion and insertion carry their text as their name in the accessibility tree; axe: 0 violations in 6 theme and register cells, at 390 px and with JavaScript off (`strike.check.mjs`). |

**The page author owns:**

- The dates: giving each `<ins>` a real `datetime`. A missing or false date is shown as a visible refusal, but the date's truth is theirs.
- The words of the old and new text, and `lang` on text in another language (3.1.2).
