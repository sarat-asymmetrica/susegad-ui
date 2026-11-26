# Tooltip

`<sg-tooltip>` wraps a trigger and its accessible description. The trigger's `aria-describedby` always points to the tooltip text, whether or not it is ever shown on screen, so a screen reader has it regardless of hover.

Place essential information (prices, deadlines, policies) in visible text nearby, and use the tooltip only for supplementary details.

## Use

```html
<link rel="stylesheet" href="susegad/components/tooltip/tooltip.css">
<script type="module" src="susegad/components/tooltip/tooltip.js"></script>

<sg-tooltip>
  <button aria-describedby="cancel-note">Free cancellation</button>
  <span id="cancel-note" role="tooltip">No charge up to 48 hours before arrival.</span>
</sg-tooltip>
```

Leave `aria-describedby` and the `id` off and the element wires them itself, as long as the trigger and the `role="tooltip"` element are both direct children, trigger first.

## Attributes and properties

| | Values | Default |
|---|---|---|
| `register` | `quiet`, `warm`, `playful` | inherited |
| `open` (property, read only) | boolean | `false` |

## Registers

| | Look |
|---|---|
| quiet (and no JS) | a plain small label |
| warm | hand-lettered, in the hand face, a little larger |
| playful | the same, with a pencil leader line pointing from the panel to the trigger |

## How it shows

With JavaScript disabled, CSS reveals the panel on `:hover` and `:focus-visible` via opacity alone (never `display` or `visibility`), keeping the accessible description exposed in both states. When JS runs, the panel upgrades to a `popover` (`hint` where supported, else `manual`) in the top layer so ancestors never clip it. It opens after a brief hover delay (preventing flicker during pointer sweeps) and immediately on focus, dismissing via Escape or pointer/focus leave. Default placement is above the trigger, flipping below when top space is tight.

The panel renders in the top layer as a popover. Where CSS anchor positioning is supported, it centres above its trigger and flips below via `position-try-fallbacks: flip-block`; elsewhere, JS computes coordinates (`placement()` in `tooltip.core.js`, reading `--sg-tooltip-gap` via `parseGap()`). Next, `tooltip.js` checks bounds against `window.visualViewport` (`visibleBox()`, falling back to `document.documentElement.clientWidth`) and shifts overflowing panels 8 px inside via `--sg-fit-x` (`translateX`). It avoids `window.innerWidth` because mobile Chromium expands `innerWidth` around overflowing page content, pushing anchored right-edge tooltips off screen. Width is capped at viewport width minus 16 px (`--sg-fit-max`) so 22em warm panels fit cleanly on 320 px viewports. The playful leader line uses `overflow: clip` with a 10 px clip margin and `--sg-lead-x` to stay centred beneath the trigger. Fallback calculations measure from the trigger's top edge rather than `innerHeight`, trim the hover bridge before `data-open` paints, and re-flip clipped anchored panels below via `top: anchor(bottom)` when space permits below. Enter/exit transitions animate from `@starting-style` (120 ms opacity in quiet; warm adds a slight lift; playful adds a spring lift; reduced motion renders immediately), and direct-child trigger buttons share standard Susegad press feedback.

## Accessibility

