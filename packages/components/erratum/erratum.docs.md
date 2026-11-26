# Erratum

A correction slip overlaid on a page. It lists what was previously stated, the corrected text, the reason, the impact, the issuer, and the date. Clicking Mark as read collapses the slip while preserving the original content in the DOM.

Booking pages, order logs, and proposals share the same requirement when a published figure or detail changes: show the correction clearly, retain the original record, and attribute the update with a name and date.

## Use

```html
<link rel="stylesheet" href="susegad/components/erratum/erratum.css">
<script type="module" src="susegad/components/erratum/erratum.js"></script>

<sg-erratum>
  <dl>
    <dt>Previously stated</dt><dd data-field="said">Reception opens at 9 am.</dd>
    <dt>Corrected to</dt><dd data-field="true">Reception opens at 10 am.</dd>
    <dt>Reason</dt><dd data-field="why">The winter timetable started on 1 Nov.</dd>
    <dt>Impact</dt><dd data-field="changes">Early arrivals wait in the courtyard until 10.</dd>
    <dt>Issued by</dt><dd data-field="by">Asha, front desk</dd>
    <dt>Issued on</dt><dd data-field="date"><time datetime="2026-11-08">8 Nov 2026</time></dd>
  </dl>
  <div data-field="original">...the page it is pinned over...</div>
</sg-erratum>
```

All six fields are required, with an ISO day for the date. With JavaScript disabled, the authored `<dl>` markup renders in place and reads in order. With JavaScript enabled, the element formats the slip from those fields as plain text and replaces the authored list while leaving the `data-field="original"` node untouched.

You can also pass `erratum.data = { said, true, why, changes, by, date }` from script. All values are inserted as plain text, so markup characters render literally.

## What it does

| Feature | Behaviour |
|---|---|
| Mark as read | Collapses the slip to one summary line, `"Correction, 8 Nov 2026: Reception opens at 10 am."` All six fields remain in the DOM (`hidden`), and the toggle button updates to `"Show the correction"` while retaining focus. |
| `read` attribute | Reflects the collapsed state so servers can pre-render acknowledged corrections. `unpin()` and `pin()` toggle it from script. |
| Announcement | Uses `role="status"` and announces once through the core announcer: `"Correction: <true>. Previously stated: <said>"`. Reconnecting or redrawing the same correction does not repeat it. |
| Events | `sg-erratum-read`, `sg-erratum-pin`, `sg-erratum-invalid { reason, missing }`. |

## Public variant

`variant="public"` renders a static printed correction on a document page: no toggle button, always expanded and flat, unannounced, and `role="note"` instead of `role="status"`.

## Registers

Erratum uses static paper styling with no border radius, box shadow, animation, or transition in any register.

| Register | Appearance |
|---|---|
| quiet | Ruled slip with a hairline border, double top rule, and hairline dividers between rows. No tilt. |
| warm | Raised cream paper with a slight static tilt (-0.7 deg) and a small square pin. |
| playful | Laterite top rule, 1.2 deg static tilt, and a laterite pin. |

The tilt is a static transform while pinned, so it stays unchanged under `prefers-reduced-motion`. It flattens when collapsed, in `variant="public"`, and in print. Text uses `--sg-text`, and labels and byline use `--sg-text-soft` at 4.9:1 contrast or higher across all surfaces, palettes, and themes.

## If a field is missing

The element sets `data-invalid="incomplete"`, displays `"Correction incomplete; displaying original text."`, renders any supplied values as plain text, and emits `sg-erratum-invalid`. No toggle button or `role="status"` region is created.

## Limits

This component does not persist read state beyond the `read` attribute, which the host page manages. It does not cryptographically sign or seal corrections (use `slip` and `seal` for that), nor does it link to external documents beyond its surrounding markup.

## Accessibility

Native elements first, plain text for every field, and zero motion. Automated checks live in `erratum.check.mjs` and `erratum.test.js`.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The pin is a decorative CSS pseudo-element; every fact is text (`packages/components/erratum/erratum.css`). |
| 1.3.1 Info and relationships | Meets | A `<dl>` of labelled rows, a `<time datetime>`, and a native `<button>`. Authored markup reads in place without JavaScript (`erratum.check.mjs`). |
| 1.4.1 Use of color | Meets | The slip is distinguished by rules, heading, and field labels rather than colour alone; button states use visible labels (`"Mark as read"` and `"Show the correction"`, `erratum.core.js`). |
| 1.4.3 Contrast (minimum) | Meets | `erratum.test.js` computes 4.5:1 from token values on every surface, palette, and theme (lowest 4.93:1); `erratum.check.mjs` measures 5.49:1 lowest on painted pixels. |
| 1.4.4 Resize text | Meets | Sized in `rem` and `em` with no fixed heights (`erratum.css`). |
| 1.4.10 Reflow | Meets | `erratum.check.mjs` verifies zero horizontal overflow at 390 px in playful register. |
| 1.4.11 Non-text contrast | Meets | The Mark as read button has a 1 px `--sg-text` border (9.5:1 or more) and a 2 px focus ring (`erratum.check.mjs`). |
| 1.4.12 Text spacing | Meets | No fixed heights and no clipping (`erratum.css`). |
| 2.1.1 Keyboard | Meets | Native `<button>`: `erratum.check.mjs` tests Enter, Tab, and Shift+Tab. |
| 2.1.2 No keyboard trap | Meets | No focus capture; `erratum.js` binds only `click` on the native button. |
| 2.4.3 Focus order | Meets | The button follows the slip text in DOM order and retains focus after activation (`erratum.check.mjs`). |
| 2.4.7 Focus visible | Meets | `erratum.check.mjs` verifies a 2 px visible focus outline on the button. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | `erratum.css` uses no `position: fixed` or `sticky`. Host pages must keep sticky headers clear of focused buttons. |
| 2.5.3 Label in name | Meets | Accessible name matches the visible button label (`"Mark as read"` or `"Show the correction"`, `erratum.check.mjs`). |
| 2.5.8 Target size (minimum) | Meets | `erratum.check.mjs` measures the button at 44 px or larger on both axes at 390 px. |
| 4.1.2 Name, role, value | Meets | Native `<button>`, `role="status"` on the slip text, and `role="note"` on the public variant. Zero axe violations across all tested states and themes (`erratum.check.mjs`). |
| 4.1.3 Status messages | Meets | Correction announces once via the core announcer (`ariaNotify` and live-region paths tested in `erratum.check.mjs`). |

**The page author owns:**

- Provide the six fields in the page language, adding `lang` attributes for foreign-language text (3.1.2).
- Keep the `data-field="original"` block inside the element so original content stays paired with its correction.
- Ensure sticky page headers or banners do not cover the toggle button when focused (2.4.11).
