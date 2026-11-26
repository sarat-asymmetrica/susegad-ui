# Slip

A standalone, sealed line from a public figures card. It shows the figure, changes across two windows, source attribution, seal timestamp and verification link, and the closing line "Standard verification slip.". Styled with static flat surfaces (no border radius, shadow, or motion in any register) and sized for A7 print.

## Use

```html
<link rel="stylesheet" href="susegad/components/hand/hand.css">
<link rel="stylesheet" href="susegad/components/qr/qr.css">
<link rel="stylesheet" href="susegad/components/slip/slip.css">
<script type="module" src="susegad/components/slip/slip.js"></script>

<sg-slip>
  <script type="application/json">
    { "line": { "label": "Diesel at the pump", "unit": "ppl", "now": 198.58,
                "windows": { "m3": 2.4, "y1": -1.1 },
                "source": "DESNZ weekly road fuel prices, week of 2 Nov 2026. UK average.",
                "retrievedAt": "2026-11-08" },
      "seal": { "sealedAt": "2026-11-08T09:00:00Z", "hash": "f5ba808dde2ae658", "verifyUrl": "https://verify.example/s/ISS-0011-L01" },
      "issueRef": { "id": "ISS-0011", "title": "Issue 11, joinery, England" } }
  </script>
</sg-slip>
```

Or set `slip.data = { line, seal, issueRef }` from script. `fixtures/slip.json` is a complete example (the real diesel figure, with labelled placeholders for the windows, the issue and the seal); `fixtures/slip.second-person.json` is the seeded fault the tests refuse.

## Data

| Field | Meaning |
|---|---|
| `line.label`, `line.unit`, `line.now` | the series, its unit (`gbp`, `pence`, `ppl`, `pct`, `pt`, `index`, as in `intl.gb.js` `figure`) and the figure |
| `line.windows.m3`, `.y1` | the 3-month and 1-year change: a number (per cent), `{ delta, unit, placeholder }`, or nothing (the slip says "no figure"). `placeholder: true` adds the words "placeholder figure". |
| `line.source` | a string, or `{ text, url }` to link it |
| `line.retrievedAt` | the day it was read, shown as "Retrieved 8 Nov 2026." |
| `seal.sealedAt`, `seal.hash`, `seal.verifyUrl` | an ISO time (formatted in London time), a hex hash (the first eight characters show as the check code), an http or https link (printed, linked, and drawn as the QR code) |
| `issueRef` | `{ id, title }` of the issue the line came from |

## What it draws

The issue, label, figure, two windows (`▲ +2.4%` with "up 2.4 per cent"), source and retrieval date, seal line with QR code and verification link, and the closing line `"Standard verification slip."` (`tagline` overrides it and undergoes the same lint checks). Rises and falls use identical size, weight, and ink so colour never implies value judgment. Zero change renders `"no change"` with no arrow.

## The second-person rule

Every string the slip draws, and every label, is checked for the whole words `you`, `your`, `yours`, `we`, `our`, `ours` and `us`, in any case. A slip that fails:

- in production marks itself `data-invalid="second-person"`, fires `sg-slip-invalid` and shows one plain line: "This slip was refused: its wording addresses the reader."
- in development (`data-dev` on the slip or an ancestor, or `?dev` in the address) throws, names the words, and draws nothing.

Incomplete data (no figure, source, seal or issue) is refused the same way as `data-invalid="incomplete"`. Upper-case `US` (the country, as in "US crude" or "US$") is not the pronoun and passes; "us", "Us" and every other case are caught.

## Registers

| | Paper and ink | Motion |
|---|---|---|
| quiet | the page's own paper, a hairline edge | none |
| warm | raised cream paper, a double rule on top | none |
| playful | raised cream paper, a laterite rule on top, a dashed cut line above the seal | none |

The QR code is always drawn in the quiet skin: a document has no ornament, and a scanner prefers it. Nothing moves, so reduced motion changes nothing.

## Print

`@media print` sets the slip in black on white at 7.5 pt with a 26 mm QR code (2 CSS px, 0.5 mm, a module). Page size is the page's own: put `@page { size: 74mm 105mm; margin: 0 }` in the print stylesheet (the demo does), because a component stylesheet that set `@page` would reach every page that loads it. `slip.check.mjs` prints the demo with `page.pdf({ width: '74mm', height: '105mm' })` and asserts one page, then forces the slip to 200 mm tall to show the page counter can say two.

