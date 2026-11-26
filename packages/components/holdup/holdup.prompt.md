# Hold up

## The prompt

Make a web component for a full-screen presentation modal. It wraps any child document. With JavaScript it adds a button, labelled "Show full screen" unless `label` says otherwise, that opens a native `<dialog>` with `showModal()`; without JavaScript it builds nothing and the child stays readable in place. The dialog fills the screen: `inset: 0; width: 100%; height: 100%` (not `100dvh`), painted itself in pure white or black by theme, no border, radius, or shadow, padding `max(16px, env(safe-area-inset-*))` on all four sides, `overscroll-behavior: contain`. Move the child into the dialog and back to the exact spot it came from, never clone it, using `moveBefore` where available; hold its place with an aria-hidden spacer as tall as it was so the page does not jump. Lock page scroll with an attribute on the root that the stylesheet turns into `overflow: hidden`, and write no inline style on the host or root. On open, find the smallest visibly painted numeral and zoom the stage so it is 24 px on screen. No chrome: the dialog holds only the child. No motion in any register, forced with `animation: none !important` and `transition: none !important` on everything inside, and no sound: pause media in the child. A tap anywhere closes it, except on a link, button, field, or media control inside the child; Escape closes it; Enter and Space close it when focus is on the dialog, but not on key repeat. Focus moves to the dialog on open and back to the button on close. Three registers change only the button's corner radius and border.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| a button opens a native dialog | native first | `<button aria-haspopup="dialog">` calls `show()`, which calls `dialog.showModal()`; the page behind is inert and Escape closes it natively. |
| full-bleed | CSS | `inset: 0; width: 100%; height: 100%` on `dialog[open]`, painted on the dialog; the facts note (section 3) says not to lean on `dvh` or on `::backdrop` alone. |
| respect the safe areas | env() | Four `max(16px, env(safe-area-inset-*, 0px))` paddings; non-zero only with `viewport-fit=cover`. |
| move the child, do not clone | DOM | `moveBefore` or `insertBefore` into `.sg-holdup-stage`; the same element comes back before the spacer, which is then removed. |
| the page is identical after close | restore | Spacer removed, `data-sg-holdup-open` removed from the root, the stage's style attribute removed; no inline style ever written on the host or the root. |
| numerals at 24 px | zoom | `numeralScale(smallestPx)` returns `ceil(24 / smallest)` to three places, 1 at or over 24, capped at 3; the stage gets `zoom`. |
| no chrome | structure | The dialog's only child is `.sg-holdup-stage`, whose only children are the child's own nodes. |
| no motion, no sound | CSS and DOM | `animation: none !important; transition: none !important` on the dialog, its descendants and its backdrop; `pause()` on audio and video in the stage; no `AudioContext`. |
| tap anywhere | click | `dismissesOnClick({ tag, insideInteractive, editable })`: false for `a, button, input, select, textarea, summary, label, audio, video` and anything inside them or editable. |
| a second way for keyboard | keys | `dismissesOnKey({ key, onDialog, repeat, ... })`: Enter or Space on the dialog itself, never on repeat or with a modifier. |
| focus returns to the button | native, then belt | `dialog.close()` restores focus; on the `close` event the element focuses the button if the platform did not. |
| text is data | `textContent` | `label` and `dialog-label` are set as text; a label with markup shows the characters. |

## Registers

| | Opening button |
|---|---|
| quiet | `--sg-radius-1`, hairline |
| warm | `--sg-radius-2`, 1.5 px |
| playful | pill, 2 px |

The dialog is identical in all three.
