# Leporello

`<sg-leporello>` is a concertina Z-fold pleated brochure inspired by accordion-folded travel maps and artist books. Panels alternate between mountain and valley folds with directional crease shading, compressing like pocket paper and pulling flat into a full panoramic strip.

## Markup

```html
<sg-leporello open="0.68" label="Mandovi crossing brochure">
  <div data-panorama><svg viewBox="0 0 1600 360">...</svg></div>
  <section data-panel><h3>Panaji quay</h3><p>Morning mist lifts off the laterite ramp.</p></section>
  <section data-panel><h3>Mid-channel</h3><p>Current lines soften beneath the keel.</p></section>
  <section data-panel><h3>Betim jetty</h3><p>Bicycles roll onto warm red earth.</p></section>
  <section data-panel><h3>Reis Magos</h3><p>Whitewashed walls catch the salt breeze.</p></section>
</sg-leporello>
```

| Attribute | Values | Default |
|---|---|---|
| `register` | `quiet`, `warm`, `playful` | inherited |
| `open` | number from `0` (folded) to `1` (flat panorama) | `0.68` |
| `label` | accessible region name | `Leporello pleated fold` |
| `data-panorama` | child element or image URL for continuous multi-panel artwork | optional |

## Registers

| Register | Behaviour |
|---|---|
| `quiet` | Flat crisp panel row with hairline dividers and zero crease shadows |
| `warm` | Pleated 3D mountain/valley facets with directional crease shading and drag-to-unfold |
| `playful` | Tactile pleated strip with lively transition feel |

Under `prefers-reduced-motion: reduce`, panels always display flat and still.

## Accessibility

- Every panel stays real light-DOM markup readable with or without JavaScript.
- Native button, range slider, and keyboard controls (`ArrowLeft`, `ArrowRight`, `Home`, `End`, `Enter`, `Space`) operate the fold state without pointer dragging.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets with author's part | Crease shading overlays in `packages/components/leporello/leporello.js` carry `aria-hidden="true"`; authors supply text and image `alt` inside panels. |
| 1.3.1 Info and relationships | Meets | `packages/components/leporello/leporello.js` sets `role="region"`, preserves semantic `<section>` panels, and renders native `<button>` and `<input type="range">` controls. |
| 1.4.1 Use of color | Meets | `packages/components/leporello/leporello.core.js` (`pleatLabel`) announces fold state in text alongside slider value. |
| 1.4.3 Contrast (minimum) | Meets | `packages/components/leporello/leporello.css` uses `--sg-text`, `--sg-text-soft`, and `--sg-surface-raised` tokens verified at 4.5:1+ in `packages/tokens/tokens.test.js`. |
| 1.4.4 Resize text | Meets | `packages/components/leporello/leporello.css` grows cards vertically with content and wraps controls via `flex-wrap`. |
| 1.4.10 Reflow | Meets | Manual test, 2026-11-27: contact sheet at 390 px across all 3 registers and both themes stacks panels vertically with zero horizontal overflow (`packages/components/leporello/leporello.css`). |
| 1.4.11 Non-text contrast | Meets | Focus outlines (`--sg-focus`) and borders (`--sg-rule-strong`) are verified in `packages/tokens/tokens.test.js` and styled in `packages/components/leporello/leporello.css`. |
| 1.4.12 Text spacing | Meets | `packages/components/leporello/leporello.css` uses fluid padding and `line-height: 1.5` without clipped heights. |
| 1.4.13 Content on hover or focus | Not applicable | No popovers appear on hover or focus. |
| 2.1.1 Keyboard | Meets | Keyboard stepping verified in `packages/components/leporello/leporello.test.js` alongside native button and range slider in `packages/components/leporello/leporello.js`. |
| 2.1.2 No keyboard trap | Meets | `packages/components/leporello/leporello.js` creates no focus trap. |
| 2.4.3 Focus order | Meets | `packages/components/leporello/leporello.js` places the stage ahead of controls in natural DOM order. |
| 2.4.7 Focus visible | Meets | Verified by `tools/touch.check.mjs` (`--static`) against `:focus-visible` rules in `packages/components/leporello/leporello.css`. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | `packages/components/leporello/leporello.css` uses no `fixed` or `sticky` positioning. |
| 2.5.3 Label in name | Meets | `packages/components/leporello/leporello.js` names the toggle button from its visible label and sets `aria-label="Concertina unfold amount"` on the slider. |
| 2.5.7 Dragging movements | Meets | `packages/components/leporello/leporello.js` pairs drag-to-unfold with a single-click Fold/Unfold button, native range slider, and keyboard arrow stepping. |
| 2.5.8 Target size (minimum) | Meets | `packages/components/leporello/leporello.css` enforces `min-block-size: 38px` with `0.85rem` inline padding, exceeding 24 by 24 CSS px. |
| 4.1.2 Name, role, value | Meets | `packages/components/leporello/leporello.js` uses native button/range semantics and `aria-live="polite"` status. |
| 4.1.3 Status messages | Meets | `packages/components/leporello/leporello.js` announces fold changes via `aria-live="polite"` and `packages/core/announce.js`. |

**The page author owns:**

- Meaningful headings and content inside each `<section data-panel>`.

## With JavaScript disabled

All authored `<section data-panel>` elements render cleanly in document order.