- `aria-describedby` links the trigger to the tooltip's text at all times.
- Touch: a tap on the trigger shows the tooltip and a second tap hides it; a tap anywhere else, or Escape, hides it too. It reacts to `pointerup`, so it works in WebKit, which never focuses a tapped button, and the trigger's own click still fires once (`tooltip.check.mjs`, the "touch:" cells, with a real tap in Chromium, WebKit and Firefox).
- Escape dismisses it without moving focus.
- The panel's background and text hold 4.5:1 contrast in every palette and theme (tested).

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Not applicable | The tooltip is text, and it adds no image or icon. The trigger is the author's. |
| 1.3.1 Info and relationships | Meets | `aria-describedby` links the trigger to the panel's text at all times, so the text reaches assistive technology whether or not it is shown: `packages/components/tooltip/tooltip.check.mjs`, "no JS: the trigger already names the tooltip text as its description" and "no JS: the button carries the description in its accessible tree". `packages/components/tooltip/tooltip.test.js`: the CSS reveals the panel by opacity only, never `display` or `visibility`. |
| 1.4.1 Use of color | Not applicable | The tooltip carries no meaning in colour. |
| 1.4.3 Contrast (minimum) | Meets | `packages/components/tooltip/tooltip.test.js`: "contrast: <palette> <theme>: the panel's text reads against its own background" (the panel is `--sg-surface` text on a `--sg-text` ground, tested for every palette in light and dark). axe: `tools/axe.mjs --url /packages/components/tooltip/demo.html`: 0 violations across 6 runs (three registers, light and dark, desktop), 2026-10-07. |
| 1.4.4 Resize text | Meets | Manual test, 2026-10-07: demo with the root font size at 200 percent at 1280 px, three registers, nothing wider than the screen (throwaway Playwright script). The panel is sized in `em` with `max-width: 22em` and `width: max-content`: `packages/components/tooltip/tooltip.css`. |
| 1.4.10 Reflow | Meets | Manual test, 2026-10-07: demo at 320 CSS px, three registers, page width 320, no sideways scroll (throwaway Playwright script). With JavaScript the panel is clamped inside the viewport (`tooltip.test.js`, "placement: centred on the trigger, clamped inside the viewport"). On a phone (a touch, `isMobile` context at 390 px, a trigger pinned to the right edge) `tooltip.check.mjs` "<register>, phone, <clean or widened page>[, JS fallback]: a tooltip opened from the right edge stays inside the visual viewport" and "opening it adds no sideways scroll to the page" measure the open tooltip against `visualViewport` and the page with `tools/lib/overflow.mjs`; before the fix the tooltip sat past the screen on a widened page and, even on a clean one, its hover bridge added 24 px of sideways scroll. |
| 1.4.11 Non-text contrast | Not applicable | Text-only panel with no controls; focus indicators belong to the author's trigger element. |
| 1.4.12 Text spacing | Meets | Manual test, 2026-10-07: the WCAG text-spacing values (line height 1.5, letter 0.12em, word 0.16em, paragraph 2em) injected on the demo, three registers, page width 320 with no sideways scroll (throwaway Playwright script). The panel grows with its text (`width: max-content`). No check in the repository asserts it yet. |
| 1.4.13 Content on hover or focus | Does not meet | With JS enabled, meets all three parts. Dismissible: Escape closes the open panel from anywhere without moving focus (`packages/components/tooltip/tooltip.js`, verified in `tooltip.check.mjs` across Chromium, WebKit, and Firefox). Hoverable and persistent: open panels accept pointer events, and 8 px gap bridges (`sg-tooltip[data-open]::before`/`::after` in `tooltip.css`) keep the tooltip open across the gap without covering nearby buttons, closing 300 ms after leave. Without JS, CSS reveals on `:hover`/`:focus-within` and cannot respond to Escape, so only moving focus or pointer away dismisses it. |
| 2.1.1 Keyboard | Meets | The trigger is the author's native control, reached by Tab, and focus opens the panel at once: `packages/components/tooltip/tooltip.check.mjs`, "<register>: focus opens it instantly, no delay". Escape closes it (see 1.4.13). The panel itself is not a control and takes no focus. On touch a tap on the trigger reveals it (`tooltip.check.mjs`: "touch: a tap on the trigger shows the tooltip", "it stays open while the reader reads", "a second tap on the trigger closes it", "a tap elsewhere closes it", and "the tap still pressed the button"), in Chromium, WebKit and Firefox. |
| 2.1.2 No keyboard trap | Meets | Manual test: `packages/components/tooltip/tooltip.js` takes no focus and binds `keydown` only for Escape (on the trigger, and on the document while the panel is open), which closes the panel without moving focus; Tab and Shift+Tab are untouched. |
| 2.4.3 Focus order | Meets | The panel is never focusable, so it adds no tab stop, and the trigger keeps its place in the page's order (`packages/components/tooltip/tooltip.js`). Focusing the trigger opens it at once: `tooltip.check.mjs`, "focus opens it instantly, no delay". |
| 2.4.7 Focus visible | Meets | `tools/touch.check.mjs --only tooltip` requires and proves a focus style in each register on the trigger; the rule is `sg-tooltip :is(button, a, [tabindex]):focus-visible` in `packages/components/tooltip/tooltip.css`. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | Panel positions above the trigger, or below when top space is tight (`panelTop >= triggerBottom - 2`), never overlapping it (`tooltip.check.mjs`). It takes no focus; sticky site headers remain the author's responsibility. |
| 2.5.3 Label in name | Meets | The trigger is named by its own visible text; the tooltip adds only `aria-describedby`, never `aria-label` (`packages/components/tooltip/tooltip.js`). |
| 2.5.8 Target size (minimum) | Meets | Manual test, 2026-10-07 (throwaway Playwright script): the trigger is the author's control, and on the demo at 390 px with touch, in each register, every trigger at least 124 by 47 px (127 by 49 in playful). |
| 4.1.2 Name, role, value | Meets | The panel is `role="tooltip"` and described by the trigger's `aria-describedby`; `tooltip.check.mjs` reads `button "Free cancellation"` with its description, with JavaScript off and on, and the touch probe shows it on a tap that focuses the button. axe: `tools/axe.mjs --url /packages/components/tooltip/demo.html`: 0 violations across 6 runs (three registers, light and dark, desktop), 2026-10-07. |

**The page author owns:**

- Loading the script on any page where a tooltip's text is more than a hint: without it the panel cannot be dismissed with Escape (1.4.13).
- The trigger: a real `<button>` or link with its own name, and the tooltip's words, in the language of the page, and `lang` on a tooltip in another language (3.1.2).
- Never placing essential information (such as a price or deadline) solely inside a tooltip: repeat critical details in visible text nearby.
- Sticky headers and banners that could cover the trigger when it takes focus (2.4.11).

## Budget

Behaviour 4.4 KB (`tooltip.js` + `tooltip.core.js`); skins quiet, warm and playful are each a no-op mount, under 0.2 KB: the look is entirely in `tooltip.css`, keyed off `[data-skin]`, `[data-open]` and `[data-above]`.
