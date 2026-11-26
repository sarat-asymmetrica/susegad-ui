# Skeleton

`<sg-skeleton>` stands in for a region while its content is loading, and steps aside the moment the content is there.

## Usage

```html
<link rel="stylesheet" href="susegad/components/skeleton/skeleton.css">
<script type="module" src="susegad/components/skeleton/skeleton.js"></script>

<sg-skeleton busy shape="list" lines="3" label="your guests">
  <!-- the real list goes here when it arrives -->
</sg-skeleton>
```

Put the content inside the element, then remove `busy` (or set `el.busy = false`). If the content is already there when the page renders, leave `busy` off and nothing is drawn.

Pick the shape that looks most like what is coming, so the page does not jump when it arrives:

| shape | draws |
|---|---|
| `text` (default) | `lines` bars of text, the last one shorter |
| `card` | a picture, a title and `lines` bars |
| `list` | `lines` rows, each a circle and two bars |
| `media` | one 16:9 picture |

## Attributes, properties and events

| Name | Type | What it does |
|---|---|---|
| `busy` | boolean attribute, and the `busy` property | While set, the content is hidden, the element is `aria-busy`, and the placeholder shows. |
| `shape` | `text`, `card`, `list` or `media` | The placeholder layout. Unknown values fall back to `text`. |
| `lines` | number, 1 to 12 (default 3) | Lines of text, or rows of a list. |
| `label` | text | What is loading, as a noun phrase in lower case: `label="your guests"` gives "Loading your guests", then "Your guests loaded". |
| `seed` | number or text | Changes the bar widths. The same seed always gives the same placeholder. |
| `register` | `quiet`, `warm` or `playful` | Overrides the page's register for this element. |
| `sg-loaded` | event | Fires once when `busy` goes away, with `detail: { label }`. |

## Registers

- **Quiet:** flat blocks a shade deeper than the surface. Nothing moves while waiting; the content fades in within 150 ms.
- **Warm:** the placeholder drawn in pencil, with light shading where a picture goes. Nothing moves while waiting. When the content arrives, each outline is traced in ink (about a third of a second), then the drawing gives way to the content.
- **Playful:** soft colour washes and a doodled picture in the accent ink. It is meant to boil on twos while waiting (three drawings swapped twelve times a second); as built it does not: the swap is set with `easing: 'step-end'` on the whole animation, which holds the first drawing for the whole cycle, so the playful skeleton is still while waiting (manual test, 2026-10-07: opacity of the three drawings read `1,0,0` on every one of 20 samples 40 ms apart). The only motion is the ink-in on arrival. Known bug, for the skeleton's owner: per-keyframe `step-end` would make it boil.
- **Reduced motion:** the placeholder is still, and the content appears at once when it arrives.

## Accessibility

