# Facts for the Wright pieces (checked 10 November 2026)

Two kinds of answer below. "Reported" means a web source, with its date. "Inferred" means I joined sourced facts together and no source states the result. I had no browser and no device, and I could not run a screen reader, so every statement about VoiceOver, TalkBack and the on-screen keyboard is a report or an inference, never a measurement. Where a source is old or thin I say so.

## Summary

**1. Sticky and blend modes:** A sticky box forms a stacking context, and a stacking context is an isolated group, so a `multiply` descendant blends only with what is inside that box. `margin-figure` therefore takes artwork with real transparency and uses no blend mode. Putting `transform`, `will-change`, `contain: paint`, `isolation`, `opacity` below 1, `filter` or `clip-path` on the margin column does not help, because each one isolates in the same way.

**2. A docked bar:** The keyboard resizes only the visual viewport on iOS Safari and, by default, on Chrome for Android, so a `position: fixed; bottom: 0` bar keeps its place and the keyboard can cover it. W8's default holds with three adjustments: hide the dock while the keyboard is up instead of trying to ride above it (iOS 26 has reports of a wrong `visualViewport.offsetTop`), treat the VirtualKeyboard API as a Chromium-only extra, and tell the consumer that a non-zero safe-area inset needs `viewport-fit=cover` in its own viewport meta.

**3. A twelve-column table with screen readers:** The one technique with a published "works with screen readers" claim is visually hidden full text with the letter marked `aria-hidden`. `abbr` on `<th>` and `<abbr title>` are reported not to help on iOS, and `aria-label` on `<th>` is reported as poor. I found no evidence that headers stop being announced at 390 px, and no test of narrow widths at all, so W5's "real table throughout" stands with the hidden-text technique, and the Rasika pass should include a phone check with VoiceOver and TalkBack.

## 1. Sticky and `mix-blend-mode`

**The spec says a sticky box is a stacking context.** CSS Positioned Layout Level 3, section 2.2: "Fixed and sticky positioned boxes nonetheless form a stacking context." This holds even when `z-index` is `auto`. (W3C CSS Positioned Layout Module Level 3, Working Draft, 7 October 2025)

**The spec says a stacking context is an isolated group.** Compositing and Blending Level 1, section 3.2: "Everything in CSS that creates a stacking context must be considered an 'isolated' group." An element with a blend mode "must blend with all the underlying content of the stacking context" that contains it, so content outside that stacking context is not part of its backdrop. The spec's own example shows a `difference` image that does not blend with the body background once a parent has `opacity`. (W3C Compositing and Blending Level 1, Candidate Recommendation Draft, 21 March 2024)

**So a sticky margin column hides the page from the drawing.** A multiplied drawing inside a sticky column blends only with the column's own contents. If the column is transparent, the backdrop is transparent, `multiply` has nothing to darken, and the drawing shows as it is, which fits the white box the specimen showed. This is by design, not a browser bug. (inferred from the two specs above; request of 10 November 2026)

**Other engines call it intended.** A Chromium issue about `transform` disabling `mix-blend-mode` was answered "Pretty sure this is working as intended" (Chromium issue 429468, undated in the result I read). A Webflow forum thread reports that a sticky parent removed a child's blend effect while `position: relative` kept it (undated, secondary). I found no WebKit or Chromium bug filed against sticky and blending specifically.

**Properties with the same effect.** MDN lists these as creating a stacking context, and each therefore isolates a blending descendant: `position: fixed` or `sticky`; `opacity` below 1; any `transform`, `scale`, `rotate` or `translate` other than `none`; `filter`; `backdrop-filter`; `perspective`; `clip-path`; `mask`; `isolation: isolate`; `will-change` naming any of those properties; `contain: layout` or `paint` (including `strict` and `content`); `container-type: size` or `inline-size`; `mix-blend-mode` other than `normal`; top-layer elements; and flex or grid items with a `z-index` other than `auto`. (MDN, Stacking context, last modified 28 September 2026)

**The SVG exception does not rescue an HTML column.** In SVG content 2D transforms must not cause isolation, but that applies to SVG elements only. (W3C Compositing and Blending Level 1, 21 March 2024)

**What `margin-figure` does instead.** It takes artwork with real alpha: PNG or WebP with an alpha channel, or SVG. The page colour shows through the transparent parts with no blend mode and no dependence on any ancestor's stacking context, so the column can be sticky, transformed or filtered without changing how the artwork looks. The builder should test it against a fixture with a non-white page colour behind the column, since a white-background image would pass on a white page and hide the fault.

## 2. A bar docked at the bottom

### Safe area

**When it is non-zero.** `env(safe-area-inset-bottom)` is `0` when the viewport is a plain rectangle and nothing such as a toolbar or dynamic keyboard occupies viewport space, and a pixel value above 0 otherwise. (MDN, env(), last modified 8 October 2026)

