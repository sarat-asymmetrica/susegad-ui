# Seal

`<sg-seal>` is the date-stamp ring that marks a sealed document: the name along the top, the date across the middle, the number below, and the first eight characters of the content hash along the bottom. It is a still picture in every register. The same core can also draw the seal as a square 512 px picture, with transparent corners or on solid cream, for a place that needs a picture file of it. It does not make an app icon: a product's own icon is its own drawing.

## Use

```html
<link rel="stylesheet" href="susegad/components/seal/seal.css">
<script type="module" src="susegad/components/seal/seal.js"></script>

<sg-seal name="Casa Exemplo" date="2026-12-02" number="0042" hash="a1b2c3d4e5f60718"></sg-seal>
```

Next to a line of text it is usually small:

```css
.seal-line sg-seal { --sg-seal-size: 3.5rem; }
```

Without JavaScript nothing is drawn. If the page already has the hash and date as words next to it (and it should), nothing is lost.

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `name` | who sealed it; any text | required |
| `date` | `2026-12-02`, or a date-time (`2026-12-02T09:00:00+05:30`) | required |
| `number` | any text: `0042`, `VQ-2026-1012` | required |
| `hash` | hex, at least 8 characters; an `sha256:` prefix is dropped; the first 8 show as `a1b2·c3d4` | required |
| `seed` | any text | the four fields together |
| `register` | `quiet`, `warm`, `playful` | inherited |

A date with no time is the calendar day as written. A date-time is read in `Asia/Kolkata` unless it carries an offset. A seal missing a field, or with a date that is not on the calendar, draws nothing, sets `data-invalid` and warns in the console. It never draws "undefined".

## The core, in Node

```js
import { sealSvg, toIcon, shortHash } from './seal.core.js';

sealSvg({ name, date, number, hash }, { register: 'quiet' });  // an <svg> string, 200 x 200 viewBox
toIcon({ name, date, number, hash, size: 512 });                // a square picture, transparent corners
toIcon({ name, date, number, hash, size: 512, maskable: true }); // solid cream, ring inside the 80% safe circle
```

`sealModel(input)` returns the measured layout (sizes, spacing, widths, whether the name was cut) without drawing. The element also has `seal.icon({ size, maskable })`, which returns the same square picture as a string.

A square picture with no fields given draws a neutral seal ("Sealed", 1 Jan 2026, No. 0001); pass the document's own name and a date.

## What input is accepted

- **Name and number are capped:** A name longer than 120 characters and a number longer than 40 are cut at that length and end in an ellipsis, so the drawing, the spoken label and the time it takes stay the same whatever is sent. The cap counts characters, not UTF-16 units, so an emoji or an Indian conjunct is never split.
- **Strict date types:** `date` accepts an ISO date (`2026-12-02`), an ISO date-time, or a `Date` instance. Bare numbers such as `20261202` or epoch milliseconds throw a `TypeError` because numeric strings are ambiguous between YYYYMMDD and timestamps. Years must fall between 1900 and 2999.
- **`idPrefix` is made plain:** The drawing's ids (and the `url(#...)` references to them) keep only letters, digits, underscores and hyphens from `idPrefix`. If nothing is left, the id is derived from the input as usual.

To make a PNG, draw the string in a browser: `img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)`, `drawImage` onto a canvas of the same size, `toBlob('image/png')`. `seal.check.mjs` does this and writes `.shots/seal/seal-icon-512.png` and `seal-icon-maskable-512.png`. The SVG names serif faces by system name (Times New Roman, Liberation Serif, Times), because a picture drawn as an image cannot load a page's web fonts; `textLength` keeps the layout the same whichever one is found.

## How long names lay out

The top arc is 261 units long (a 200-unit box). The name is set in capitals and fitted in this order:

1. Size 17, letter-spacing up to 0.14 em: a short name ("Casa Exemplo") sits at 17 with open spacing.
2. If spacing would go below zero, the next size down (15, 13, 11.5, 10, 9). The 40-character "Goa Association of Homestay Owners Ltd.!" lands at size 10.
3. At 9, spacing may tighten to minus 0.02 em.
4. Still too long: letters are dropped and an ellipsis added. The drawing shows the cut name; `<title>` and the accessible name carry all of it, up to the 120-character cap.

Indian-script names are capped at size 13 (the letters stand taller than capitals), never spaced, and flow at the font's own width.

## Registers

| | Ink | Shape |
|---|---|---|
| quiet | flat laterite | square, a 2.6 unit outer rule |
| warm | the same, with seeded specks and thin patches missing | the same |
| playful | as warm, a little more starved | outer rule 3.4 units, the whole ring tilted 2.5 to 4.5 degrees |

No register moves. Documents have no radius, no shadow and no motion.

## Accessibility

- The SVG is `role="img"` with an accessible name that reads as words: "Seal: Casa Exemplo, sealed 2 December 2026, number 0042, check code a1b2 c3d4". The same sentence is the `<title>`.
- The ink is the text step of laterite, `#A3482C`, 5.11:1 on cream `#F1EDE4`. The raw pigment `#B3563A` is 4.17:1 and misses AA, so it is not used. In dark mode the ink follows `--sg-accent-text` (5.13:1 on the dark surface). Both are asserted.
- Nothing animates, so reduced motion changes nothing.
- Forced colours: the ink becomes `CanvasText`.
- The ring text is tiny at small sizes; the facts are in the accessible name and, on a document, belong in a plain line beside it (the demo shows one).

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | `role="img"` and a sentence-long name on the SVG (`seal.js`, `seal.core.js` `label`); `seal.check.mjs` asserts every seal on the demo has it, 3 registers, 2 themes, 2 widths. |
| 1.3.1 Info and relationships | Not applicable | The seal is one picture with one name; it has no structure to convey (`seal.js`). |
| 1.4.1 Use of color | Meets | Colour is the ink only; every fact is also text in the accessible name (`seal.core.js` `label`), and `seal.check.mjs` reads it. |
| 1.4.3 Contrast (minimum) | Meets | `seal.test.js`, "contrast": 5.11:1 on cream, 5.13:1 in dark; the check reads the rendered ink against the page surface in every register and theme. |
| 1.4.4 Resize text | Meets | The seal is sized in `rem` (`--sg-seal-size`, `seal.css`) and scales with the root font size; the facts are also in the accessible name. |
| 1.4.10 Reflow | Meets | `seal.check.mjs`: no sideways scroll at 390 px in any register or theme; the seal is `max-inline-size: 100%`. |
| 1.4.11 Non-text contrast | Meets | The rules and rosette are the same ink as the text, 5.11:1 on cream (`seal.test.js`, "contrast"). |
| 1.4.12 Text spacing | Not applicable | The ring text is drawn at a measured length on a path (`seal.core.js`); the facts a reader can respace are in the accessible name and the page author's own line. |
| 2.3.3 Animation from interactions | Meets | Nothing animates (`seal.js`, `seal.css` have no motion); `seal.check.mjs` asserts `document.getAnimations()` is empty, and again under reduced motion. |
| 4.1.2 Name, role, value | Meets | A picture with a name (`seal.js`); no control. axe: 0 violations across the registers, themes and widths of the demo. |

**The page author owns:**

- Putting the sealed facts in words on the page as well: the seal is an emblem, and its ring text is small (the demo shows the line beside it).
- Passing the real name, number and hash.

## Budget

| File | Bytes |
|---|---|
| `seal.js` + `seal.core.js` | 19.2 KB |
| `skins/*.js` | 0.3 KB each |
| `seal.css` | 0.7 KB |

Nothing runs per frame; the SVG is written once and again only when an attribute changes.

## Credit

The round office seal and date-stamp of Indian receipts, permits and registered letters; the double rule and a ring of text is the shape every clerk's stamp pad knows. Tier: everyday.