- While busy, the element has `aria-busy="true"` and holds a visually hidden `role="status"` line saying what is loading. The drawing is `aria-hidden`.
- The content is hidden with `display: none` while busy, so nobody reads stale or half-rendered content.
- When the content arrives it joins the accessibility tree at once, even while the warm ink-in is still playing, and "… loaded" is announced once.
- Nothing in the skeleton takes focus.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The drawing has `aria-hidden="true"` (`packages/components/skeleton/skins/draw.js`), and a visually hidden status line announces what is loading. Manual test, 2026-10-07 (throwaway Playwright script on the playful demo): `aria-hidden` is `true` and the status reads "Loading the room details". `packages/components/skeleton/skeleton.test.js`: "strings say what is loading and when it has arrived". |
| 1.3.1 Info and relationships | Meets | `packages/components/skeleton/skeleton.css` hides the content with `display: none` while busy, so nobody reads stale or half-rendered content, and when it arrives it joins the accessibility tree at once. Manual test, 2026-10-07: busy, the card's content has `display: none`, `aria-busy="true"` is set and the status is `role="status"`; after the content arrives `aria-busy` is `false`, the content is `display: block` and the status reads "The room details loaded" (throwaway Playwright script). |
| 1.4.1 Use of color | Not applicable | The placeholder carries no meaning through colour: the status line announces what is loading, and the shapes suggest the incoming layout. |
| 1.4.3 Contrast (minimum) | Not applicable | The skeleton displays no visible text, only shapes and a visually hidden status line. Loaded content uses the page's text colours. |
| 1.4.4 Resize text | Meets | Manual test, 2026-10-07: demo with the root font size at 200 percent at 1280 px, three registers, nothing wider than the screen (throwaway Playwright script). The placeholder is drawn to the width of its box and redrawn on resize (`packages/components/skeleton/skins/draw.js`). |
| 1.4.10 Reflow | Meets | Manual test, 2026-10-07: demo at 320 CSS px, three registers, page width 320, no sideways scroll (throwaway Playwright script). |
| 1.4.11 Non-text contrast | Not applicable | Placeholder blocks and outlines are layout hints rather than essential graphics or controls, so 1.4.11 does not apply. A visually hidden `role="status"` line ("Loading your guests", then "Your guests loaded") announces state in `packages/components/skeleton/skeleton.core.js` (`packages/components/skeleton/skeleton.test.js`). For reference, the blocks measure 1.07:1 to 1.19:1 against `--sg-surface` and 1.19:1 to 1.53:1 against `--sg-surface-raised` (`resolveRoles` from `packages/tokens/tokens.js`, every palette, light and dark). Any page relying on the skeleton as the sole visual cue without visible status text owns that choice. |
| 1.4.12 Text spacing | Meets | Manual test, 2026-10-07: WCAG text-spacing values injected on the demo, three registers, page width 320 with no sideways scroll (throwaway Playwright script). The skeleton contains no visible text. |
| 2.2.2 Pause, stop, hide | Meets | Manual test, 2026-10-07 (throwaway Playwright script, playful demo, three animations running, 20 samples 40 ms apart while busy): opacity stayed `1,0,0` every frame, so nothing visibly animates while waiting in any register (matching current code behaviour rather than the intended wobble described in Registers). The only motion is the one-third-second ink-in on arrival triggered when content loads (`packages/components/skeleton/skins/playful.js`). Reduced motion shows the still. If the wobble is restored to loop while busy, re-evaluate this criterion. |
| 2.3.1 Three flashes or below threshold | Meets | Same manual test: no frame changes while busy. Arrival fades in over 140 to 220 ms and ink-in traces outlines once (`packages/components/skeleton/skeleton.css`, `sg-skeleton-in`). Nothing flashes. Re-test if the playful wobble is restored to cycle three frames at 12 fps. |
| 4.1.2 Name, role, value | Meets | `aria-busy` conveys busy state and a `role="status"` line names what is loading; nothing in the skeleton takes focus. axe: `tools/axe.mjs --url /packages/components/skeleton/demo.html`: 0 violations across 6 runs (three registers, light and dark, desktop), 2026-10-07. |
| 4.1.3 Status messages | Meets | Added because the component is a status region. Announces "Loading ..." while busy and "... loaded" once on arrival in a pre-mounted `role="status"` region (`packages/components/skeleton/skeleton.js`; `skeleton.test.js`, "strings say what is loading and when it has arrived"). Manual test, 2026-10-07: read "The room details loaded". |

**The page author owns:**

- Saying in visible words that something is loading, if the skeleton is the only sign of it for sighted readers (1.4.11).
- The `label`, describing what is loading ("your bookings") in the page language; built-in strings ("Loading ...", "... loaded") in `skeleton.core.js` are fixed English, so mark foreign-language pages with `lang` (3.1.2) or override them.
- The content that replaces the skeleton, its contrast and its headings (1.4.3, 1.3.1).
- Rendering `busy` only when a script will clear it, and not leaving it on after a failed load (a skeleton that never resolves says "Loading" for ever).

## What moves, and why

A skeleton does not know how far along the work is, so nothing in it suggests an amount. Playful's wobble, which is meant to say only that something is still coming and to stop when the region is off screen, does not currently show (see Registers). The ink-in is triggered by the content arriving, never by a timer.
