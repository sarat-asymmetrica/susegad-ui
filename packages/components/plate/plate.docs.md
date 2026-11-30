# Plate

`<sg-plate>` brings real photography and artwork into Susegad UI's paper world. It applies gentle paper grading, optional seeded deckled edges, an ink-to-wash reveal, and transparent atmosphere overlays (drifting sunbeams, monsoon rain, or warm steam) right over an authored `<img>`.

## Markup

```html
<sg-plate register="warm" grade="paper" deckle reveal="ink" atmosphere="sunbeam">
  <figure>
    <img src="verandah.jpg" alt="Afternoon light across a Fontainhas verandah">
    <figcaption>Fontainhas verandah, late October.</figcaption>
  </figure>
</sg-plate>
```

| Attribute | Values | Default |
|---|---|---|
| `register` | `quiet`, `warm`, `playful` | inherited |
| `grade` | `paper`, `dusk`, `raw` | `paper` |
| `deckle` | boolean attribute | absent |
| `reveal` | `ink`, `instant` | `instant` |
| `revealed` | boolean attribute | set automatically once revealed |
| `atmosphere` | `none`, `rain`, `steam`, `sunbeam` | `none` |
| `seed` | any string | image `alt` or `plate` |

## Registers

| Register | Behaviour |
|---|---|
| `quiet` | Clean hairline border, ungraded photograph immediately, no atmosphere canvas |
| `warm` | Paper grading, optional deckled mount, ink-to-wash reveal, and subtle atmosphere overlay |
| `playful` | Same paper mount with richer atmosphere contrast |

Under `prefers-reduced-motion: reduce`, plates reveal immediately and never start the atmosphere loop.

## Accessibility

- The author's `<img>` and `<figcaption>` remain intact in light DOM.
- The atmosphere `<canvas>` and tint layer carry `aria-hidden="true"` and `pointer-events: none`.
- When `reveal="ink"` is set, a native `<button>` lets keyboard and pointer readers toggle between the monochrome ink study and full wash colour at any time.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets with author's part | `packages/components/plate/plate.js` preserves the author's `<img>` and `alt` verbatim; tint and atmosphere canvas in `packages/components/plate/skins/atmosphere.js` carry `aria-hidden="true"`. |
| 1.3.1 Info and relationships | Meets | `packages/components/plate/plate.js` keeps `<figure>`, `<img>`, and `<figcaption>` intact and creates a native `<button>` when `reveal="ink"` is set. |
| 1.4.1 Use of color | Meets | `packages/components/plate/plate.js` communicates toggle state via `aria-pressed` and text ("View ink study" / "Reveal wash colour"). |
| 1.4.3 Contrast (minimum) | Meets | `packages/components/plate/plate.css` uses `--sg-text`, `--sg-text-soft`, and `--sg-surface-raised` tokens verified at 4.5:1+ in `packages/tokens/tokens.test.js`. |
| 1.4.4 Resize text | Meets | `packages/components/plate/plate.css` sizes caption and button text in `rem` with fluid heights and no text clipping. |
| 1.4.10 Reflow | Meets | Manual test, 2026-11-27: contact sheet at 390 px across all 3 registers and both themes shows zero sideways overflow; `packages/components/plate/plate.css` sets `inline-size: 100%; block-size: auto`. |
| 1.4.11 Non-text contrast | Meets | Focus outlines (`--sg-focus`) and borders (`--sg-rule-strong`) are tested in `packages/tokens/tokens.test.js` and styled in `packages/components/plate/plate.css`. |
| 1.4.12 Text spacing | Meets | `packages/components/plate/plate.css` uses fluid line heights (`1.45`) and unclipped flex/grid layout. |
| 1.4.13 Content on hover or focus | Not applicable | Nothing appears on hover or focus. |
| 2.1.1 Keyboard | Meets | `packages/components/plate/plate.js` renders a native `<button>` operable via Tab, Enter, and Space. |
| 2.1.2 No keyboard trap | Meets | `packages/components/plate/plate.js` introduces no modal or focus trap. |
| 2.2.2 Pause, stop, hide | Meets | `packages/components/plate/skins/atmosphere.js` pauses off-screen via `IntersectionObserver` and stays disabled when `ctx.motion === 'still'` or in `packages/components/plate/skins/quiet.js`. |
| 2.3.1 Three flashes or below threshold | Meets | `packages/components/plate/skins/atmosphere.js` draws continuous low-alpha drift with zero strobing or flashing. |
| 2.4.3 Focus order | Meets | `packages/components/plate/plate.js` appends the toggle button after the figure in natural DOM order. |
| 2.4.7 Focus visible | Meets | Verified by `tools/touch.check.mjs` (`--static`) against `:focus-visible` in `packages/components/plate/plate.css`. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | `packages/components/plate/plate.css` uses no `fixed` or `sticky` positioning. |
| 2.5.3 Label in name | Meets | `packages/components/plate/plate.js` sets visible text without overriding `aria-label`, keeping name and label identical. |
| 2.5.8 Target size (minimum) | Meets | `packages/components/plate/plate.css` enforces `min-block-size: 38px` with `0.85rem` inline padding, exceeding 24 by 24 CSS px. |
| 4.1.2 Name, role, value | Meets | `packages/components/plate/plate.js` uses a native `<button>` with `aria-pressed` and marks decorative layers `aria-hidden="true"`. |

**The page author owns:**

- Accurate `alt` text and captions in the language of the page.
- Choosing an atmosphere overlay that complements rather than obscures important photo detail.

## With JavaScript disabled

The authored `<figure>`, `<img>`, and `<figcaption>` render cleanly in normal document flow.