**`viewport-fit=cover`.** MDN describes `cover` as scaling the viewport to fill the whole display and recommends using the `env()` inset variables with it. MDN's `env()` page does not say the insets are zero without it. My understanding is that an iPhone with a home indicator reports a non-zero bottom inset only when `viewport-fit=cover` is set, but I did not find a source today that states it, so check it on a phone. (MDN, viewport meta, last modified 23 September 2026; MDN, env(), 8 October 2026)

**What the builder does.** Write the dock's bottom padding as `calc(var(--sg-dock-offset, 0px) + env(safe-area-inset-bottom, 0px))`, which is safe when the inset is zero. Document that a consumer wanting the home-indicator gap must add `viewport-fit=cover` to its own viewport meta.

### What the keyboard does to a fixed bar

**Layout viewport versus visual viewport.** "The on-screen keyboard (OSK) can shrink the visual viewport without affecting the layout viewport." (MDN, VisualViewport, last modified 12 August 2026)

**Chrome for Android.** Since Chrome 108 (late 2022) the default resizes only the visual viewport, the same as Safari and Chrome on iOS. The Chrome team says fixed elements stay put and can be obscured by the keyboard, though the article does not discuss bottom-anchored bars specifically, so for the bottom bar this is an inference. (Chrome for Developers, "Viewport resize behavior", October 2022)

**iOS Safari.** The layout viewport does not resize: `window.innerHeight` stays the same when the keyboard opens, and iOS scrolls the visual viewport instead, firing `resize` and `scroll` on `visualViewport` but no `resize` on `window`. (developer notes found by search, undated, secondary) A 2017 WebKit bug, "a fixed bottom bar can be clipped out when the keyboard is visible" (WebKit bug 167710, reported and fixed 1 February 2017), shows the problem is long-standing. Its fix concerned fixed inputs docking to the visible area, so I do not read it as a guarantee for an arbitrary fixed bar.

**iOS 26 is a soft spot.** Apple Developer Forums threads report that after the keyboard closes `visualViewport.offsetTop` does not return to 0 and fixed headers and footers stay misaligned (iOS 26.0.1, one reply saying a later beta worked again; Apple Developer Forums, threads 800125 and 800154, 2025). A separate thread from April 2026 reports the viewport shifting and a fixed header jumping when the keyboard opens, with no reply or fix (Apple Developer Forums, thread 824765, April 2026). These are forum reports, not WebKit bugs with a status, so treat the problem as live.

### Events

**`visualViewport` support.** Baseline Widely available, across browsers since August 2021, with `resize`, `scroll` and `scrollend` events. (MDN, VisualViewport, last modified 12 August 2026)

**The usual pattern.** Work out the covered height from `window.innerHeight` and `visualViewport.height` (some also subtract `visualViewport.offsetTop`), then lift the bar by that amount or hide it while a text field has focus. Listen to both `resize` and `scroll` on `visualViewport`, since iOS fires both. (developer notes found by search, undated, secondary)

### `interactive-widget`

**Values and default.** `resizes-visual` (the default), `resizes-content` and `overlays-content`. (MDN, viewport meta, last modified 23 September 2026)

**Who honours it.** Chrome for Android from version 108. Chrome on iOS and iPadOS are excluded because they use WebKit. (Chrome for Developers, "Viewport resize behavior", October 2022)

**Safari.** caniuse lists it as not supported in Safari through the versions shown (to 26.4 for `resizes-visual` and `overlays-content`), WebKit has an open request from 2023 (bug 259770), and a W3C mailing list post from August 2026 says Android supports `resizes-content` and Safari does not. I found no stable Safari release that adds it. (caniuse, `interactive-widget` rows, read 10 November 2026; WebKit bug 259770, 2023; public-webapps-github list, August 2026)

**Firefox.** I found no source for Firefox's position, so I make no claim.

**Defaults by platform.** Chrome for Android: `resizes-visual`. iOS Safari: behaves like `resizes-visual` and cannot be changed. (Chrome for Developers, October 2022)

**What it means for the dock.** A component library cannot set the consumer's viewport meta, and `resizes-content` would help Chrome for Android only. The dock should not depend on it.

### VirtualKeyboard API

**Where it ships.** `navigator.virtualKeyboard`, `overlaysContent` and the `keyboard-inset-*` environment variables (`top`, `right`, `bottom`, `left`, `width`, `height`) are in Chromium browsers only: Chrome and Edge 94 and later, Opera 80 and later, Samsung Internet 17 and later, and Chrome for Android. Safari is listed as not supported in every version, and Firefox in every version including Firefox for Android. MDN marks it experimental, "Limited availability", and secure contexts only. (caniuse, VirtualKeyboard API, read 10 November 2026; MDN, VirtualKeyboard API, last modified 6 November 2025)

**Behaviour to know.** Setting `overlaysContent = true` stops the browser resizing for the keyboard and makes `env(keyboard-inset-height)` meaningful, so the page decides the layout. It changes the whole page, so it is the consumer's decision and the dock should not switch it on. I did not read the spec text today, so this sentence rests on the API's published purpose and needs a Chrome Android check.

