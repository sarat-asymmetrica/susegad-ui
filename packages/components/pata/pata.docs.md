# Pata

`<sg-pata>` is an unrolling painted narrative scroll inspired by Bengal Patachitra and handscroll storytelling. Two turned-teak rollers with brass end-caps hold a continuous paper strip; as the reader unrolls forward, paper transfers physically from the right roller onto the left roller while curl shadows deepen beside the thicker roll.

## Markup

```html
<sg-pata progress="0.33" label="Monsoon chronicle">
  <section data-stop><h3>First squall</h3><p>Red earth darkens under the first heavy drops.</p></section>
  <section data-stop><h3>Sluice tide</h3><p>Brackish river water rises along the khazan bund.</p></section>
  <section data-stop><h3>Lantern hour</h3><p>Rain beads along the bottle-glass sill.</p></section>
  <section data-stop><h3>Clear dawn</h3><p>Misty hills brighten behind the teal shutters.</p></section>
</sg-pata>
```

| Attribute | Values | Default |
|---|---|---|
| `register` | `quiet`, `warm`, `playful` | inherited |
| `progress` | number from `0` (start) to `1` (fully unrolled) | `0` |
| `label` | accessible region name | `Pata painted scroll` |

## Registers

| Register | Behaviour |
|---|---|
| `quiet` | Clean vertical list of chapters with hairline dividers and no rollers |
| `warm` | Shaded teak rollers with brass caps, physical radius transfer, curl shadows, and drag-to-unroll |
| `playful` | Same wooden-roller scroll with tactile drag responsiveness |

## Accessibility

- Every chapter remains real light-DOM markup readable with or without JavaScript.
- Roll buttons, a labelled range slider, and keyboard arrows (`ArrowLeft`, `ArrowRight`, `PageUp`, `PageDown`, `Home`, `End`) unroll the scroll without pointer dragging.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets with author's part | Rollers and curl shadows in `packages/components/pata/pata.js` carry `aria-hidden="true"`; authors provide accessible copy and image `alt` inside stops. |
| 1.3.1 Info and relationships | Meets | `packages/components/pata/pata.js` sets `role="region"`, preserves semantic `<section>` stops, and renders native `<button>` and `<input type="range">` controls. |
| 1.4.1 Use of color | Meets | `packages/components/pata/pata.core.js` (`scrollStatus`) reports chapter position in text alongside button `disabled` states and slider value. |
| 1.4.3 Contrast (minimum) | Meets | `packages/components/pata/pata.css` uses `--sg-text`, `--sg-text-soft`, and `--sg-surface-raised` tokens verified at 4.5:1+ in `packages/tokens/tokens.test.js`. |
| 1.4.4 Resize text | Meets | `packages/components/pata/pata.css` wraps controls via `flex-wrap` and uses `rem` typography on stops. |
| 1.4.10 Reflow | Meets | Manual test, 2026-11-27: contact sheet at 390 px across all 3 registers and both themes shows zero sideways scroll (`packages/components/pata/pata.css`). |
| 1.4.11 Non-text contrast | Meets | Focus outlines (`--sg-focus`) and borders (`--sg-rule-strong`) are tested in `packages/tokens/tokens.test.js` and styled in `packages/components/pata/pata.css`. |
| 1.4.12 Text spacing | Meets | `packages/components/pata/pata.css` uses flexible padding and `line-height: 1.55` without clipping. |
| 1.4.13 Content on hover or focus | Not applicable | No content appears on hover or focus. |
| 2.1.1 Keyboard | Meets | Keyboard stepping verified in `packages/components/pata/pata.test.js` alongside native buttons and range slider in `packages/components/pata/pata.js`. |
| 2.1.2 No keyboard trap | Meets | `packages/components/pata/pata.js` introduces no focus trap. |
| 2.4.3 Focus order | Meets | `packages/components/pata/pata.js` places the stage before roll controls in natural DOM order. |
| 2.4.7 Focus visible | Meets | Verified by `tools/touch.check.mjs` (`--static`) against `:focus-visible` rules in `packages/components/pata/pata.css`. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | `packages/components/pata/pata.css` uses no `fixed` or `sticky` positioning. |
| 2.5.3 Label in name | Meets | `packages/components/pata/pata.js` names buttons from their visible text and sets `aria-label="Scroll progress"` on the slider. |
| 2.5.7 Dragging movements | Meets | `packages/components/pata/pata.js` pairs drag-to-unroll with single-click Roll back / Unroll forward buttons, a native range slider, and keyboard arrow stepping. |
| 2.5.8 Target size (minimum) | Meets | `packages/components/pata/pata.css` enforces `min-block-size: 38px` with `0.85rem` inline padding, exceeding 24 by 24 CSS px. |
| 4.1.2 Name, role, value | Meets | `packages/components/pata/pata.js` uses native button/range semantics, `disabled` states, and `aria-live="polite"` status text. |
| 4.1.3 Status messages | Meets | `packages/components/pata/pata.js` announces chapter progress via `aria-live="polite"` and `packages/core/announce.js`. |

**The page author owns:**

- Meaningful chapter headings and body copy inside each `<section data-stop>`.

## With JavaScript disabled

All authored `<section data-stop>` chapters render cleanly in vertical reading order.