## Accessibility

- Every text colour is the full text token on the slip's paper: 9.5:1 or more in four palettes, both themes and all three registers, read from computed styles. The hand's softer greys are lifted to full ink on purpose.
- The figure and each change are in words for a screen reader ("198.58 pence a litre", "up 2.4 per cent"); the arrows and signs are hidden from it, and sighted readers see arrows, signs and words.
- 18 px floor at 390 px. Numerals are tabular.
- The check link is a 44 px target with a visible focus ring.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The QR code carries an accessible label (`"Verification link QR code"`) and the same URL appears as text beside it (`slip.check.mjs`). |
| 1.3.1 Info and relationships | Meets | An `article` named by the label; the windows are a `dl` of term and change (`slip.js`); `slip.check.mjs` reads the name and axe passes. |
| 1.4.1 Use of color | Meets | Colour carries no directional meaning: arrows, signs, and words carry every change, and rises and falls measure identically (`slip.check.mjs`). |
| 1.4.3 Contrast (minimum) | Meets | 9.55:1 at the lowest in four palettes, two themes and three registers (AAA, 7:1, asserted in `slip.check.mjs`); a planted faint grey reads 4.72:1 and fails the same measure. |
| 1.4.4 Resize text | Meets | Sizes are in `em` from a base of `max(18px, 1.125rem)`; the layout wraps rather than clips (`slip.css`). |
| 1.4.10 Reflow | Meets | `slip.check.mjs`: no sideways scroll at 390 px, nothing clipped. |
| 1.4.11 Non-text contrast | Meets | The edge and rules are the strong rule token (3:1 or more on every ground, `slip.css`); the focus ring is 2 px (`slip.check.mjs`). |
| 1.4.12 Text spacing | Meets | No fixed heights; text wraps in grid and flex children with `min-inline-size: 0` and `overflow-wrap` (`slip.css`). |
| 2.1.1 Keyboard | Meets | Every control is a native link. `packages/components/slip/slip.check.mjs`: "Tab visits every link in the page's order, once each".
| 2.1.2 No keyboard trap | Meets | `packages/components/slip/slip.check.mjs`: the same clause presses Tab once more after the last link and focus has left the slip.
| 2.4.3 Focus order | Meets | Links are in reading order and none has a `tabindex`; `packages/components/slip/slip.check.mjs`: the Tab order equals the document order of the links.
| 2.4.4 Link purpose (in context) | Meets | The check link's text is the address it goes to, after the sentence that says it is the check; the source link's text is the source's name (`slip.js`). |
| 2.4.7 Focus visible | Meets | A 2 px outline on `a:focus-visible` and a press state on `a:active` (`slip.css`); `packages/components/slip/slip.check.mjs`: "a focused link ... has a 2 px ring".
| 2.4.11 Focus not obscured (minimum) | Meets | Nothing is sticky or fixed inside the slip; `packages/components/slip/slip.check.mjs`: "a focused link is on screen, is not covered by anything" (`elementFromPoint` at the link's centre).
| 2.5.3 Label in name | Meets | Links are named by their own visible text, with no `aria-label` or `title`; `packages/components/slip/slip.check.mjs`: "each link is named by its own visible text".
| 2.5.8 Target size (minimum) | Meets | The verify link is a block 44 px tall and the source link is at least 24 px (`slip.css`); the check measures every link. `packages/components/slip/slip.check.mjs`: "each link is at least 24 px tall".
| 4.1.2 Name, role, value | Meets | Links and one labelled picture only; axe: 0 violations closed, with the link focused, with a refused slip, at 390 px, and without script (`slip.check.mjs`). |

**The page author owns:**

- Passing real figures, a real hash and a verify page that answers.
- The print stylesheet's `@page` size.
- Saying in the page why a slip was refused when that matters; the element shows one plain line.

## Budget

| File | Bytes |
|---|---|
| `slip.js` | about 5.4 KB |
| `slip.core.js` | about 5.9 KB |
| `skins/*.js` | 0.1 to 0.3 KB each |
| `slip.css` | about 5 KB |

It imports `hand` and `qr`, which carry their own budgets. Nothing runs per frame.

## Known limits

- The slip draws only with script. Without it the page shows nothing from the slip; a server that wants a no-script slip prints the slip's markup itself.
- The seal block is shown, not verified: the hash is checked only for shape. The verify page owns the check.
- Whole-word matching is English only; the lint does not read other languages.
