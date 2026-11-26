# Hold up

`<sg-holdup>` is a full-screen presentation modal for a document. A button opens a native `<dialog>` that fills the viewport with large numerals, high contrast, no chrome, no motion, and no sound. Tapping the empty viewport or pressing Escape restores the document and returns focus to the button. It works with any child element, not only cards.

## Use

```html
<link rel="stylesheet" href="susegad/components/holdup/holdup.css">
<script type="module" src="susegad/components/holdup/holdup.js"></script>

<sg-holdup label="Show this slip">
  <sg-slip>...</sg-slip>          <!-- or an article, a table of figures, anything -->
</sg-holdup>
```

Include `viewport-fit=cover` in the page's viewport meta (`<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`). Without it `env(safe-area-inset-*)` resolves to zero, since the browser keeps the page clear of the notch and home bar.

With JavaScript off, no button or dialog is created and the child remains readable in place.

## Attributes, methods and events

| Feature | Values | Default |
|---|---|---|
| `label` | Text for the opening button | `Show full screen` |
| `dialog-label` | Accessible name of the dialog | `Full-screen document` |
| `register` | `quiet`, `warm`, `playful`: button corner radius and border only | inherited |
| `show()`, `hide()` | Open and close from script | |
| `open` (property) | Whether the dialog is open | |
| `sg-holdup-open`, `sg-holdup-close` | Bubbling events | |

Both labels render as plain text; markup characters display literally.

## What it does

