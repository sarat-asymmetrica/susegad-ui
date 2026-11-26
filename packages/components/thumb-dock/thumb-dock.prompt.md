# Thumb dock

## The prompt

Build a mobile thumb-dock web component holding up to two primary actions while the page scrolls. Children are native `<button>` or `<a href>` elements directly inside the host; the component owns no default copy. Without JavaScript, or at viewport widths >= 640 px, render as an inline button row in document flow. Below 640 px with JavaScript, set `data-mode="dock"` and fix to the viewport bottom with `calc(var(--sg-dock-offset, 0px) + env(safe-area-inset-bottom, 0px))` bottom padding, clipping any region overlapping the page's own bottom bar via `clip-path`. Insert a ResizeObserver-tracked flow spacer of exact dock height directly before the dock so final page content stays unobstructed, and expose the reserved height on `:root` via `--sg-dock-reserve` for `scroll-padding-block-end` while docked. Hide the dock with `visibility: hidden` (keeping the spacer to avoid layout shift) when the on-screen keyboard opens, using `visualViewport` covered-height thresholds (`max(150px, 20% layout height)` with 50% hysteresis) and `navigator.virtualKeyboard` height without setting `overlaysContent`. Hide a third or further action via CSS (`:nth-child(n + 3)`) and warn once. Keep all targets >= 48 px in both axes, preserve DOM tab order, and animate only on press (`quiet` 1 px settle + wash, `warm` darker border, `playful` `scale: 0.97`; colour-only under `prefers-reduced-motion`). Keep mode detection, keyboard heuristics, reserved height, and child caps pure and tested in Node.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| kept at the thumb on a phone | `mode()` and `[data-mode="dock"]` | Under 640 px wide (and a measurable width) the element is `position: fixed` to the bottom; otherwise it stays in the flow. |
| in the page flow when wide or with JavaScript off | CSS alone | The stylesheet gives the in-flow row. Only the script sets `data-mode="dock"`, so no script means no docking. |
| sits above the page's bottom bar | `--sg-dock-offset` and `clip-path` | The padding includes the bar's height; the strip over the bar is clipped so it paints and catches nothing. |
| clears the home indicator | `env(safe-area-inset-bottom, 0px)` | Added to the padding. The page needs `viewport-fit=cover` for a non-zero inset (unconfirmed on a real phone). |
| never covers the last content | spacer and `reserve()` | A spacer of the dock's own height, in whole pixels rounded up, stands directly before the dock and follows its height. |
| a focused field is not hidden behind it | `--sg-dock-reserve` | Set on the root while docked, for the page's `scroll-padding-block-end`. |
| yields to the keyboard | `keyboardUp()` | Covered height reaches the larger of 150 px and a fifth of the screen, after pinch zoom; hides with `visibility: hidden`, keeps the spacer, and comes back with hysteresis. |
| the keyboard where the platform tells us | `navigator.virtualKeyboard` | A reported height counts; `overlaysContent` is never switched on. |
| up to two buttons | `slots()` and `:nth-child(n + 3)` | The third and beyond are `display: none`, and the console warns once. |
| thumb-sized | `min-block-size: max(48px, 3rem)` | 48 px at least, both ways, at any text size. |
| nothing moves except a press | touch contract | No transition on press-in; quiet settles, warm darkens, playful gives; reduced motion keeps the colour. |

## Registers

| | Bar | Buttons |
|---|---|---|
| quiet | a hairline above it | outlined, a 1 px settle under a press |
| warm | a double rule above it | outlined in the display face, a darker line under a press |
| playful | a dashed rule above it | pill-shaped, a small give under a press |

None of them moves except the press.
