# Cutout

`<sg-cutout>` turns any transparent PNG, WebP, or inline SVG illustration into a standing die-cut paper pop-up card. It wraps the silhouette in a crisp handmade-paper margin, adds a subtle cardstock thickness edge, casts a soft hinge shadow below, and can fold flat or pop upright along its bottom crease.

## Markup

```html
<sg-cutout foldable margin="6" edge="2">
  <img src="lantern.png" alt="Wrought-iron verandah lantern">
</sg-cutout>
```

| Attribute | Values | Default |
|---|---|---|
| `register` | `quiet`, `warm`, `playful` | inherited |
| `margin` | number (px, `0..14`) | `5` |
| `edge` | number (px, `0..6`) | `2` |
| `foldable` | boolean attribute | absent |
| `folded` | boolean attribute | absent (standing upright) |
| `reveal` | `ink`, `instant` | `instant` |

## Registers

| Register | Behaviour |
|---|---|
| `quiet` | Flat silhouette with no die-cut border, hinge lift, or motion |
| `warm` | Handmade-paper die-cut border, cardstock bevel, grounded hinge shadow, and fold toggle |
| `playful` | Same paper cutout with gentle bounded pointer-parallax tilt |

Under `prefers-reduced-motion: reduce`, cutouts stand flat and still with no tilt or transition.

## Accessibility

- Authored `<img>` alt text or `<svg>` accessible labels remain untouched in light DOM.
- The hinge shadow is decorative (`aria-hidden="true"`).
- When `foldable` is present, a native `<button>` controls fold/pop-up state with `aria-pressed` and explicit text ("Fold cutout flat" / "Pop up cutout").

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets with author's part | `packages/components/cutout/cutout.js` keeps the author's `<img>` alt or `<svg>` label intact and sets `aria-hidden="true"` on the cast hinge shadow. |
| 1.3.1 Info and relationships | Meets | `packages/components/cutout/cutout.js` preserves authored figure/image markup and renders the fold toggle as a native `<button>`. |
| 1.4.1 Use of color | Meets | `packages/components/cutout/cutout.js` announces fold state via `aria-pressed` and explicit button text ("Fold cutout flat" / "Pop up cutout"), never by colour alone. |
| 1.4.3 Contrast (minimum) | Meets | `packages/components/cutout/cutout.css` uses `--sg-text`, `--sg-text-soft`, and `--sg-surface-raised` tokens verified at 4.5:1+ in `packages/tokens/tokens.test.js`. |
| 1.4.4 Resize text | Meets | `packages/components/cutout/cutout.css` sizes caption and button typography in `rem` with fluid wrapping and no fixed height clipping. |
| 1.4.10 Reflow | Meets | Manual test, 2026-11-27: contact sheet at 390 px across all 3 registers and both themes shows zero sideways overflow; `packages/components/cutout/cutout.css` constrains media with `max-inline-size: 100%`. |
| 1.4.11 Non-text contrast | Meets | Focus outlines (`--sg-focus`) and borders (`--sg-rule-strong`) are tested at 3:1+ in `packages/tokens/tokens.test.js` and enforced in `packages/components/cutout/cutout.css`. |
| 1.4.12 Text spacing | Meets | `packages/components/cutout/cutout.css` uses flexible heights and `gap` spacing with no clipped containers. |
| 1.4.13 Content on hover or focus | Not applicable | No popovers or tooltips appear on hover or focus. |
| 2.1.1 Keyboard | Meets | `packages/components/cutout/cutout.js` uses a native `<button>` operable via Tab, Enter, and Space. |
| 2.1.2 No keyboard trap | Meets | `packages/components/cutout/cutout.js` introduces no modal trap or focus capture. |
| 2.4.3 Focus order | Meets | `packages/components/cutout/cutout.js` appends the toggle button after the cutout in natural DOM order. |
| 2.4.7 Focus visible | Meets | Verified by `tools/touch.check.mjs` (`--static`) against `:focus-visible` in `packages/components/cutout/cutout.css`. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | `packages/components/cutout/cutout.css` uses no `fixed` or `sticky` positioning. |
| 2.5.3 Label in name | Meets | `packages/components/cutout/cutout.js` sets no overriding `aria-label`, so button accessible name equals its visible text. |
| 2.5.8 Target size (minimum) | Meets | `packages/components/cutout/cutout.css` enforces `min-block-size: 38px` with `0.85rem` inline padding, exceeding 24 by 24 CSS px. |
| 4.1.2 Name, role, value | Meets | `packages/components/cutout/cutout.js` uses native `<button>` with `aria-pressed` and marks the shadow `aria-hidden="true"`. |

**The page author owns:**

- Meaningful `alt` text or SVG titles in the language of the page.

## With JavaScript disabled

The authored `<img>` or `<svg>` renders normally in document flow.
