# Ornament

A decorative rule, repeating border, or static loading/status mark that renders custom artwork from a slot or `src` attribute, falling back to a plain 1 px hairline when omitted.

The component provides layout and reveal behaviour only (motif alignment, whole-tile border spacing, and single-pass stroke reveal) without shipping bundled illustrations. The demo's sprig, dot-dash, and wave SVGs are placeholder examples; supply product-specific artwork through the slot.

```html
<link rel="stylesheet" href="susegad/components/ornament/ornament.css">
<script type="module" src="susegad/components/ornament/ornament.js"></script>

<!-- a rule: a short motif centred on a hairline -->
<sg-ornament kind="rule" aria-hidden="true">
  <svg slot="art" viewBox="0 0 40 16" fill="none" stroke="currentColor"> … </svg>
</sg-ornament>

<!-- a border: the motif repeated along a baseline -->
<sg-ornament kind="border" src="/art/edge.svg" aria-hidden="true"></sg-ornament>

<!-- a still mark, with the words that say what is happening beside it -->
<sg-ornament kind="still" aria-hidden="true"></sg-ornament>
<p role="status">Fetching this week's bookings.</p>

<!-- nothing inside, no src: a plain hairline -->
<sg-ornament aria-hidden="true"></sg-ornament>
```

## Attributes

| Attribute | Meaning |
|---|---|
| `kind` | `rule` (the default), `border` or `still`. Anything else is a rule. |
| `src` | An address for the drawing, used when no `svg` or `img` is inside. http, https, a relative address or a `data:image/` address; a script address is ignored. If the file does not load, the piece becomes a plain hairline. |
| `register` | `quiet`, `warm`, or `playful` register styling. |

A drawing inside is an `svg` (or `img`) child, with `slot="art"` by convention. Give an `svg` a `viewBox`, so the piece can size it from its height. An `img` cannot inherit `currentColor`, so a `src` drawing needs a colour that reads on both light and dark, or use the slot.

## The three kinds

- **Rule:** a short motif centred on a hairline. The motif and the line share one centre line, and the motif sits at the middle.
- **Border:** the motif repeated along a baseline. It uses whole tiles only. The first and last tile sit flush with the edges, and the leftover width is shared out as the space between tiles, never less than 0.75 rem. At 390 px a 40 px tile gives 7 tiles in a 390 px box, and at 736 px it gives 14. A width too narrow for one tile draws none rather than a clipped half. It refits when the width or the size of the tile changes.
- **Still:** one mark for the calm or loading state. It draws once, the first time it is seen, with a stroke reveal that takes at most 1.2 seconds, and then the animation is cancelled and the mark stays as it is. It never loops. A `src` image is revealed with a wipe instead, because a stroke inside an image cannot be reached. With no drawing, the mark is a short hairline that draws the same way.

Under reduced motion, and in quiet, the still is shown complete from the first frame and no animation starts. A second still in the same view is a plain static mark with no reveal. A view is the document, or the nearest ancestor with `data-sg-view`. If the still that owns a view is removed (a swap, say), the next one added draws.

## Registers

| | Hairline | Rule and border | Still |
|---|---|---|---|
| quiet | one pixel in the strong rule colour | the drawing in soft text colour | shown complete, no reveal |
| warm | the same, tapering at its free ends | the same | drawn once over 1.1 s at the ink easing |
| playful | the same; a border's baseline is dashes | the drawing in the accent colour | drawn once over 0.9 s, then it settles up into place with a small overshoot |

Quiet shows the still complete because a calm state that draws itself is not calm, and quiet motion is only what a state requires.

## Styling hooks

`--sg-ornament-line` (the hairline colour), `--sg-ornament-ink` (the colour of a drawing that uses `currentColor`), `--sg-ornament-size` (the height of the motif), `--sg-ornament-gap` (the least space around a motif) and `--sg-ornament-space` (the space above and below). Each has a default from the tokens.

## Accessibility

