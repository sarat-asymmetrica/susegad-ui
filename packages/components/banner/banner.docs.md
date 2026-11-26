# Banner

`<sg-banner>` is a page-top announcement bar ("Closed for the monsoon, back 1 October"). Visitors can dismiss it with a close button, and dismissals persist in `localStorage`. New banners announce once per session to screen readers, optional `until` attributes expire automatically in IST, and both reading and dismissal fall back cleanly when storage is disabled. Content stays in standard DOM text for browse-mode navigation.

## Use

```html
<link rel="stylesheet" href="susegad/components/banner/banner.css">
<script type="module" src="susegad/components/banner/banner.js"></script>

<sg-banner id="monsoon" until="2027-09-30">
  Closed for the monsoon, back <time datetime="2027-10-01"></time>.
</sg-banner>
```

The words are yours and sit inside the element, so the page reads without any script. Put the banner first in `<body>` after the skip link, above the header. Use one at a time; a second is a different banner for a different reason, and a burst of announcements is read as the last one.

An empty `<time datetime="…">` is populated with a formatted date in IST in the page language ("1 October", or `"1 ऑक्टोबर"` in Konkani). Pre-populated `<time>` elements remain untouched. The `back` attribute simplifies the common return-date pattern:

```html
<sg-banner id="shop" until="2027-09-30" back="2027-10-01">Closed for the monsoon.</sg-banner>
<!-- English: "Closed for the monsoon. Back 1 October"; Romi: "… 1 Otubr porot" -->
```

From a script:

```js
const banner = document.querySelector('sg-banner');
banner.addEventListener('sg-banner-dismiss', e => console.log(e.detail)); // { id, reason: 'user' | 'api', remembered }
await banner.dismiss();   // as if the cross were pressed; resolves to whether the browser kept it
banner.reset();           // forget the dismissal and show it again (a "show announcements" setting)
```

## Attributes

| Attribute | Values | What it does |
|---|---|---|
| `id` | text | Names the banner in the browser's memory (`sg-banner:<id>`). With an id, editing the words keeps a dismissal; without one, the key comes from the words, so a banner whose words change shows again. |
| `until` | `2027-09-30` or `2027-09-30T18:00` | Read in IST. A date alone means through the end of that day; with a time, until that moment. After it the banner shows nothing, is not announced, and takes no room. Absent or not a date: it never expires. |
| `back` | `2027-10-01` | Adds the line "Back 1 October" after the words, in the page's language. |
| `label` | text | The region's name for assistive technology. Default "Announcement" (or its Konkani). |
| `register` | `quiet`, `warm`, `playful` | Inherited from the page by default. |

## Registers

| | Look | Motion |
|---|---|---|
| quiet | a plain strip with one hairline under it | fades out in 120 ms when dismissed |
| warm | a sheet of paper with a pencil rule ruled under it, drawn a little differently for each banner | the rule is drawn in two strokes when the banner arrives; the strip folds away in 200 ms |
| playful | bunting strung along the bottom edge, small paper flags in the palette's colours | the flags drop in one after another and swing once; the strip folds away in 200 ms |

Under reduced motion every register shows the finished strip, and a dismissal is instant. In forced colours the decoration is dropped, the room it reserved goes with it, and the strip gets a plain border.

## What it remembers

A dismissal is one `localStorage` key per banner, `sg-banner:<id>`, holding the time it was dismissed. Every read and write is wrapped, because storage can be missing (a private window, blocked site data, a sandboxed frame) or full. With no storage the banner shows on every visit, a dismissal lasts for the life of the page, and `dismiss()` resolves to `false` so the page can say so. Nothing leaves the visitor's browser.

An expired banner beats a dismissed one, and a banner that arrives already dismissed or out of date says nothing aloud.

## Words

The label, the cross's name, the announcement and the "Back" line are in `banner.strings.js`, in English and in Konkani (Devanagari and Romi). The Konkani is a draft for a native reader. The language is the nearest `lang` above the banner.

## Accessibility