### Does W8's default hold

**Mostly yes.** "The consumer sets `--sg-dock-offset` to its bar's height; the dock adds `env(safe-area-inset-bottom)`, reserves its own height at the end of the page, and yields to the on-screen keyboard (`visualViewport` resize; the VirtualKeyboard API where present)" matches the facts above, with three adjustments:

1. **Yield by hiding.** On iOS the only signal is `visualViewport`, and the iOS 26 reports say its `offsetTop` can be wrong after the keyboard closes. Hiding the dock while `visualViewport.height` is well below `window.innerHeight`, or while a text field holds focus, is safer than riding above the keyboard. Restore it when both signals say the keyboard has gone.
2. **VirtualKeyboard is an enhancement only.** It reaches Chromium alone. Feature-detect it, never require it, and never set `overlaysContent` from the library.
3. **Name the consumer's job.** The consumer supplies `viewport-fit=cover` for a non-zero inset and owns its own bar. The piece's prompt should say so.

The hide logic and the reserved space both need a real iPhone and a real Android phone before the piece leaves experimental. I have no measurement of either.

## 3. A twelve-column table at 390 px with VoiceOver and TalkBack

**The newest systematic test is old.** The only test of column headers in mobile screen readers that I found is Adrian Roselli's, dated 20 February 2022: Safari 15.2 with VoiceOver on iPadOS 15.1 (an iPad, not an iPhone), Chrome 96 to 97 and Firefox 96 to 98 with TalkBack 9.1 on Android 12. Headers at the end, mid-table or in a footer were not announced by VoiceOver or by TalkBack in Chrome. In the two tests with an extra header row, the second set of headers was ignored, which implies first-row headers are announced. Firefox with TalkBack announced no column headers in any test. A plain first-row table was not a test of its own, so "first-row headers are announced on VoiceOver and on TalkBack in Chrome" is an inference. (Adrian Roselli, "Column Headers and Browser Support", 20 February 2022)

**Does a narrow width or overflow change it?** I found no source that tests header announcement against viewport width or horizontal overflow, so I cannot say it does or does not. For the wrapper, Roselli's pattern is a div with `overflow: auto`, `role="region"`, an accessible name and `tabindex="0"` around the table, leaving the table's own semantics alone. (Adrian Roselli, "Under-Engineered Responsive Tables", November 2020; "Keyboard-Only Scrolling Areas", June 2022) He also reports that scroll containers, tables included, cannot be scrolled by keyboard in Safari (WebKit bug 277290, 2024, status not read), which matters to keyboard users more than to a phone.

**Which technique works.** From Roselli's calendar-table note (9 August 2022, updated 12 June 2025):

- **`abbr` attribute on `<th>`:** browsers do not expose it. It helps only macOS Safari with VoiceOver, not iOS Safari with VoiceOver. WebKit bug 243744, "`<th abbr>` not exposed to users", was filed 9 August 2022 and the page I read still shows it as NEW. (Adrian Roselli, 2022, updated 2025; WebKit bug 243744)
- **`<abbr title>` inside `<th>`:** Safari does not expose `<abbr>`. macOS VoiceOver picks it up with Chrome and Firefox, but it does not help iOS Safari with VoiceOver. (Adrian Roselli, 2022, updated 2025)
- **`aria-label` on `<th>`:** quoted as "Screen reader support for `<th aria-label>` is poor", with advice to avoid `aria-label` and `aria-labelledby` on column headers. (Adrian Roselli quoting Sarah Higley, 2022, updated 2025)
- **Visually hidden full text with the short form `aria-hidden`:** Roselli says this "will work with screen readers", and accepts the mismatch between what is seen and what is spoken for non-interactive column headers. He did not test TalkBack. (Adrian Roselli, 2022, updated 2025)

**Sources I could not use.** TetraLogical's HTML support work does not cover table headers or `abbr` on mobile in the text I read, and its VoiceOver on iOS and TalkBack tables are marked in progress (TetraLogical, 10 July 2025). The a11ysupport.io `th` page returned only a heading when fetched, and I did not read PowerMapper's tables, so I cite neither for a result.

**What the builder does.** Use a real `<table>` with each month header written as `<th scope="col"><span class="sg-visually-hidden">January</span><span aria-hidden="true">J</span></th>`, using whatever visually-hidden class the library already has. Put the table in a named, focusable scroll wrapper only if it can overflow. Avoid `abbr`, `<abbr title>` and `aria-label` here. On this evidence a list alternative is not needed, because nothing I found says headers vanish at 390 px, but the evidence is thin and nearly five years old, so the Rasika pass should record a VoiceOver on iPhone and a TalkBack check, swiping cell to cell along a row, before promotion.

**A design point, not a source finding.** One letter is ambiguous to a sighted reader for J (January, June, July), M (March, May) and A (April, August). The hidden full name solves it for assistive technology only, so the Sutradhar may want to ask whether W5's one letter should become two letters ("Ja", "Ju", "Jl") or sit under a year heading that makes the order obvious.