The piece is decoration. It sets `aria-hidden="true"` on itself, never takes focus, has no role, no label and no title, and the demo's recorded accessibility tree holds nothing from it. Any `title` or `desc` inside a drawing is removed.

If a still stands for a loading state or a calm state, the meaning must come from somewhere else on the page: a visible sentence, ideally in a `role="status"` element, as in the example above. The mark alone tells a screen reader nothing, by design.

Without JavaScript the page still works. A drawing inside is shown as a rule on a hairline (a border shows one tile, a still shows its mark complete), and with no drawing it is a hairline. A `src` drawing needs script, and without it the hairline remains.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets with author's part | The piece is decoration: `aria-hidden`, empty `alt` on a `src` image, no title or label (`ornament.check.mjs`: "every ornament is aria-hidden"). When a mark stands for a state, the page author says the state in text. |
| 1.3.1 Info and relationships | Meets | The piece carries no information or structure and exposes nothing to assistive technology: `ornament.check.mjs` asserts no role, label, title or focusable child on any ornament, and the demo's recorded accessibility tree in `tools/a11y-baseline` holds nothing from them. |
| 1.4.1 Use of color | Meets | No colour carries meaning: a hairline and a drawing say nothing by their colour (`ornament.css`). |
| 1.4.3 Contrast (minimum) | Meets | The piece has no text. The demo's own text is 11.17:1 at the lowest in four palettes, two themes and three registers (`ornament.check.mjs`: "demo text is AA on paper and on dark"). |
| 1.4.4 Resize text | Meets | Sizes are in `rem`; `ornament.check.mjs`: "border at 200% text": a border refits whole and flush when the root font size doubles. |
| 1.4.10 Reflow | Meets | `ornament.check.mjs`: no sideways scroll at 390 px, and a border at 390 px holds 7 whole tiles. |
| 1.4.11 Non-text contrast | Meets | The plain hairline is the strong rule token, 3.45:1 at the lowest against its ground in four palettes, two themes and three registers (`ornament.check.mjs`: "the plain hairline is visible"); a planted fainter token reads 1.25:1 and fails the same clause. Decoration is exempt from this criterion, and the element renders the figure anyway. |
| 1.4.12 Text spacing | Not applicable | The component has no text. |
| 2.2.2 Pause, stop, hide | Meets | A still reveals once in at most 1.2 s and stops, so it is under the 5 second limit; `ornament.check.mjs`: the longest animation ends at 1100 ms, none repeats, and none is running 2 s later. |
| 2.3.1 Three flashes or below threshold | Meets | A stroke reveal and a wipe flash nothing (`ornament.js`); the reveal runs once. |
| 4.1.2 Name, role, value | Meets | No control, role or value; axe reports 0 violations closed, mid-reveal, dark, and with JavaScript off (`ornament.check.mjs`). |

**The page author owns:**

- Providing visible status text (for example inside `role="status"`) whenever a still mark indicates a loading or calm state, because the mark is hidden from assistive technology.
- Ensuring adequate artwork contrast whenever non-decorative meaning is intended.
- Setting `aria-hidden="true"` in initial HTML so server markup matches hydrated state before JavaScript runs.

## Budget

| File | Bytes |
|---|---|
| `ornament.js` | about 10.8 KB |
| `ornament.core.js` | about 4.6 KB |
| `skins/*.js` | about 0.3 to 0.5 KB each |
| `ornament.css` | about 5.7 KB |

The declared budget is 20 KB of JavaScript (16.3 KB used). Nothing runs per frame: a still starts its animations once and cancels them when they finish, and a border observes its width.

## Known limits

- A still's stroke reveal works on stroked geometry (`path`, `line`, `circle`, `rect` and the like). Filled shapes fade in on the beat of their stroke. A drawing made only of fills therefore fades rather than draws.
- A repeated border copies the drawing, so an `id` inside it is kept on the first tile only, and a `<use>` that refers to an `id` still works through the first tile.
- Changing the drawing inside the element after it is built is not followed. Set `src`, or add a new element.
- The still's reveal starts when it is first seen. A still that scrolls into view during a swap draws then, not at load.
