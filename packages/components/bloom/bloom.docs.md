# Bloom

`<sg-bloom>` draws a flower head laid out with Vogel's model, starting with the zendu marigold. Use it to visualize a numeric count alongside its text total, as a generated avatar placeholder, or on a seeded greeting card.

## Use

```html
<link rel="stylesheet" href="susegad/components/bloom/bloom.css">
<script type="module" src="susegad/components/bloom/bloom.js"></script>

<!-- Seeded from a name: the same name always generates the same flower -->
<sg-bloom seed-from="Maria Fernandes" label="Maria's bloom" size="lg"></sg-bloom>

<!-- Exact count: 37 florets with the numeric total rendered beside them -->
<sg-bloom count="37" label="people registered"></sg-bloom>

<!-- Custom text: the illustration follows your copy -->
<sg-bloom count="12">12 volunteers have taken a stall.</sg-bloom>
```

When a count changes, change the attribute. The florets already placed stay where they are and one more arrives (or the outermost one leaves):

```js
document.querySelector('sg-bloom').setAttribute('count', registered);
```

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `kind` | `zendu` | `zendu` |
| `count` | a whole number, 0 or more | none: a full head of 144 and no number beside it |
| `seed`, `seed-from` | any text; a name works well. `seed-from` wins if both are given | `bloom` |
| `label` | what the bloom stands for | none |
| `size` | a number of pixels, `sm` (4rem), `md` (8rem), `lg` (14rem), or a CSS length | `md` |
| `register` | `quiet`, `warm`, `playful` | inherited |

The seed is hashed by the engine's `hashSeed`, so the same text gives the same bloom every time and a different text gives a different one. It is case sensitive: "Asha" and "asha" are two flowers.

## What assistive technology gets

The words come first, and the picture follows them. Exactly one of these holds:

| You write | The picture is | Beside it |
|---|---|---|
| words inside the element | hidden | your words |
| `count`, with or without `label` | hidden | the numeric total, plus the label if provided ("37 people registered") |
| `label` and no `count` | an image named by the label | nothing |
| none of these | decoration, hidden | nothing |

Numbers are never shown only in the illustration. A bloom with a count of 0 shows no florets and says "0".

## Accessibility

The text comes first and the illustration follows it: see "What assistive technology gets" above. The bloom takes no keyboard focus and is non-interactive.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | Exactly one of four cases holds (see "What assistive technology gets"): words you wrote with the picture hidden, a `count` written as text with the picture hidden, a `label` with no count as an image named by it, or decoration hidden. `packages/components/bloom/bloom.check.mjs`: "no words, no label: the picture is decoration", "a label and no count: the picture is an image with that name", "a count and a label: the number and label are text beside the picture, and the picture is hidden", "the author wrote the words: nothing is added beside them and the picture is hidden", and a control that fails the probe: "the aria probe can fail". |
| 1.3.1 Info and relationships | Meets | A count is text beside the picture, never only in it (`bloom.check.mjs`: "a count of zero is a number too, in text", "count 5 → 9: the text and the florets follow", "JavaScript off: the words the author wrote are plainly there"). |
| 1.4.1 Use of color | Meets | The count is a number in text; the florets are the same shape in every register and the head is a picture of the number, not a colour code. Forced colours draw the head in the text colour (`bloom.check.mjs`: "forced colours: the head is one system colour, edged in the page colour, with no tints"). |
| 1.4.3 Contrast (minimum) | Meets | The only text is the count and label the element writes, in the page's text colour. `bloom.check.mjs`: "axe, <theme>, the whole demo (<n> blooms, three registers): 0 violations" in light and dark, while the florets are arriving, in the middle of a press shiver, and with JavaScript off. |
| 1.4.4 Resize text | Meets | Manual test, 2026-10-07 (throwaway Playwright script): the demo page in quiet, warm and playful, with the root font size at 200 percent at 1280 px wide, and at 320 px wide (plain, and with the WCAG text-spacing values injected: line height 1.5, letter 0.12em, word 0.16em, paragraph 2em); the page was never wider than the screen (document scroll width minus window width was 0 in every case) and no box that hides its overflow had text running out of it. The clipping probe is coarse (it only sees boxes with `overflow: hidden`). |
| 1.4.10 Reflow | Meets | `bloom.check.mjs`: "phone width, <register>: no sideways scroll, even for a bloom asked to be 640 px wide". Manual test, 2026-10-07: the demo at 320 px in three registers, document scroll width 320 (see 1.4.4). |
| 1.4.11 Non-text contrast | Not applicable | The flower illustrates the text beside it: any count is written as text, and a `label` without a count names the picture as a standalone image rather than a data mark. No part of it is a control or state indicator requiring a 3:1 boundary. In forced colours the head is drawn in the text colour (`bloom.check.mjs`: "forced colours: the head is one system colour ..."). |
| 1.4.12 Text spacing | Meets | Manual test, 2026-10-07 (throwaway Playwright script): the demo page in quiet, warm and playful, with the root font size at 200 percent at 1280 px wide, and at 320 px wide (plain, and with the WCAG text-spacing values injected: line height 1.5, letter 0.12em, word 0.16em, paragraph 2em); the page was never wider than the screen (document scroll width minus window width was 0 in every case) and no box that hides its overflow had text running out of it. The clipping probe is coarse (it only sees boxes with `overflow: hidden`). |
| 2.2.2 Pause, stop, hide | Not applicable | Nothing runs for more than five seconds: a head grows once when first seen and the whole growth is over in under 1.5 s, then nothing is left running (`bloom.check.mjs`: "the whole growth is over in under 1.5 s, and each floret takes the calm duration of the register", "when it has grown, nothing is left running and no floret is left marked new"). Reduced motion and Save-Data show the finished head ("<what>: the finished head, no growth and no shiver"). |
| 2.3.1 Three flashes or below threshold | Meets | Each floret scales up once from its own base, one after another from the heart outward over under 1.5 s, and a press makes the outer ring rotate a few degrees over 280 ms, once per press (`packages/components/bloom/bloom.css`, `sg-bloom-grow` and `sg-bloom-shiver`; `bloom.check.mjs`: "the shiver is inside the touch contract: each floret under 300 ms", "and it lets go: nothing is left running"). Nothing flashes or repeats. |
| 4.1.2 Name, role, value | Meets | Image role named by `label`, or hidden when adjacent text conveys the count; takes no keyboard focus and exposes no interactive state (the press shiver is purely decorative). `bloom.check.mjs`: "axe without JavaScript: 0 violations" and the axe cells under 1.4.3. |