| Closing | How |
|---|---|
| a tap or click on empty screen or on the child's plain text | closes it |
| a tap on a link, button, field or media control the child brings | does that thing and leaves it open |
| Escape | closes it (the browser's own) |
| Enter or Space with focus on the dialog | closes it, a second way for a keyboard or a switch; a held key does not |

Opened by keyboard or by pointer, the dialog takes focus; on close the button has focus again (`holdup.check.mjs` asserts it for every way out, in Chromium and WebKit).

### The child is moved, not cloned

The child moves into the dialog and moves back to the exact place it came from. A clone would repeat every `id`, lose what script had set on the child (a slip's data, a card's drawn canvas) and run its connected code twice. Where the browser has `Node.moveBefore()` (Chromium 133 and later) the move keeps the element connected; where it does not (WebKit today) the child's connected code runs again, and a well-made element draws the same thing. While the child is away a spacer as tall as it holds its place, so the page behind does not jump. After close the host's markup, the host's and the root's attributes, the scroll position and the page height are what they were: the check compares them after each way out, and a control shows the comparison can fail.

No inline style is written on the host or on the root. Chromium keeps an empty `style=""` on an element whose style object has been touched, so the scroll lock is an attribute on the root (`data-sg-holdup-open`) that `holdup.css` turns into `overflow: hidden`.

### Numerals at 24 px

On open, the element finds the smallest numeral on screen (any text node with a digit that is visibly painted, spoken-only text left out) and, if it is under 24 px, zooms the stage by `24 / size`, rounded up and capped at 3. A child already at 24 px or more is left alone. A slip whose base text is 18 px opens at 1.34 times; a booking in 16 px at 1.5. The check measures what the engine paints, with a probe 1em wide inside each numeral, and a control proves the probe sees a zoomed font.

### Full bleed on a phone

It follows the iOS Safari finding in `docs/research/2026-11-almanac-facts.md`, section 3: the dialog is sized with `inset: 0; width: 100%; height: 100%` (avoiding `100dvh` mis-sizing bugs, WebKit 281063 and 261185), painted edge to edge in paper and ink (not relying on `::backdrop` alone, WebKit 300965 and 303167), padded by `max(16px, env(safe-area-inset-*))` on all four sides, with page scroll locked and `overscroll-behavior: contain` preventing overscroll drag. In Chromium the check sets safe-area insets of 47, 8, 34, and 12 px and asserts the dialog matches the viewport with the child inside the insets. An iOS 26 device check is still owed because WebKit in the test harness cannot emulate safe-area insets.

### No motion, no sound

`animation: none !important` and `transition: none !important` on the dialog, everything in it and its backdrop, in every register, which also stops a child's own animation inside the dialog. The check reads every computed animation and transition, `document.getAnimations()`, and compares two screenshots 450 ms apart. Opening starts no sound and no `AudioContext`; media playing in the child is paused when it opens.

## Registers

| | Opening button | The dialog |
|---|---|---|
| quiet | small corner, hairline | the same in every register |
| warm | 1.5 px edge, rounder corner | |
| playful | 2 px edge, pill | |

The dialog is white on black in the dark theme and black on white in the light, whatever the palette; the child keeps its own paper on top.

## Accessibility

- The dialog is a native modal `<dialog>` with an accessible name; the page behind is inert.
- The child is moved, so its roles, names and links are the child's own.
- Scroll: a child taller than the screen scrolls inside the dialog.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Not applicable | The element adds no image or icon; the child's own are the author's. |
| 1.3.1 Info and relationships | Meets | A native modal `<dialog>` with an `aria-label`, and the child moved whole so its structure is kept: `packages/components/holdup/holdup.check.mjs`, "a slip is held as it is: figure, QR and name carried into the dialog". |
| 1.4.1 Use of color | Not applicable | Nothing in the element is told by colour. |
| 1.4.3 Contrast (minimum) | Meets | `holdup.check.mjs`: "every text in the dialog is 8.8:1 or more (7:1 needed), booking and slip, 4 palettes x 2 themes", and "the opening button: edge 3.10:1 ... and text 9.6:1". Axe: 0 violations, open, in quiet light, warm dark, playful light and at 390 px, and closed. |
| 1.4.4 Resize text | Meets | `holdup.check.mjs`: "root font size at 200 percent, 320 px: nothing sideways, and the numerals are only larger". |
| 1.4.10 Reflow | Meets | `holdup.check.mjs`: "320 px: the zoomed booking wraps inside the dialog, nothing sideways", and "390 px: the zoomed document wraps inside the screen". |
| 1.4.11 Non-text contrast | Meets | `holdup.check.mjs`: "the opening button: edge 3.10:1 against its fill (3:1 needed)", in every palette, theme and register. The focus ring is tested in `packages/tokens/tokens.test.js`. |
| 1.4.12 Text spacing | Meets | `holdup.check.mjs`: "WCAG text spacing applied (line 1.5, letter 0.12em, word 0.16em): no text leaves the booking and nothing scrolls sideways". |
| 1.4.13 Content on hover or focus | Not applicable | Nothing appears on hover or focus; the dialog opens on a press. |
| 2.1.1 Keyboard | Meets | `holdup.check.mjs`: "opened with Enter on the button: the dialog has focus; Escape closes it", and "every way out closes it ... Escape, Enter on the dialog, Space on the dialog", Chromium and WebKit. |
| 2.1.2 No keyboard trap | Meets | The native modal dialog keeps focus inside by design and Escape leaves it: `holdup.check.mjs`, "every way out closes it and puts focus back on the opening button". |
| 2.4.3 Focus order | Meets | `holdup.check.mjs`: focus lands on the dialog when it opens ("focus lands on the dialog itself when it opens") and on the opening button after every way out. |
| 2.4.7 Focus visible | Meets with author's part | The opening button draws a 2 px ring (`holdup.check.mjs`, "the opening button, back in focus after a keyboard close, draws a focus ring of 2 px or more"). The dialog itself is not a control and draws no ring; a link or button in the child keeps whatever ring the author gave it. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | `packages/components/holdup/holdup.css` uses `position: fixed` once, for the dialog, which is the only layer while it is open. A child with its own sticky header can cover its own links. |
| 2.5.3 Label in name | Meets | The accessible name of the button matches its visible text: `holdup.check.mjs` verifies `"Show full screen"` by default and custom `label` overrides. |
| 2.5.8 Target size (minimum) | Meets | `holdup.check.mjs`: "the opening button is 48 px or more each way in three registers"; the target that closes the dialog is the whole screen. |
| 4.1.2 Name, role, value | Meets | A native `<button aria-haspopup="dialog">` and a native `<dialog>` with an `aria-label`; axe open and closed, and with JavaScript off: `holdup.check.mjs`, "axe with JavaScript off: 0 violations". |

**The page author owns:**

- The child: its words, its language (`lang` on a part in another language, 3.1.2), its links and their focus rings.
- `viewport-fit=cover` in the page's viewport meta, if the page draws under the notch.
- Checking it on an iOS 26 phone: the dynamic toolbar and the safe areas are measured in Chromium only.
- A sticky header or banner inside the child that could cover a link that takes focus (2.4.11).

## Budget

Behaviour 10.4 KB of 12 KB (`holdup.js` 7.9 KB + `holdup.core.js` 2.5 KB); the three skins are 0.3 KB each and mount nothing.
