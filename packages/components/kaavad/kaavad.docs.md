# Kaavad

`<sg-kaavad>` is a hinged storytelling cabinet inspired by the Rajasthani Kaavad shrine. Nested pairs of lacquered doors swing outward one layer at a time to unveil inner story wings and a central sanctum holding prose, controls, or a live Susegad scene.

## Markup

```html
<sg-kaavad progress="1.25" label="Monsoon shrine">
  <div data-door="outer-left"><h3>First clouds</h3><p>Swallows dip low across the yard.</p></div>
  <div data-door="outer-right"><h3>Shutters drawn</h3><p>Brass bolts slide home before dusk.</p></div>
  <div data-door="inner-left"><h3>Warm lantern</h3><p>Glass catches amber light along the alley.</p></div>
  <div data-door="inner-right"><h3>Evening ledger</h3><p>Accounts settle cleanly on oiled teak.</p></div>
  <div data-sanctum><h3>The verandah</h3><p>Rain on stone and cardamom tea in a steel tumbler.</p></div>
</sg-kaavad>
```

| Attribute | Values | Default |
|---|---|---|
| `register` | `quiet`, `warm`, `playful` | inherited |
| `progress` | number from `0` (closed) to `layers` (fully open) | `layers` |
| `label` | accessible region name | `Kaavad hinged cabinet` |

## Registers

| Register | Behaviour |
|---|---|
| `quiet` | Flat readable panel grid with no 3D swing or lacquered outer shutters |
| `warm` | Lacquered vermilion and indigo shutters swinging smoothly up to 144 degrees |
| `playful` | Wider 156 degree door opening with brisk tactile motion |

## Accessibility

- All inner wing panels and sanctum content remain real light-DOM markup.
- Native buttons, a labelled range slider, and keyboard shortcuts (`ArrowRight`, `ArrowLeft`, `Home`, `End`, `Escape`) operate the doors without pointer dragging.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets with author's part | Outer shutters in `packages/components/kaavad/kaavad.css` are decorative CSS faces; authors supply accessible copy and `alt` inside door wings and sanctum. |
| 1.3.1 Info and relationships | Meets | `packages/components/kaavad/kaavad.js` sets `role="region"`, preserves authored headings, and renders native `<button>` and `<input type="range">` controls. |
| 1.4.1 Use of color | Meets | `packages/components/kaavad/kaavad.core.js` (`layerLabel`) states layer openness in text alongside slider value and button `disabled` states. |
| 1.4.3 Contrast (minimum) | Meets | `packages/components/kaavad/kaavad.css` uses `--sg-text`, `--sg-text-soft`, and `--sg-surface` tokens verified at 4.5:1+ in `packages/tokens/tokens.test.js`. |
| 1.4.4 Resize text | Meets | `packages/components/kaavad/kaavad.css` allows panel scrolling if enlarged and wraps controls cleanly with `flex-wrap`. |
| 1.4.10 Reflow | Meets | Manual test, 2026-11-27: contact sheet at 390 px across all 3 registers and both themes shows zero sideways scroll (`packages/components/kaavad/kaavad.css`). |
| 1.4.11 Non-text contrast | Meets | Focus rings (`--sg-focus`) and control borders (`--sg-rule-strong`) are verified in `packages/tokens/tokens.test.js` and styled in `packages/components/kaavad/kaavad.css`. |
| 1.4.12 Text spacing | Meets | `packages/components/kaavad/kaavad.css` uses fluid padding and unclipped containers. |
| 1.4.13 Content on hover or focus | Not applicable | No content opens on hover or focus. |
| 2.1.1 Keyboard | Meets | Pure navigation verified in `packages/components/kaavad/kaavad.test.js` alongside native buttons and range slider in `packages/components/kaavad/kaavad.js`. |
| 2.1.2 No keyboard trap | Meets | `packages/components/kaavad/kaavad.js` introduces no modal or keyboard focus trap. |
| 2.4.3 Focus order | Meets | `packages/components/kaavad/kaavad.js` orders the stage before controls in natural DOM order. |
| 2.4.7 Focus visible | Meets | Verified by `tools/touch.check.mjs` (`--static`) against `:focus-visible` rules in `packages/components/kaavad/kaavad.css`. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | `packages/components/kaavad/kaavad.css` uses no `fixed` or `sticky` positioning. |
| 2.5.3 Label in name | Meets | `packages/components/kaavad/kaavad.js` names buttons from their visible text and sets `aria-label="Cabinet openness"` on the range input. |
| 2.5.8 Target size (minimum) | Meets | `packages/components/kaavad/kaavad.css` enforces `min-block-size: 38px` with `0.85rem` inline padding, exceeding 24 by 24 CSS px. |
| 4.1.2 Name, role, value | Meets | `packages/components/kaavad/kaavad.js` uses native buttons, range input, `disabled` states, and `aria-live="polite"`. |
| 4.1.3 Status messages | Meets | `packages/components/kaavad/kaavad.js` announces layer changes via `aria-live="polite"` and `packages/core/announce.js` without moving focus. |

**The page author owns:**

- Meaningful headings, copy, and image alternatives inside each panel.

## With JavaScript disabled

Every authored door wing and sanctum block renders in normal document order.
