# Thumb dock

`<sg-thumb-dock>` keeps up to two primary actions at the thumb on a phone while the page scrolls. On a phone-width screen it is fixed to the bottom, above the page's own bottom bar and clear of the home indicator. On a wide screen, or with JavaScript off, it is a row of buttons in the page where you put it.

The buttons are yours. The dock sets the bar, the room they stand in and the rules for when it docks. It owns no words.

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="stylesheet" href="susegad/components/thumb-dock/thumb-dock.css">
<script type="module" src="susegad/components/thumb-dock/thumb-dock.js"></script>

<main>
  <!-- … the page … -->
  <sg-thumb-dock label="Booking">
    <button type="button" data-tone="accent">Request these dates</button>
    <button type="button">Ask a question</button>
  </sg-thumb-dock>
</main>
```

Put the dock last in the page, where the buttons should sit when it is in the flow. The stylesheet alone gives the in-flow row, so the page reads the same with JavaScript off.

## Behaviour across viewports

- **Mobile (< 640 px, with JavaScript):** Sets `data-mode="dock"` and fixes to the viewport bottom. A spacer matching the dock's exact height stays in document flow so scrolled content never hides behind the bar, updating automatically on text-size, inset, or label changes.
- **Desktop or no JavaScript:** Renders inline as a button row aligned with the text column, unaffected by mobile keyboard heuristics.
- **Keyboard open:** Hides the dock with `visibility: hidden` (removing it from tab order and the accessibility tree) while keeping the spacer so the layout does not jump, restoring visibility once the keyboard dismisses. See **Keyboard detection** below.
- **Maximum two actions:** Any third or subsequent action is hidden via CSS (`:nth-child(n + 3)`) with a single console warning.

## Attributes

| Attribute | Meaning |
|---|---|
| `label` | Names the group for assistive technology (`role="group"`). When omitted, no group role is applied and child actions stand directly in flow. |
| `register` | `quiet`, `warm`, or `playful` register styling. |

The children are the buttons: native `<button>` or `<a href>` elements, directly inside the dock. `data-tone="accent"` fills one, as on `sg-button`; by default the two stand level. If you slot an `sg-button`, it keeps its own look and the dock gives it room.

The properties `mode` (`dock` or `flow`), `hiddenByKeyboard` and `reserved` (the pixels the page keeps) read the current state.

## The page's own bottom bar

If the page has a fixed bar along the bottom, set `--sg-dock-offset` to its height, as a length:

```css
@media (max-width: 639px) { :root { --sg-dock-offset: 56px; } }
```

The dock's bottom padding is `calc(var(--sg-dock-offset, 0px) + env(safe-area-inset-bottom, 0px))`, and the strip of the dock that would lie over your bar is clipped away, so it paints nothing there and takes no press. The buttons stand above the bar by the inset and a gap. The reserved height includes the bar, so a page with a dock needs no extra bottom padding for that bar.

The dock's `z-index` is `var(--sg-dock-z, 30)`.

## The safe area

`env(safe-area-inset-bottom)` is the gap above the home indicator on a phone that has one. The dock adds it to its padding.

It is not zero until the page asks for it. The page's own viewport meta needs `viewport-fit=cover`, as in the example above. **This is unconfirmed on a real phone.** The research note for this piece (the facts note on these pieces in `docs/research/`, November 2026) found MDN's description of `cover` and an understanding that an iPhone reports a non-zero inset only with it, but no source that says so outright. The check emulates a 34 px inset in Chromium, which proves the dock adds the inset and the spacer follows it. It does not prove what an iPhone reports, so that check on a real iPhone is owed before the piece leaves experimental.

## Keyboard detection

The on-screen keyboard shrinks `visualViewport` while leaving the layout viewport unchanged on iOS Safari and default Android Chrome, which can cause fixed bottom bars to be covered. The dock listens to `visualViewport` `resize` and `scroll` events and treats the keyboard as open when covered height exceeds `max(150px, 20% of layout height)` after accounting for pinch zoom (ignoring collapsing browser toolbars and zoom gestures).

Once hidden, the dock stays hidden until covered height drops below half that threshold, preventing flicker while the keyboard animates.

- **Why hide instead of repositioning:** On iOS 26, Apple Developer Forums document stale `visualViewport.offsetTop` values after keyboard dismissal, which can misplace bars positioned above the keyboard. Hiding relies solely on height.
- **VirtualKeyboard API:** On Chromium browsers where `navigator.virtualKeyboard` reports a non-zero bounding rect height (when the page opts into `overlaysContent`), the dock hides accordingly without mutating `overlaysContent` itself.
- **`interactive-widget`:** On Android Chrome with `interactive-widget=resizes-content`, the layout viewport resizes automatically above the keyboard, so covered height stays zero. Safari ignores this meta directive.
- **Test harness note:** Headless browsers cannot open native OS keyboards, so `thumb-dock.check.mjs` stubs `window.visualViewport` and dispatches `resize` events. Real-device testing on iOS and Android remains pending before promotion.

## Keeping focused fields in view

A fixed bar can cover a field that has just been focused. When docked, the element sets `--sg-dock-reserve` on the root element to the pixels it keeps, and takes it away when it is not docked. Use it for scroll padding, so a focused field stops above the dock:

```css
html { scroll-padding-block-end: var(--sg-dock-reserve, 0px); }
```

## Registers

| | Bar | Buttons |
|---|---|---|
| quiet | a hairline above it | outlined, a 1 px settle under a press |
| warm | a double rule above it | outlined in the display face, a darker line under a press |
| playful | a dashed rule above it | pill-shaped, a small give under a press |

Nothing else moves. The dock has no transition or animation on the way in, in or out, so reduced motion changes only the press, which keeps its colour change and drops its movement.

## Accessibility

- The buttons are native, so the keyboard, the name and the role are the browser's. Tab order is the document order; the buttons stand left to right in that order.
- Every button is at least 48 px high and wide, at any text size, in every register.
- Label text is 4.5:1 or more, a button's boundary against the dock is 3:1 or more, and the focus ring is 3:1 or more, in four palettes, both themes and all three registers, read from computed styles.
- At 200% text the labels wrap and the dock grows, and the spacer follows. At 390 px nothing scrolls sideways.
- The spacer is `aria-hidden`.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Not applicable | The dock holds text buttons and draws no images. The buttons' names are covered under 4.1.2. |
| 1.3.1 Info and relationships | Meets | The buttons are native children in document order, the group is named only when `label` is given, and the spacer is `aria-hidden` (`thumb-dock.js`); `thumb-dock.check.mjs` reads the accessibility tree with the keyboard up, down and the dock docked. |
| 1.4.1 Use of color | Not applicable | Nothing is said by colour alone. The accent fill is emphasis the page chooses, and a button's name carries its meaning. |
| 1.4.3 Contrast (minimum) | Meets | The lowest label contrast across 4 palettes x 2 themes x 3 registers is asserted at 4.5:1 or more in `thumb-dock.check.mjs`. |
| 1.4.4 Resize text | Meets | At 200% text the labels wrap, the dock grows and the last content is still clear of it (`thumb-dock.check.mjs`). |
| 1.4.10 Reflow | Meets | At 390 px nothing scrolls sideways, at 200% text too (`thumb-dock.check.mjs`). |
| 1.4.11 Non-text contrast | Meets | The lowest button boundary and the lowest focus ring against the dock's paper are asserted at 3:1 or more in the same grid (`thumb-dock.check.mjs`). |
| 1.4.12 Text spacing | Meets | Neither the dock nor a button has a fixed height or width (`thumb-dock.css`), and the 200% text clause finds the dock growing and nothing clipped (`thumb-dock.check.mjs`). The text-spacing bookmarklet itself was not run. |
| 2.1.1 Keyboard | Meets | The controls are native buttons or links; `thumb-dock.check.mjs` tabs to both in order. |
| 2.1.2 No keyboard trap | Meets | Nothing in the dock takes or holds focus; `thumb-dock.check.mjs` tabs past it, and past the place it was while hidden by the keyboard. |
| 2.4.3 Focus order | Meets | Tab visits the buttons in document order and they stand in that order on screen (`thumb-dock.check.mjs`, at 390 and 1440 px, in three registers). |
| 2.4.7 Focus visible | Meets | A 2 px outline appears on Tab (`thumb-dock.check.mjs`: "Tab onto" clause). |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | The dock keeps its own height clear at the end of the page and publishes `--sg-dock-reserve`; the page adds `scroll-padding-block-end: var(--sg-dock-reserve, 0px)` so a focused field stops above the dock. `thumb-dock.check.mjs` measures a focused field above the dock with the rule and under it without. |
| 2.5.3 Label in name | Meets | The accessible name of each button is its visible text; the dock adds none (`thumb-dock.check.mjs` reads the names from the tree). |
| 2.5.8 Target size (minimum) | Meets | Each button is at least 48 px both ways, in three registers, docked and in the flow (`thumb-dock.check.mjs`). |
| 4.1.2 Name, role, value | Meets | Native buttons carry name, role and state; axe: 0 violations docked, wide, at 200% text, in a dark playful palette and without script (`thumb-dock.check.mjs`). |

**The page author owns:**

- Setting `--sg-dock-offset` to the height of the page's own bottom bar, and `viewport-fit=cover` in the viewport meta.
- The button text, in the language of the page, and `lang` on a label in another language.
- Adding `scroll-padding-block-end: var(--sg-dock-reserve, 0px)` to the root so a focused field is not covered (2.4.11).
- Keeping to two buttons that matter at the thumb.

## Budget

| File | Bytes |
|---|---|
| `thumb-dock.js` | about 6 KB |
| `thumb-dock.core.js` | about 3.7 KB |
| `skins/*.js` | about 0.2 KB each |
| `thumb-dock.css` | about 7 KB |

The declared budget is 12 KB of JavaScript. Nothing runs per frame: the element measures when the window or the visual viewport resizes, when a field gains or loses focus, and when its own size changes.

## Known limits

- The keyboard and the safe-area inset were exercised by simulation, not on a real phone. A real iPhone and a real Android phone are owed before the piece leaves experimental, and so is whether `viewport-fit=cover` is what makes the inset non-zero.
- At very large text the docked bar can take much of the screen: at 200% text on a 390 by 844 phone with a 56 px bar it is about 430 px high. It never overflows sideways, and the spacer keeps it from covering the end of the page, but a page with long labels may want shorter ones.
- In WebKit, focusing a field with `scroll-padding-block-end` set leaves its bottom edge about 10 px behind the dock, while `scrollIntoView` reaches the padded edge exactly. The field is still almost wholly visible, and the check allows that slack there.
- Docking is decided by width alone (under 640 px). A phone held sideways, at 640 px or more, gets the in-flow row.
- A page holds one dock. Two docks would stand on top of each other and fight over `--sg-dock-reserve`.
- The dock is a flex row of up to two children. Wrapping each button in another element changes the layout, so keep the buttons as direct children.