- The banner is a named region ("Announcement"). The dismiss button is labelled "Dismiss announcement" so multiple banners are clearly distinguished.
- Announcements fire through `announce()` **once per session**, not on every navigation: the first page displaying the banner announces `"Announcement: Closed for the monsoon, back 1 October."`, and subsequent pages in the same tab remain silent. State is tracked in `sessionStorage` (all reads and writes guarded with `try/catch`), so closing or opening a new tab starts a fresh session. When storage is unavailable, the banner announces on load. It avoids `aria-live` on the banner itself so browse-mode reading stays uncluttered and announcements never double up.
- **Without JS,** the banner renders its plain message text without a dismiss button, and `until` expiration is ignored; server-rendered sites without JS should remove expired banners at build or request time.
- Dismissing a banner while focus is inside moves focus to the next focusable element on the page, or `<main>` (`tabindex="-1"` added if needed) when none follows.
- The cross is 44 by 44 px and answers a press in every register (`docs/contributing/touch-contract.md`).
- Decorative graphics (the rule and bunting) are `aria-hidden` in reserved space so they never overlap text.
- Dates render inside `<time datetime>` elements to keep machine-readable timestamps paired with display text.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The cross is an SVG set `aria-hidden="true"` inside a button that carries the name, and the rule and the bunting are `aria-hidden`: `packages/components/banner/banner.check.mjs`, "every banner is a named region with a named cross" and "the decoration is hidden from assistive technology". |
| 1.3.1 Info and relationships | Meets | The banner is a `role="region"` with a name, and each date is a `<time datetime>`: `packages/components/banner/banner.check.mjs`, "every banner is a named region with a named cross" and "each <time> keeps its datetime beside its words". |
| 1.4.1 Use of color | Meets | Meaning is carried by message text rather than colour, and the close control has a distinct cross shape. Playful bunting is decorative and `aria-hidden`: `packages/components/banner/banner.check.mjs`, "the decoration is hidden from assistive technology". |
| 1.4.3 Contrast (minimum) | Meets | Manual test, 2026-10-08 (throwaway Playwright script, the demo, painted colours read in the browser): message text on the strip is 13.57:1 and 12.71:1 in quiet (light, dark), 11.36:1 and 15.27:1 in warm, 12.48:1 and 9.41:1 in playful; the cross is 5.92:1 or more in every register and theme. Axe, 0 violations: `packages/components/banner/banner.check.mjs`, "axe, <theme>, <register>: 0 violations". |
| 1.4.4 Resize text | Meets | Manual test, 2026-10-08: the demo at 320 px with the root font size at 200 percent, three registers: page width 320 and no banner text clipped (throwaway Playwright script). Sizes are `rem`, `em` and tokens: `packages/components/banner/banner.css`. |
| 1.4.10 Reflow | Meets | Manual test, 2026-10-08: the demo at 320 CSS px, three registers: page width 320, every banner inside the screen. `packages/components/banner/banner.check.mjs`, "<register>: no sideways scroll at 390 px". |
| 1.4.11 Non-text contrast | Meets | The cross is `--sg-text-soft`, 5.92:1 or more on the strip in every register and theme (the 1.4.3 row), and its focus ring is `--sg-focus`: `packages/tokens/tokens.test.js`, "focus ring and control borders are 3:1 or more on every surface". |
| 1.4.12 Text spacing | Meets | Manual test, 2026-10-08: the WCAG text-spacing values (line height 1.5, letter 0.12em, word 0.16em) injected on the demo at 320 px, three registers: every banner's last line ends above the strip's lower edge (554 of 570 px for the first quiet banner) and the bunting and the rule stay below the words (throwaway Playwright script). No check in the repository asserts it yet. |
| 2.1.1 Keyboard | Meets | The cross is a native button: `packages/components/banner/banner.check.mjs`, "Enter on the cross dismisses it and focus moves on to the next thing on the page" and "Space works too". |
| 2.1.2 No keyboard trap | Meets | Nothing takes focus by itself and Tab passes through: `packages/components/banner/banner.check.mjs`, "Tab reaches the cross first"; dismissing with the keyboard moves focus on. |
| 2.2.2 Pause, stop, hide | Meets | The only motion is a single arrival of at most 0.8 s and a 200 ms exit; nothing repeats. The banner can be hidden with the cross. `packages/components/banner/banner.check.mjs`, "reduced motion: no animation runs on arrival" and "playful: the strip folds away over several frames". |
| 2.3.1 Three flashes or below threshold | Meets | Nothing flashes: the flags move once, through a swing of a few degrees (`packages/components/banner/skins/playful.js`), and the strip fades or folds. |
| 2.4.3 Focus order | Meets | The banner sits where the author puts it (first in the page, after the skip link) and has one control. When it goes with focus inside, focus moves to the next focusable thing after it: `packages/components/banner/banner.check.mjs`, "Enter on the cross dismisses it and focus moves on to the next thing on the page". |
| 2.4.7 Focus visible | Meets | `packages/components/banner/banner.css` draws the token focus outline on the cross and on links in the words; `tools/touch.check.mjs` requires a focus style. |
| 2.4.11 Focus not obscured (minimum) | Meets | The banner is in the flow of the page and is never fixed or sticky (`packages/components/banner/banner.css` sets no `position: fixed` or `sticky`), so it cannot cover another control. |
| 2.5.3 Label in name | Meets | The close button is icon-only and carries `"Dismiss announcement"` (`packages/components/banner/banner.check.mjs`, "every banner is a named region with a named cross"). |
| 2.5.8 Target size (minimum) | Meets | `packages/components/banner/banner.check.mjs`, "<register>: the cross is a thumb's size": 44 by 44 px in every register at 390 px. |
| 4.1.2 Name, role, value | Meets | A named region and a native button with a name: `packages/components/banner/banner.check.mjs`, "every banner is a named region with a named cross". Axe, 0 violations, with a cross focused: "axe, <theme>, with a cross focused: 0 violations". |
| 4.1.3 Status messages | Meets | The announcement is made through `announce()` once per visit: `packages/components/banner/banner.check.mjs`, "ariaNotify: said once, with the label and the words", "a second page of the same visit does not say it again" and "no ariaNotify: one polite live region says it once"; a banner that arrives dismissed or out of date says nothing ("a banner that arrives already dismissed says nothing", "gone at midnight in Panjim, and silent"). |

**The page author owns:**

- The words, in the language of the page, short and specific, with a date rather than "tonight" or "today" so that a banner cannot outlive its night. `lang` on a banner in another language (3.1.2).
- An `until` date on a banner that is about a day or a season, so it ends by itself.
- Where the banner sits: first on the page, after the skip link, and not fixed or sticky over other controls (2.4.11).
- Links inside the words: meaningful text, not "click here" (2.4.4).

## Checks

`node --test packages/components/banner/banner.test.js` covers the pure core: `until` parsed in IST (verified across New York, London, and Auckland time zones), phase transitions, storage keys, missing/blocked/full storage fallbacks, localized dates in English and both Konkani scripts, announcements, and rule/bunting geometry. `node packages/components/banner/banner.check.mjs` verifies browser behaviour: markup, persistent dismissal across reloads, storage error handling, one-time announcements via both paths, `until` rollovers across three time zones, focus management on dismiss, all three registers, reduced motion, and axe.
