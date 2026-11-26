# Erratum

## The prompt

Make a web component for a correction slip overlaid on a page. It displays the previous statement, corrected text, reason, impact, issuer, and date; all six fields are required and the date is an ISO day formatted in British English ("8 Nov 2026"). Author the six fields as a `<dl>` with `data-field` on each `<dd>` so they read in place with JavaScript off. A native "Mark as read" button collapses the slip to one line with the corrected text and date, keeping the six fields in the DOM and the original page content (`data-field="original"`) untouched, then updates the button label to "Show the correction" while preserving focus. Hold that state in a `read` attribute. The slip uses `role="status"` and announces once through the core announcer, one sentence per distinct correction, however often it is reconnected or redrawn. `variant="public"` renders a static printed correction: no button, always expanded and flat, not announced, `role="note"`. Strings are plain text, never markup. Style it with flat paper styling: no border radius, no box shadow, and no animation in any register. Quiet is a ruled slip; warm adds a slight static tilt and a small square pin, playful adds slightly more tilt and a laterite pin; the tilt is a static transform unchanged under `prefers-reduced-motion` and removed when read, on the public variant, and in print. Meet 4.5:1 contrast on every surface.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| what was said, what is true, why, what it changes, who and when | data shape | `erratumModel({ said, true, why, changes, by, date })` returns a `view` of text; the element only draws it. A missing field gives `reason: 'incomplete'` and `missing`. |
| readable with JavaScript off | markup | a `<dl>` of `dd[data-field]`; the element takes the values from it as text and redraws. |
| pinned over a page | structure | the slip comes first; a `[data-field="original"]` child stays below it as the same node. |
| Read unpins it | state | `read` attribute, `unpin()` and `pin()`; `data-pinned="true|false"` on the host; events `sg-erratum-read` and `sg-erratum-pin`. |
| the original stays | rule | `note.hidden` and a compact line; no node is removed; the check asserts the same node and the text after Read. |
| announced once | `createOnce` | `announce(view.announcement, { from })` the first time a correction is offered; the key is the date and the sentence, so a different correction speaks again. |
| role=status | ARIA | `role="status"` on `.sg-erratum-note` (the text, not the button); `role="note"` on the public variant. |
| public variant | attribute | `variant="public"`: no button, not announced, flat. |
| a slight pin tilt, still under reduced motion | CSS | a static `transform: rotate()` on `.sg-erratum-slip` while `data-pinned="true"` in warm (-0.7 deg) and playful (1.2 deg); print forces `none`. |
| text is data | `textContent` | markup and `javascript:` strings render as characters. |
| 4.5:1 | contrast | `erratum.test.js` reads the colour tokens from `erratum.css` for every palette, theme and surface. |