**The page author owns:**

- A `label` in the page's language, and `lang` on it if it differs from the page (3.1.2).
- Text describing what the count or illustration represents, in the page's language, whenever the bloom conveys meaning.
- The background colours behind the bloom, and avoiding placement beside deity imagery or in a puja setting (see "A note on the flower").


## Registers

| Register | What you see |
|---|---|
| quiet | One ink. The florets are dots in the text colour on the page. Still. |
| warm | The zendu in its own colours: ruffled orange or saffron petals, darker and redder at the rim, lighter at the heart, each over a dark crevice, lit from the upper left. Still. |
| playful | Same flower head growing outward from the centre on first view, with the outermost floret starting within 1.1 seconds regardless of count. Touch or click shivers the outer ring (280 ms per petal); decorative only, with no tab stop. |

Reduced motion and Save-Data show the finished head, with no growth and no shiver. Save-Data steps playful down to warm across components. A playful head below the fold waits, with its florets hidden, and grows when it scrolls into view.

In forced colours the head is drawn in the text colour, each petal edged in the page colour, without the tints.

## The cap

A bloom caps at 400 florets. Counts above 400 display the exact numeric total beside a 400-floret head: `count="600"` shows "600" and draws 400 florets.

Up to a full head of 144 florets, every head uses one scale, so a head of 37 is smaller rather than scaling fewer florets larger, and adding one never shifts existing florets. Past 144 the florets shrink to keep the head the same size, so changing the count there lays the head out again without animating growth.

## Events and the growth

`sg-bloom-grown` fires on the element once every floret of a growing head has arrived. While a head grows the element carries `data-state="growing"`.

Growth runs in CSS. Each floret gets `data-new` while expanding and waits `rank × --sg-bloom-step` before scaling up from its base, where rank is counted outward from the centre via `sibling-count() - sibling-index()` where supported, or `--i` elsewhere. Because the DOM runs from rim to centre so inner petals paint on top, both formulas match. Browser checks verify both the `sibling-index()` path and the `--i` fallback.

## Where it goes

- Greeting cards: seeded from the recipient's name, with custom copy, exported to PNG to keep or JPG to share. See the `greeting-card` recipe.
- Live registration or attendee counts on an event or sign-up page.
- Member avatar placeholders where a user has no photograph.

## A note on the flower

The zendu is drawn here as a flower, as a flower seller has it on a tray. Do not set it beside deity imagery or frame it as a puja element. If a client's festival or ceremony asks for flowers in that setting, the client leads and decides how they appear.

## Credit

The marigold's palette and petal come from the toran scene's `drawMarigold`, which brought them from the Susegad sketchbook. The layout is Vogel's 1979 model of the sunflower head. Motif tier: everyday.
