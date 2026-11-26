# Browsers

Browser support matrix, graceful fallbacks, verification methodology, and bug-reporting instructions.

Written for front-end engineers and compliance reviewers evaluating Susegad UI. Every claim cites the specific file or check that verifies it; unverified behaviour is marked explicitly. Notes for maintainers live at the end under "For maintainers".

## The short version

- Every component wraps a native HTML element (`<button>`, `<dialog>`, `<details>`, `<select>`) with a skin layer. When the skin cannot run, the native element continues to function.
- When a browser lacks a newer platform API, the library falls back to an equivalent simpler implementation so nothing renders blank (see "What degrades, and how").
- Automated checks run in three engines: Chromium, WebKit (Safari's engine), and Firefox. Chromium is a required CI gate; WebKit and Firefox run on every change with published results, though they remain informational until their open findings are resolved.
- Checks have not run on physical mobile hardware; mobile viewports are emulated in-engine at 390 by 844.

## The support matrix

Status definitions for the table below:

- **Full:** Automated checks run in this engine and must pass before merge.
- **Works, with open findings:** Automated checks run on every change, with known open failures documented under "For maintainers". Core functionality works, and degraded features are listed under "What degrades, and how".
- **Not checked:** No automated check runs on this browser; expected behaviour is stated and labelled as an expectation.

| Browser | Engine we check it with | Version we check | How it is checked | Status |
|---|---|---|---|---|
| Chrome on desktop | Playwright Chromium, which is Chrome for Testing | 153.0.8010.12 | Headless, at 1280 px wide, in CI and on a developer's machine | Full |
| Edge on desktop | Same Chromium engine | Same as Chrome | Not run as Edge. Edge is built on Chromium, so we expect the same result. | Not checked as Edge |
| Safari on desktop | Playwright WebKit | 26.6 | Headless, at 1280 px wide, in CI. This is Playwright's WebKit build, not the Safari app. | Works, with open findings |
| Firefox on desktop | Playwright Firefox | 155.0 | Headless, at 1280 px wide, in CI | Works, with open findings |
| Safari on iPhone | Playwright WebKit | 26.6 | The WebKit engine in a 390 by 844 window with touch and 3x pixel density. Emulated: no real iPhone, no iOS. | Works, with open findings |
| Chrome on Android | Playwright Chromium | 153.0.8010.12 | The same emulated phone window. No real Android phone. | Full for the engine, emulated for the device |
| Samsung Internet | None | None | Not run. It is built on Chromium, so we expect it to follow Chrome. | Not checked |
| A low-end Android phone | None on a real device | None | The rules that lighten the library for these phones are unit tested in Node. They are not run in a browser on a low-end device. | Not checked |

Version numbers come from `playwright-core/browsers.json` inside the pinned Playwright release (`package.json` specifies `^1.63.0`) and update whenever Playwright is upgraded.

"Safari on iPhone" and "Chrome on Android" here mean the underlying engine inside a 390x844 touch viewport. This verifies responsive layout, the touch contract (`docs/contributing/touch-contract.md`, enforced by `tools/touch.check.mjs`), and narrow-screen rules. It does not test mobile-OS specifics: virtual keyboard displacement, dynamic address bars, system haptics, or low-end device memory pressure on heavy scenes.

**Version floor (policy, not exhaustively verified):** Full support covers the current and previous major versions of Chrome, Edge, Firefox, and Safari on desktop and iOS, tracked via the pinned engines above. Older browsers supporting ES modules and custom elements receive core content and controls without the progressive enhancements listed under "What degrades, and how". Those older versions are not tested in CI. The matrix updates whenever pinned engines change.

Browsers without ES module or custom element support are unsupported: scripts are ES modules and every component is a custom element. This is a structural requirement rather than a test result.

### How the checks are run

- `tools/checks.mjs` executes every `*.check.mjs` file under `packages/` and `recipes/`, plus `tools/touch.check.mjs`, sequentially in the engine specified by `--engine=<chromium|firefox|webkit>` or `SG_ENGINE` (default: Chromium via `tools/lib/engine.mjs`).
- Public CI (`.github/workflows/ci.yml`) runs two job types:
  - `test` runs Node 22 unit tests plus registry, manifest, and skill checks as a required gate.
  - `check` runs `tools/checks.mjs` across all three engines in four shards each (`fail-fast: false`), so failures in one engine or shard never mask another (see [CI on Linux](#ci-on-linux)). Chromium is a required gate; WebKit and Firefox run with `continue-on-error: true`.
- CI installs browsers via `npx playwright install --with-deps <engine>` on Ubuntu runners, meaning WebKit and Firefox execute on Linux rather than macOS or iOS.
- Most browser checks use the shared `harness()` helper in `tools/lib/component-check.mjs`. It manages the dev server, machine-wide browser slot locking, engine selection (`--engine` or `SG_ENGINE`), engine-safe context options (`contextOptions`), WCAG 2.2 AA axe-core scans (with JS enabled and disabled via `h.axe()` and `h.axeNoJs()`), counted skips (`h.skip()`, and `h.gpu()` for live-tier clauses), and bounded `done()` teardown so hung closes cannot stall the suite. Checks that skip axe either declare a reason (`harness({ axe: '<reason>' })`) or emit a `note` line. Only two legacy groups sit outside `harness()`: four docs-site checks in `apps/docs/` (`embed`, `header`, `hero`, `site`) still launch Chromium directly, and five checks (`packages/core/orient`, `packages/image/image`, `packages/stage3d/stage3d`, `packages/stage3d/depth-photo/depth-photo`, `tools/strip`) use the older `session()` helper in `tools/lib/browser.mjs` (which respects engine selection and bounds close at 20 s, but lacks `h.skip()`, axe policy, and summary output, tracked as DEBT). Twenty checks moved off direct Chromium launches in rung 2a, forty-four off direct `pickEngine()` calls in rung 2b, and `tools/lib/chromium-only.core.test.mjs` fails any other check that opens a browser without `harness()`.

To run checks locally:

```sh
npm run check                           # Chromium, the default
npx playwright install webkit firefox   # once, before the next two
node tools/checks.mjs --engine=webkit
node tools/checks.mjs --engine=firefox
```

### CI on Linux

Public GitHub Actions run on GPU-less Ubuntu runners. Findings reproduced on WSL Ubuntu 24.04 (12 October 2026, Playwright 1.63):

- **Jobs:** `test` runs unit tests (5-minute timeout per file) followed by registry, manifest, and skill checks, installing Chromium for two unit tests. `check` runs each engine across four shards (`tools/checks.mjs --shard=<i>/4`), each installing Chromium alongside its target engine. Every job sets `timeout-minutes`, and `SG_CHECK_TIMEOUT_S=600` terminates individual checks that stall. A `summary` job prints the tail of every shard, including failed ones, on the workflow summary page.
- **Software WebGL:** Chromium renders WebGL via SwiftShader (`--enable-unsafe-swiftshader`, passed automatically by Playwright), Firefox uses Mesa llvmpipe, and WebKit reports "Apple GPU" regardless of hardware. `depth-photo`, `stage3d`, and `veranda` inspect `isSoftwareRenderer` (`packages/stage3d/stage3d.core.js`) and fall back to 2D rendering just as they would for users without a GPU. Consequently, live 3D clauses skip on Chromium and Firefox runners instead of failing, while WebKit reaches the live tier in `depth-photo`.
- **No-GPU skips:** Clauses asserting live WebGL output (rotating geometry, camera tilt, GPU raster stalls) print `skip  <clause>  (no GPU: <renderer string>)` on software renderers without marking a pass or failure (e.g., `17 of 17 pass, 5 skipped (no GPU)`). `tools/checks.mjs` groups these under "Skipped, no GPU". Because the check uses `isSoftwareRenderer` (reading `WEBGL_debug_renderer_info`), it skips under the exact condition where the component itself drops to 2D; 2D fallback clauses still run, because 2D is what users without a GPU receive. Implemented in `tools/lib/gpu.mjs`; pass `SG_FORCE_SOFTWARE_GL=1` to exercise the skip path on a GPU-equipped machine (affects check branching only, not page rendering).
- **Engine-specific GPU flags:** Passing Chromium flags such as `--use-angle=d3d11` to `session()` previously prevented WebKit from launching ("Unknown option"). `launchArgs` in `tools/lib/engine.mjs` now restricts Chromium flags to Chromium.

#### The first real run on GitHub (12 October 2026, run 38240230506)

The initial CI run failed across 1 unit test, 7 Chromium checks, 34 Firefox checks, and 38 WebKit checks (45 new failures excluding known flakes). Each failure was reproduced on WSL Ubuntu in Chromium, Firefox, and WebKit using only per-shard browsers. Runner-specific causes that were fixed or documented:

- **Twenty checks migrated off forced Chromium launches (rung 2a, 17 October 2026):** Thirteen files previously called `chromium.launch()` directly (plus `veranda/quads` for its second browser), and six used `session()` in `tools/lib/scene-probe.mjs` (since removed). Under `--engine=firefox` or `webkit`, those checks would have run Chromium and falsely reported passes (`link` 21/21, `dar` 7/7), so `tools/checks.mjs` skipped them. All twenty now use `harness()`: `components/button`, `components/link`, `components/scroll-section`, `components/tabs`, `recipes/site-shell`, `scenes/dar`, `scenes/ferry`, `scenes/nod`, `scenes/pahat`, `scenes/vaati`, `scenes/vahi`, `scenes/veranda/arrange`, `scenes/veranda/flow`, `scenes/veranda/notes`, `scenes/veranda/quads`, `scenes/veranda/stage`, `scenes/veranda/veranda`, `scenes/veranda/words`, `transitions/kantar`, and `transitions/page`. Chromium pass counts remain unchanged; live-WebGL veranda clauses emit counted skips in WebKit and Firefox. Initial WebKit runs of those twenty checks yielded 15 passes (`arrange`, `flow`, `notes`, and `quads` with counted skips) and 5 open library/engine findings: `link` (playful resting underline covers 74 of 107 columns vs. 70% threshold), `site-shell` and `kantar` (WebKit page crash moving from Rooms back to Overview with Paus mounted, and mid-song), `scenes/veranda/stage` (3 px blur control reads "off at: none"), and `scenes/veranda/words` (4 lens/release failures plus >10 min runtime). `tools/lib/chromium-only.core.test.mjs` now forbids `chromium.launch()` outside the four docs-site checks.
- **Process locale vs. context locale for date inputs:** `locale: 'en-IN'` on a Playwright context does not change native `<input type="date">` day/month order, which follows the host process locale (`C` on Linux runners), causing `04102026` to parse as 10 April instead of 4 October (`wa-order`, `food-order`). `localeEnv()` in `tools/lib/engine.mjs` sets `LC_ALL=en_IN` for those two checks, which both Chromium and Firefox honour without extra OS locale packages.
- **Platform default textarea font metrics:** Unstyled `<textarea>` defaults to 13.3 px on Windows and 16 px on Linux WebKit, shifting `20em` from 266 px to 326 px (`field/grow-press`). The check now computes the ceiling from actual `em`, padding, and border metrics.
- **Shallow history in public snapshot:** `tinto/glass` previously ran `git show` against commit `654935d`, which is absent in the public snapshot. That baseline file is now stored as a fixture in `tools/fixtures/tinto-glass/`.
- **WebKit unsupported flags:** `export` passed `--use-fake-ui-for-media-stream`, preventing Linux WebKit startup; now routed through `launchArgs`.
- **No-JS harness hang in Firefox:** On JavaScript-disabled pages in Firefox, `document.fonts.ready` never settles and in-page `setTimeout` never fires, causing `waitReady` to hit the 600 s kill timeout (`depth-photo` was previously listed as "runs past 15 minutes"). `waitReady` now enforces a bounded external wait, reducing Firefox `depth-photo` from a 600 s timeout to 45 s (16/16 pass, 6 skipped for no GPU).

Three failures were library issues exposed only on systems without `Segoe Print` and with different default fonts:

- **`document.fonts.load()` rejects early on missing local fallbacks:** Font stacks list metric-matched fallbacks like `local('Segoe Print')` that exist only on Windows. Elsewhere, `load()` rejected in 4 ms while Kannada faces were still downloading, causing `fontReady` to resolve early and `tinto/words` ("a slow face": 69/132 frames across all three engines) and `bubble` to lay out in fallback fonts. Both now await `document.fonts.ready` after rejection. The same `.then(redraw, () => {})` pattern appears in canvas-text scenes (`chai`, `kairi`, `ghat`, `prahar`, `tinto/render`), `date-range`, and `signature`; one-shot labels that never repaint could remain in fallback on macOS/Linux and warrant inspection when next modified.
- **Linux WebKit ignores `ctx.filter = 'blur(2px)'` while reporting the property set:** `depth-photo`'s 2D tier previously trusted property readback, preventing focus blur from applying. It now tests actual pixel blur on a hard edge. Its down-and-up scale fallback only improves sharpness from 588 to 1330 (2.3x vs. the check's 5x target), leaving Linux WebKit `depth-photo` red on "Focus on the plate" (quiet) until a real blur fallback is implemented. Canvas scenes using `ctx.filter` (`dar`, `ferry`, `kantar`, `khazan`, `mosaico`, `nod`, `tollem`, `toran`) also render sharp there, currently unchecked.
- **`action-menu` close-state race:** After Escape, `:popover-open` clears one task before the `toggle` event updates `aria-expanded` and `data-open`. Pressing `ArrowDown` inside that micro-window moved focus inside a closed menu. Since human input cannot trigger within a single task, the check now awaits the component's closed state and the component remains unchanged.

Checks that previously used fixed timers for machine-dependent transitions now await explicit state: `menu` (count settle strip waited 9 timer ticks instead of animation completion), `core/csp` (movable grip after 600 ms), `tabs` (second tablist selection after 60 ms; ignored `--engine`), and `bubble` (arrival after 2.5 s). The unit test `saving-footer/recipe.browser.test.js` ("the live connection is quiet on load and speaks only when it changes (R3)") timed out at 8 s on CI despite passing every local WSL run (standalone, 3x pinned to two cores, and inside the 2,657-test suite in 59 s); its timeout is now 20 s with page-state diagnostics on failure.

**Persistent runner failures (verified failing identically on Windows at the same commit, 12 October 2026):**

- *Firefox (7 of 15 failing checks, down from 12 of 15):* `event-list/arrive` and `overlays` (`:active` does not match during keyboard input), `stepper` (focus lands on `<body>`), `tile-band` and `tinto/glass` (frozen frames not pixel-identical), and `booking` (valid code fails to advance). All are tracked under "Open findings" below.
- *WebKit (11 of 18 failing checks, down from 17 of 18):* `field-note`, `quote`, `tumble`, `wa-order` (Tab walk and typed date), `food-order` and `vel` (timeouts), `proposal` (`blob:null` request), `vad/words` (axe on `#replay`, dark), `tinto/glass`, `image` ("the words are laid while neither picture has arrived"), and `depth-photo` (above).
- *Firefox, Linux only:* `tinto/words` "contrast (playful and warm, light and dark)" intermittently measures 1.7 to 3.4 against a 4.5 target on a label or line (probed at 0, 1.5, and 3 s: worst 12.9, 12.9, then 2.9 on the last row), while Windows Firefox passes. Excluded from the known-flake table because flake rows excuse entire files and `tinto/words`'s other Firefox gates ("a slow face") must remain strict.
- *Chromium, under CPU load only:* `bubble`'s "a layout takes under 250 ms" (76 ms idle vs. 549 and 897 ms under six busy loops) and its arrival-flash probe (flickers `1 -> 0 -> 1` during second layout). Both pass idle and pinned to two cores, so neither is in the known-flake table; re-run Chromium shards if seen under load. Similar contention flakes appeared in Firefox/WebKit (`sound-switch`, `site-shell`, `tabs`, WebKit `booking`).

## What degrades, and how

Each feature entry lists native support behaviour, fallback behaviour, verification source, and whether a browser check actively forces the fallback.

### Overlays: popover, tooltip, action menu, dialog, drawer

- **Anchor positioning (panel placement beside triggers):**
  - Native: CSS positions the panel below its trigger and flips it automatically via implicit anchor (`popover.css`, `tooltip.css`, `action-menu.css` inside `@supports (anchor-name: --a)`), requiring zero JS even before scripts load.
  - Fallback: `#place()` in `popover.js`, `tooltip.js`, and `action-menu.js` measures trigger/viewport bounds, assigns `left` and `top`, and tracks scroll/resize while open.
  - Checked: yes (`packages/components/overlays.check.mjs` stubs `CSS.supports` to report anchor positioning unsupported).

- **Invoker commands (`commandfor` and `command`):**
  - Native: `<button commandfor="id" command="show-modal">` opens dialogs and drawers declaratively while components preserve skinning and `sg-dialog-open`.
  - Fallback: components attach click handlers replicating the command behaviour (needed on iOS prior to 26.2 per `dialog.docs.md`; see `dialog.js` and `drawer.js`). Popovers support `commandfor` (`toggle-popover`), though `popovertarget` offers broader compatibility (`popover.docs.md`).
  - Checked: yes (`overlays.check.mjs` deletes `commandForElement` from `HTMLButtonElement.prototype`).

- **Entry and exit transitions (`@starting-style`, `display`, `overlay`):**
  - Native: overlays fade in and out of the top layer using register timing.
  - Fallback: overlays open and close immediately without fading while retaining native popover/dialog focus management. Firefox and WebKit animate entry but close dialogs/drawers immediately because `overlay` exit animation is unsupported (verified in the 6 October overlay review for `close` event and focus return; immediate exit behaviour inferred from engine `overlay` handling). Reduced motion removes transitions across all engines (`overlays.check.mjs` checks the first frame).

### Lists that arrive one by one

- **`sibling-index()` (staggered item delay):**
  - Native: CSS computes per-item delays (`packages/components/action-menu/action-menu.css`, `@supports (animation-delay: calc(1s * sibling-index()))`).
  - Fallback: `arrivalDelay()` in `packages/core/arrive.js` applies equivalent delays via `talaDelay()` (`packages/tokens/tokens.js`).
  - Checked: `packages/components/event-list/arrive.test.js` verifies formula parity between CSS and JS; browser fallback is not forced.

### Forms

- **`field-sizing` (auto-growing textareas):**
  - Native: textareas expand with content up to a max height before scrolling (`field.css`, `form.css`, `@supports (field-sizing: content)`).
  - Fallback: fixed `rows` height with internal scrolling.
  - Checked: verified by inspection of `@supports`; not forced.

- **Customizable select (`appearance: base-select`):**
  - Native: picker dropdown renders in the active register style.
  - Fallback: browser-native `<select>` popup renders with the closed hairline border preserved across registers (`select.docs.md`). All functionality remains intact. Firefox exhibits a keyboard-routing issue documented under "For maintainers".

- **`:has()`:**
  - Used for field error tinting, file-drop layout, and combobox invalid states (`field.css`, `file-drop.css`, `combobox.css`). Browsers lacking `:has()` omit those style enhancements while labels, inputs, and native validation remain functional. Verified by stylesheet inspection.

### Colour, type and tokens

- **`light-dark()`:** Tokens switch light/dark themes via `light-dark()`. Fallback `@supports not (color: light-dark(#000, #fff))` in `tokens.css` defines explicit hex palettes and `prefers-color-scheme: dark` overrides; `data-theme` on `:root` still overrides both. Not tested in a browser lacking `light-dark()`.
- **`linear()` easing:** Spring curves fall back to an overshooting `cubic-bezier()` inside `@supports not (animation-timing-function: linear(0, 1))` in `tokens.css`.
- **OKLCH colours and `color-mix()`:** Palettes use `oklch()` (`packages/tokens/palettes/`) and interactive states use `color-mix()`. Every browser inside the version floor supports both; older browsers drop those rules and inherit text colour without losing legibility.

### Page transitions

- **View Transitions (`packages/transitions`):**
  - Cross-document: `@view-transition { navigation: auto; }` cross-fades same-origin navigations where supported, falling back to standard navigation (`page.docs.md`).
  - Same-document: `sameDocumentTransition(update)` calls `document.startViewTransition` when available and reduced motion is off; otherwise it invokes `update()` directly (`page.js`, `page.core.js`).
  - Checked: `packages/transitions/page.check.mjs` and `page.test.js`.

### Scenes: WebGL, the governor and the still picture

- **WebGL unavailable or context lost:** `createGL()` (`packages/engine/src/gl.js`) returns `null` when WebGL or shader compilation fails, triggering 2D fallback rendering. Context loss falls back to 2D and recovers on restoration.
- **Quality governor:** `packages/engine/src/governor.js` monitors rolling frame times, stepping render detail down by 25% increments (to a 25% floor) under sustained load and stepping back up when frame budgets recover. `glSurface()` scales the canvas accordingly across all browsers.
- **Off-screen and hidden tabs:** `<sg-scene>` pauses when scrolled off-screen or when the tab is hidden (`packages/core/scene-element.js`).
- **three.js scenes:** The 3D tier lazy-loads three.js only when visible and active. Still registers, `prefers-reduced-motion`, Save-Data, missing WebGL2, or low-memory devices skip the download and show the 2D still (`packages/stage3d/stage3d.js`).
- **Poster-first scenes:** `<sg-lazy>` wraps a `<picture>` poster (AVIF, WebP, JPG) and a hidden `<sg-scene>`. The poster paints first; scene scripts load within 200 px of the viewport after load, except under `prefers-reduced-motion`, Save-Data, `quiet` register, or `<= 2 GB` device memory (`lazy.core.js` `holdReason()`, `LOW_MEMORY_GB`, decision `0024-poster-first-scenes.md`). An explicit Play button can still call `start()`. With scripts disabled, the poster remains visible (`lazy.check.mjs`).

### With JavaScript off, or not yet loaded

- Native wrapped elements retain core behaviour: buttons submit, links navigate, `<details>` toggles, forms post, date inputs accept dates, and tables read in DOM order (documented per component, e.g., `accordion.docs.md`, `data-table.docs.md`, `date-range.docs.md`, `chat-thread.docs.md`).
- Surfaces render in `quiet` styling because register skins load via JS.
- `<sg-scene>` renders its fallback slotted markup (`<h2>`, `<p>` per `packages/core/README.md`) without the canvas illustration.
- Checked: 49 check files run with JS disabled (`js: false` or `javaScriptEnabled: false` in `tools/lib/component-check.mjs`), including axe scans.

### Strict content security policy

Styles compile into shared constructable stylesheets adopted by the document or shadow root (`packages/core/sheet.js`), avoiding inline `<style>` tags so strict CSP policies block nothing. Falls back to `<style>` only where `adoptedStyleSheets` is unsupported (`packages/core/csp.check.mjs`).

### Sound and haptics

- Audio is muted until explicitly enabled via the sound switch, persisted in `localStorage` (`packages/sound/switch.js`; works unpersisted if storage is blocked). Audio triggers only after a user gesture.
- `<sg-sound-switch>` sets the native `switch` attribute (`sound-switch.js`), triggering Safari's system haptic on iOS when tapped (untested on physical iOS hardware; ignored elsewhere).
- Vibration uses `navigator.vibrate` only when sound is enabled and after a user gesture (`haptic()` no-ops cleanly where unsupported, such as iOS Safari).

### Announcements to screen readers

`announce(text, { priority, from })` (`packages/core/announce.js`) sends single-sentence announcements using `ariaNotify` where supported, falling back to a shared visually hidden `role="status"` region (creating `role="alert"` only when assertive priority is requested). Rapid bursts debounce to a single spoken update. Components with visible live regions (menu totals, toasts, form status) manage their own announcements to avoid duplication (`packages/core/announce.check.mjs`, tested with `ariaNotify` present and stubbed out; `announce.docs.md`).

## How the library answers your settings

| Setting | What happens | Where | Checked |
|---|---|---|---|
| Reduced motion (`prefers-reduced-motion: reduce`) | Movement is instant. Opacity may still fade. Scenes show their still picture and do not loop. Presses keep their colour change and drop the movement. | `packages/tokens/tokens.css` (the media query), `packages/core/register.js` (`resolveMotion` returns `still`), 46 stylesheets with their own rule | Yes. 62 check files open pages with reduced motion on. |
| Save-Data, or a device with 1 GB of memory or less | The register steps down one (playful to warm, warm to quiet). Three.js scenes show their 2D still and skip the download. | `packages/core/register.js`, `packages/stage3d/stage3d.js` | The rule is unit tested in Node (`packages/core/core.test.js`). No browser check sets Save-Data. |
| Forced colours (Windows high contrast) | The drawn art is hidden or replaced with system colours, and the native control shows. | 35 stylesheets have a `forced-colors: active` block, for example `packages/components/button/button.css` | Yes, in 10 check files (`forcedColors: 'active'`). |
| Browser zoom to 200% or 400%, and large text | The layout reflows. | | One check measures 200% zoom and 200% text (`packages/scenes/tinto/glass.check.mjs`). No library-wide zoom check. |
| 320 px wide | Not measured. | | The narrowest width any check uses is 390 px. At that width the register matrix looks for sideways scroll (`tools/matrix.mjs`) and 28 check files measure `scrollWidth`. There is no 320 px check. |

Notes on the table:

- `Save-Data` and `deviceMemory` rely on `navigator.connection` and `navigator.deviceMemory`. Only Chromium-based browsers (Chrome, Edge, Samsung Internet) expose these APIs, so automatic step-down applies to Chromium on Android and not Safari or Firefox (untested in CI; missing properties default to Save-Data off and 8 GB memory).
- "Register" is Susegad UI's term for motion and ornament density (`quiet`, `warm`, `playful`; see `docs/CHARTER.md`).

## Reporting a browser bug

Open an issue at https://github.com/sarat-asymmetrica/susegad-ui. <!-- owner: confirm the issue tracker is open on the public repo -->

Include:

- browser name, exact version, and OS (from the browser's About page);
- whether reproduced on a physical device or an emulator;
- the page or component and its active register (`quiet`, `warm`, or `playful`);
- expected vs. actual behaviour, plus a screenshot;
- whether the issue reproduces with JavaScript disabled and with `prefers-reduced-motion` enabled.

---

# For maintainers

## Status (28 September 2026, WebKit 26.6 and Firefox 155)

Pinned versions remain Firefox 155.0 and WebKit 26.6 (`browsers.json`). The findings below were first reproduced on 28 September and re-verified on 7 October (player, stepper, enquiry, field, and field-note failed identically). The latest full-suite counts on 7 October 2026 (114 checks) were Chromium 112, WebKit 83, and Firefox 101 (WebKit was re-measured on 8 October: 88 of 115, then 101 of 115 after fixes; see [the browser floor](#the-browser-floor-8-october-2026)). See [the whole suite in every engine](#the-whole-suite-in-every-engine-7-october-2026) for failure breakdowns, and read current numbers from CI runs rather than this document. The latest per-engine count for a single component is the overlays check: 105 in Chromium, 103 in Firefox, and 103 in WebKit.

| Engine | CI gate |
|---|---|
| Chromium | Required |
| WebKit | Informational (`continue-on-error`) |
| Firefox | Informational (`continue-on-error`) |

Chromium is the only hard gate, because WebKit and Firefox both still have open findings below. The `check` job in the public CI runs all three as a matrix with `fail-fast: false`. Move an engine off `continue-on-error` once its own section below has no open findings left.

## How a check tells the difference

- `tools/lib/engine.mjs`'s `contextOptions(engine, opts)` strips `browserContext.newContext()` options an engine is known to reject (Chromium-only permission grants like `clipboard-read` and `clipboard-write`, and `isMobile`, which Firefox does not support) before they reach Playwright, so a check runs instead of crashing on `newContext()`.
- `grantsPermission(engine, name)` lets a check ask first. `unsupportedIn(engine, thing, reason)` prints one recorded "skip" line, never a silent pass, when a check has to leave an assertion out because the engine cannot support it (no CDP session, no clipboard grant, no MediaRecorder).
- `dropBenignErrors(errors)` removes exactly one known-benign browser notice ("ResizeObserver loop completed with undelivered notifications.", WebKit only) from a collected error list before a check asserts on it, and nothing else. Read the comment on `BENIGN_PAGE_ERRORS` in `engine.mjs` before adding to that list. An entry must be a notice the browser itself produces, confirmed to appear in one engine and not another for the identical page, never a catch-all.
- `tools/harness/scene.html`'s `sg-ready` wait takes `?readyTimeout=<ms>` (default 30000). Raise it for a specific slow check rather than lowering a check's patience elsewhere.

## Real differences found and fixed

Each was reproduced directly against real WebKit 26.6 or Firefox 155, isolated from the library's own code where possible, and is now either worked around with a real (if different) interaction, or recorded with `unsupportedIn`. See each commit on `batch/cross-browser` for the evidence.

- **WebKit: no clipboard permission grant, and no CDP session.** Fixed at the harness level (`tools/lib/engine.mjs`, `tools/lib/component-check.mjs`, `tools/lib/browser.mjs`). Every check that was crashing on `newContext()` now runs. Firefox has the same clipboard gap and the same fix (`grantsPermission()` and `unsupportedIn()` in `reach.check.mjs` and `otp.check.mjs`), and Firefox rejects `isMobile`.
- **WebKit: `window.AudioContext` is not always present at `addInitScript()` time** in the sound-scape checks' own instrumentation (no real audio device in this automated context), so `new Proxy(undefined, …)` threw. Guarded in `packages/sound/scapes/*.check.mjs`.
- **WebKit: no `MediaRecorder`**, so WebM export throws. The library throws a clear, named error (`packages/export/webm.js`: `recordCanvasToWebm: this browser has no MediaRecorder`). `packages/export/demo.html` catches it on its own (PNG and GIF do not depend on it), and `export.check.mjs` skips only the WebM-specific assertions.
- **WebKit: native `<input type="radio">` arrow-key navigation does not wrap past either end of a group.** Chromium and Firefox both wrap. This is platform behaviour with no library JavaScript involved. `radio.check.mjs` asks the same question (is the disabled radio skipped? does the last option end up chosen?) with a forward-only key sequence in WebKit.
- **WebKit: chat-thread's accessibility probe needs a CDP session** (`newCDPSession`, Chromium only) to read the real accessibility tree, because Playwright's own aria snapshot over-reports image children (see the comment above `heard()` in `chat-thread.check.mjs`). It is skipped on WebKit and Firefox with `unsupportedIn()`. Everything else in that check (axe, redaction, the reduced-motion bounce) still runs.
- **WebKit and Firefox: "ResizeObserver loop completed with undelivered notifications."** is the spec's own safety-valve notice (ResizeObserver §13.4). Verified directly: the identical `toast` and `sg-diagram` demo pages, at the identical 390 px viewport, produce no console message in Chromium and a real `pageerror` in WebKit. `dropBenignErrors()` removes only this exact message before `toast.check.mjs` and `diagram.check.mjs` assert on their collected errors.
- **Firefox: Customizable Select's keyboard navigation is incomplete.** Firefox opens a CSS-customised native `<select>`'s popover on Space, but does not route `ArrowDown` or `Enter` into it: focus stays on the `<select>`, the value never changes, and the popover does not close on `Escape`. Confirmed directly, isolated from the component (the element is entirely native). `select.check.mjs` records this with `unsupportedIn()` and sets the value with `selectOption()` so the drawing and form checks that follow still run.
- **Firefox: the `.autocomplete` IDL property does not recognise `"one-time-code"`.** `otp.check.mjs` read `input.autocomplete`, which Firefox returns `''` for even though the HTML attribute is present and Firefox's own SMS autofill honours it. It now reads `getAttribute('autocomplete')`, which is what autofill keys off.

## The browser floor (8 October 2026)

Playwright 1.63.0 with WebKit 26.6, Firefox 155 and Chromium, on Windows, on a machine that was busy with other work and allowed two browsers at a time (the whole WebKit suite took about 2.5 hours, against 72 minutes on a quiet machine). `node tools/checks.mjs --engine=webkit` ran 115 checks (the 114 of 7 October, plus the new `tools/lib/tab.check.mjs`) and **88 passed**, against 83 of 114 on 7 October. That run was taken part-way through the fixes below; the files that were red in it were then run again one by one, after the fixes: **101 of 115 pass**. That second number is a re-run of the red files, not a second whole-suite run. The runner now marks a file that passed but skipped part of itself `pass*` and ends with "N of M checks pass; K of those passed with skips", so these totals do not read as cleaner than they are; the 88 and 101 above were counted before that, and several of the passes include skips. The CI that matters runs on Linux, where we have not run WebKit; see decision 0027.

**Fixed, with the cause**

- **WebKit leaves links out of Tab (Safari reaches them with Option+Tab).** Seven component checks (event-card, person-card, site-footer, event-list, postcard, site-nav, wa-order) and the food-order recipe pressed Tab to a link and found nothing. `tools/lib/tab.mjs` (also exported from `tools/lib/component-check.mjs`) gives them `tab()`, `tabTo()` and `tabWalk()`. Where the engine tabs to links these are plain Tab presses. Where it does not, and the next stop by the HTML focus order is a link, they focus that link; every other stop is still a real Tab, and the helper throws if the real Tab lands anywhere other than where the DOM order promised. Each check has a control (the same probe with the target out of the tab order, or with one field out of the walk) that reads red in all three engines. `tools/lib/tab.check.mjs` holds the helper to account with controls of its own: a link with `tabindex=-1`, no `href`, `display:none`, `visibility:hidden`, inside `inert`, a disabled button, a radio group, a positive tabindex, and a stop the DOM walk cannot see. The helper prints one `skip` line saying it substituted.
- **wa-order: WebKit dropped the first click on Send after typing in a field (a library bug).** The stamp check, "the written line stamps in once", read red in WebKit. Cause, bisected: `wa-order.js` rewrote the Send link's `textContent` on every update, so on the field's `change` (which fires on mouse-down) the text node under the pointer was replaced before the mouse-up, and WebKit then makes no click. A bare page shows the same loss when a link's text is replaced between mouse-down and mouse-up, and none when only its `href` or position changes. The fix writes the text only when it differs (two lines in `wa-order.js`). Red before (no animation seen), green after, in WebKit and Chromium. Safari may have shown the same loss; we have not run Safari itself.
- **voice-note: a run of arrow presses on the waveform slid back in WebKit (a library bug).** Twenty ArrowRight presses moved the range by 5 and left the audio at 0.19 s; a bare `<input type="range">` moves 20 of 20 in the same engine. Cause: WebKit finishes an older seek late and reports its time, and the component wrote that time back to the range. The fix holds the range at the user's position for 600 ms after each adjustment and re-applies the target once input stops. After: range 20, audio settles. Chromium unchanged.
- **Chromium: the cross-document view-transition flake (about 1 run in 10, more under load).** Caught with `until-fail` on `transitions/page.check` (failed on run 12): `InvalidStateError: Transition was aborted because of invalid state. ViewTransition opt-in disabled`, raised as an uncaught rejection in the incoming page. Logging `pageswap` and `pagereveal` showed the outgoing page opted in, and in the failing runs the incoming page was revealed at `readyState` "interactive" with no transition; in passing runs it was revealed at "complete". Making the page ready sooner made it worse (no `demo.js`: 28% of runs), making it later made it better. Cause (we think, from the pattern, not from Chromium's source): Chromium reads the `@view-transition` opt-in from resolved styles, and a page that is ready to show before its styles have been resolved once is revealed without it. A one-line classic script after `page.css`, `getComputedStyle(document.documentElement).color`, resolves them first. Without it, 11 of 150 navigations failed (23 and 27 of 150 under heavier load); with it, 0 of 150, then 0 of 450 with three runs in parallel, then 30 clean `page.check` runs. The line is in the demo pages, the site-shell recipe, `page.docs.md` and `page.prompt.md`. A site that links `page.css` should add it too.
- **touch.check's good fixture read red in WebKit.** Bisected: only the last cell (playful, reduced motion, the radio) failed, only in a second browser context, and only when it ran after another register. In that cell the "before" snapshot was taken with the label and its whole chain up to `<html>` already matching `:active`: after an earlier press released away from the control, moving the mouse back over it finds it still pressed, so the press seems to change nothing. The probe now releases the mouse where nothing is, once, if anything matches `:active` before the press (it did so nine times in one fixture run). Every fixture goes red for its own reason and the good one stays green, in WebKit and Chromium. The library's WebKit count went from 9 of 41 components missing the contract to 2 (the player and veranda probes cannot load their demos in time; see below).
- **The touch check in WebKit, 11 November 2026 (GOAL-WRIGHT-PIECES, slice F1).** The whole check ran in WebKit again. All 11 fixtures behaved and the good one was green. Three library components read red, and none of them was a tab walk: the player's `page.goto` timed out at 30 s in all three registers and veranda's `waitForFunction` timed out, both as on 8 October. Banner read red once, on the press-in transition of its dismiss button, in that full run. Run alone at 473ad21 (`SG_ENGINE=webkit node tools/touch.check.mjs --only banner`) it is green, so whether load or the library caused the red is unknown. It needs catching with `until-fail` before it earns a Known flakes row.
- **OffscreenCanvas (five scene checks) and AudioContext (three).** Playwright 1.64.0 is the current stable and ships WebKit 27.2; installed in a scratch folder, it has neither (`typeof OffscreenCanvas` and `typeof AudioContext` are `undefined` on a blank page), so the repo stays on 1.63. The five scene checks (`tinto/glass`, `tinto/words`, `vad/words`, `veranda/words`, `depth-photo`) used `OffscreenCanvas` only as a scratch surface in their own page code; they now use it where it exists and a DOM canvas where it does not, so they run in WebKit instead of being skipped (`glass` 49 of 49). `vel` was never an `OffscreenCanvas` case: see the slow-frame family below. The three audio checks (`sound-switch`, `paus-rain`, `rampon-koel`) ask `pageHas(browser, "typeof AudioContext === 'function'")` first and, where there is none, print a `skip` with the reason for every check that would pass at a count of zero, and run what can still be asked. `finish()` now says "no check ran" rather than "all 0 checks pass".
- **A mouse click gives a button no focus in WebKit (Safari's behaviour).** `menu` (Start again) and `popover` (no JavaScript) asked where focus goes after a click. `clickFocusesButtons(browser)` asks the engine on a bare page; where it says no, the check presses the same button from the keyboard, as the action-menu check already did, and the click form prints a `skip`.
- **No `<input type="date">` in this WebKit build.** The element's `type` reads back `text`, and typed digits stay as typed. `wa-order` and `food-order` (a date typed by hand), `date-range` (the minimum) and `field-note` ("Choose 16 October 2026 or later") skip those assertions with the reason.
- **WebKit-only faults in the checks, fixed:** `quote` (the broken-on-purpose page had no `<meta charset>`, and WebKit ignores the charset header of a fulfilled response: mojibake); `toast` (two error checks did not use `dropBenignErrors`); `tumble` (the bounce was sampled from the frames the engine drew, four across the fall; it is now stepped by hand at 60 Hz, and the late-font probe reads `document.fonts.status`, because in WebKit `fonts.check()` says true and the face reads "error" while the file is still coming); `data-table` (read the skin before its dynamic import finished); `proposal` (the check's route saw the page's own `blob:` URLs, which never leave the machine); `tinto/glass` (clipboard read-back skipped where there is no `clipboard-read` grant).
- **Firefox: `:active` while a key is held.** On a bare page with one button and one `:active` rule, holding Space puts the button at `outline-width: 7px` in Chromium and WebKit and leaves it at 1px in Firefox as Playwright drives it; a mouse press styles it in all three. So the "press with an arrow held" probes in `overlays` and `arrive` could never read `:active` there. `keyHeldActivates(browser)` asks the engine; where it says no, the check prints a `skip` and still asks that nothing moves. Red before (`arrive`, run on the commit before: "data-table playful: with an arrow held ... a press does not move", active false), green after (`arrive` 81 of 81, `overlays` 103 of 103). Whether a real keyboard in a real Firefox does the same we have not checked. (`Element.matches(':active')` reads false in every engine here, even while the style is applied, so the probe reads the style.)
- **Firefox: frames that do not repeat pixel for pixel.** Cause narrowed, not removed. A bare canvas draws the same bytes every time in Firefox (six kinds of drawing, five repeats each, and across two documents), so it is not the canvas. For `tinto/glass`, two page loads frozen at the same virtual second differ in 198 of 807,000 pixels, by at most 27 of 255 on a channel, all inside one 150 by 44 pixel patch at the end of the heading drawn over the picture. That is text rasterisation (glyph placement or anti-aliasing over a canvas), not the scene. `tile-band`'s "same seed, same bytes" compares `toDataURL()` across two page loads; its demo page repeated exactly in Firefox in our probe (0 of 54,000 pixels differ), so we could not reproduce that failure outside the check and leave it open.

**Reported as skipped, not run (with the cause)**

- `vel`, `chiro` and `mankurad` freeze their virtual clock at 20 to 25 seconds and look at the picture. Headless WebKit draws these scenes at a few frames a second (vel: 25 s of real time to reach 2 s of virtual time, and over 240 s without reaching 17 s), so a frozen frame cannot be waited for. Those sections printed a `skip`, and the rest of each check ran. **Since 12 October the skips are gone:** the three checks step scene time by hand (`tools/lib/virtual-time.mjs`), so a frozen frame is reached by stepping, not waited for. In WebKit on 12 October: `vel` 24 of 24 (a 5 m 50 s run, in the review of the change), `chiro` 14 of 14. `mankurad` now reaches the 25 s rain section and stops there: `page.evaluate: InvalidStateError: The object is in an invalid state` from `grabPixels` (`tools/lib/virtual-time.mjs`) on the first frozen grab, after 5 passes. One run, under load, not isolated; it is open, not skipped. Before 12 October, `maun`, `shet`, `vaati`, `veranda/arrange` and the touch probe for veranda failed for the same slow-frame reason (30 to 120 s waits, a 1,150 ms frame stall); `maun` and `shet` are stepped now too and have not been run in WebKit since.

**Still open in WebKit, with the cause as far as we know it**

- `player`: `page.goto` times out waiting for `load` on the demo, and the touch probe's player demo does not load in 8 s. Not root-caused; unchanged from 7 October.
- `chiro` (playful, "Enter leaves a damp print where the keyboard hand is, and nowhere else"): the region far from the hand changes in 99.9% of its pixels between the two frames, so the rain is falling in the second frame; we think it is the timing under slow frames (the wait is in real seconds, the rain's clock is the scene's), not isolated.
- `vaati`: `page.goto` times out at 30 s on a loaded machine; the same slow-frame family.
- `orient` (text integrity): after the turn, `unproject()` hands back rects 18.96 px from the flat ones where Chromium is within 1 px. A perspective-maths difference between engines, or in how `getBoundingClientRect` reports a 3D-turned box; not isolated.
- `field`: at 1280 px in warm and playful one `sg-field` has `scrollWidth` 736 against `clientWidth` 356: the SVG grain inside it is laid out 380 px to the right of the field in WebKit (not in Chromium). The page does not scroll sideways. Not fixed.
- `depth-photo` (quiet, the 2D tier): "Focus on the plate" does not sharpen the plate (sharpness 1339 to 1330). WebKit has no canvas `filter`; `depth-photo.2d.js` detects that and falls back to a down-and-up scale, and the fallback leaves the plate as sharp out of focus as in it. Probably a real gap for Safari's 2D tier.
- `vad/words` (dark, three registers): axe `color-contrast` on `#replay`, an unstyled `<button>`. In dark, this WebKit gives it white text on a light grey face (192) where Chromium's face is 107. The demo page styles nothing for its button. Platform default control colours; the fix, if wanted, is to style the demo's button.
- `toran`: "a hard brush swings the left strand much further than the breeze alone" (18.4 units brushed, 16.5 breeze only). We think it depends on the frame rate; not isolated.
- `enquiry`: "recipe.js alone: no page errors": the lazy import of `loader.js` is aborted by the form's navigation (as in Firefox); unproven.
- `abri` calm check: the known load-sensitive flake, in every engine.
- `tinto/words` contrast (playful) is red in **Chromium** too, on the commit before the browser floor work (light, 1 of 38; light and dark in another run). It is not an engine difference and not new.

## Open findings (as of 7 October; the floor section above supersedes the WebKit entries where it says so)

Each was looked at directly and not swept under a blanket filter, but was not fixed in that pass: either the fix needs more investigation, or it is undecided whether the answer is a library fix, a per-engine assertion, or accepting a real capability gap.

- **WebKit: `player.check.mjs` times out on `page.goto` (30 s, waiting for `load`)** with the player demo page, which embeds a WebM sample clip. Not root-caused. A `<video>` with an unsupported codec should not normally block `load`, so it is not yet fair to call it "WebKit has no WebM" the way the MediaRecorder gap is. It may be an adjacent issue in the demo page or the check.
- **Firefox: `stepper.check.mjs`, "Enter in a field moves to the next step, focus on its legend" (playful).** The step advances (the right fieldset becomes visible), but focus lands on `<body>` instead of the new step's `<legend>`. Not yet understood whether this is a timing issue in `packages/components/stepper/stepper.js`'s `legend.focus()` call (it runs right after the fieldset's `hidden` attribute changes, which Firefox may not have finished reflowing) or a Firefox `<input type="date">` Enter-key quirk. Left failing, because a real focus-management regression for keyboard and screen-reader users would be worse to hide than to leave visibly red.
- **Firefox: `enquiry.check.mjs`, "recipe.js alone: no page errors" is flaky.** It failed and passed across three consecutive runs, always with the same message (`TypeError: error loading dynamically imported module: .../components/loader/loader.js`). Working theory: the check's form submission navigates to `sent.html` while `sg-form`'s lazy `import('./loader.js')` is still in flight, and Firefox reports the aborted import as an unhandled page error that Chromium and WebKit do not. Not filtered, because the theory is not proven and a wrong filter could hide a real regression in this recipe's module graph.
- **WebKit: several components show small register- or viewport-specific differences** (`field.check.mjs` and `field-note.check.mjs` field-note wrap counts at 1280 px; one failing assertion each in `postcard.check.mjs` and `quote.check.mjs`) that were not individually triaged. Likely text-metrics or box-model rounding between engines rather than functional bugs, but that is an inference. Run `node tools/checks.mjs --engine=webkit` (or the individual `*.check.mjs` files) and read each failure's detail line before assuming any two share a cause.
- **`abri.check.mjs`'s calm-check pixel-drift assertion** was a known flake under load in every engine (first found under Chromium on 28 September 2026; it reappeared once in WebKit). **Fixed 12 October 2026 (`batch/vtime`):** the check now steps the scene's time on virtual frames, so two grabs half a second apart are always half a second of scene time apart and cannot straddle a stage change. Before: red 5 of 5 runs in Chromium under load (23% to 39% under the words); after: green 5 of 5, and its row is gone from the table below. It was never an engine difference. What stepped frames do not exercise is the quality governor (every step is 16.7 ms, so it stays at 1); the check forces a low level itself (`forceQuality` in `tools/lib/virtual-time.mjs`) for the veins-under-the-words clause.
- **WebKit: `action-menu.check.mjs`, two differences, both now asked in a way WebKit can answer (7 October 2026).**
  - *Escape after a mouse open*: WebKit does not give a button focus when the mouse clicks it (Safari's long-standing behaviour), so after a click the active element is `BODY` and the native popover has no focus to return. The mouse variant prints `skip` in WebKit (`unsupportedIn`); "opened from the keyboard: Escape closes the menu and returns focus to the trigger" asks the same question by focusing the trigger and pressing Enter, and passes in all three engines. A gap for pointer users who then reach for the keyboard.
  - *(JavaScript off) Tab to the first item*: WebKit's default leaves links out of the tab order (Safari reaches them with Option+Tab). Playwright's `Alt+Tab` does not do that on this build (it stopped on `mi-signout`, then an unnamed button), so the check probes the engine on a scratch page (a link and a button, one Tab) and asks for the first item the engine tabs to: `mi-profile` where links are tab stops, `mi-signout` in WebKit, with a `skip` line saying so. A control serves a copy of the demo with Sign out moved to the front of the list and requires the walk to land there, so an out-of-order list still reads red. Minimal repro: `a, button, a` then Tab four times is `a1 > b1 > a2` in Firefox and Chromium and `b1` only in WebKit. A Safari user with default settings and scripts off needs Option+Tab to reach the links; with scripts on, ArrowDown moves between items.
  - *Fixed in the same pass, also an engine difference in the check:* `venue/recipe.check.mjs` "the link shows a focus ring" failed in WebKit and Firefox. The link's ring is fine there (2px solid, `:focus-visible` matches, screenshots in `.shots/walk/focus-webkit.png` and `focus-firefox.png`); the check walked away and back with Shift+Tab / Tab, and that walk loses a link in WebKit (not a tab stop) and moved off it in Firefox. It now presses Tab, focuses the link, and reads the ring and `:focus-visible`, with a control that reads red when the outline is removed. `speakers/recipe.check.mjs`'s talk-link check had the same walk and got the same fix.
  Found by a cold walk-through of the handover, which also saw `accordion` fail in WebKit: that one was a race in the check (it read the playful transition before the skin had set `data-motion`) and is fixed.

### The whole suite in every engine (7 October 2026)

The full `npm run check` ran on a quiet machine on the branch of 7 October: **Chromium 112 of 114** in 72 minutes, **WebKit 83 of 114** in 72, **Firefox 101 of 114** in 108. Each failing file was then run alone, once on that branch and once on `main` as it stood before that work. Every failure below fails the same way on `main` (same check, same count), so none is new. The one exception was `speakers/recipe.check.mjs`, which was new in that work and walked Shift+Tab / Tab like venue did; it is fixed (see above). Files that passed when run alone are marked *flaky*. Grouped by what we think the cause is; "we think" means it has not been isolated from the library yet.

**Chromium**
- `transitions/page.check.mjs` was *flaky* (about one run in three, on `main` as well): Chromium aborts the cross-document view transition with `InvalidStateError: Transition was aborted because of invalid state. ViewTransition opt-in disabled`. **Root-caused and fixed on 8 October**; see the browser floor section above.

**WebKit** (the list below is the 7 October state; the browser floor section above says which of these are now fixed, skipped with a reason, or still open)
- *Links are not tab stops by default* (Safari's Option+Tab, see action-menu above). Checks that walk to a link with Tab find nothing: `event-card` (Save my seat, the sold-out alternative, the playful tear on focus), `person-card`, `site-footer`, `event-list` (the empty state's call to action), `postcard` (Tab walks the cards), `site-nav` (narrow: Tab into the open menu), `wa-order` (Tab walk order, three registers). The fix is the one action-menu uses: probe the engine, then ask for the first stop the engine really tabs to. Done on 8 October, each with its own control.
- *No `OffscreenCanvas` in the checks' own page code* on this WebKit build: `tinto/glass`, `tinto/words`, `vad/words` and `stage3d/depth-photo` crash in `page.evaluate` before asserting anything. (`vel` used to time out waiting for `?freeze` here; since 12 October it runs, on stepped frames.) Safari has shipped `OffscreenCanvas` since 16.4, so this is likely the Playwright build, not Safari.
- *No `AudioContext` in the automated context* (no audio device; the same gap as the guard above): `sound-switch` (the click makes no context), `paus-rain` and `rampon-koel` (no context, no voices).
- *Timeouts*: `player` (`page.goto`, see above), `food-order` (`browserContext.waitForEvent('page')` waits 30 s for a new page and none comes).
- *One check each, not triaged*: `data-table` (reduced motion: the playful skin check reads 0 animations), `date-range` (with JavaScript off, a date before the window is not refused by the input itself), `popover` (JavaScript off: focus does not return to the trigger, likely the click-focus gap above), `quote` (the control reads `â€œ`, so the check decodes the page in the wrong character set), `toast` (the ResizeObserver notice still reaches the error list), `tumble` (late web font: the font is already loaded when the check looks), `menu` (Start again: focus is lost, three registers), `wa-order` (a date typed by hand, and the written-line stamp), `core/orient` (the turn moves text rects 16.95 px), `proposal` (a `blob:null` request with every request blocked), `enquiry` (the import flake, as in Firefox above), `field` and `field-note` (above).
- `tools/touch.check.mjs`: 9 of 41 miss (button, empty, event-list, gallery, player, reach, site-nav, tabs, wa-order), and its own "good" fixture reads red in WebKit, so the probe itself does not yet work in this engine. Read it as unproven, not as nine broken components.

**Firefox**
- *`:active` while the keyboard is the input*: the press-with-an-arrow-held probes read `active false` in `overlays` (action-menu item and dialog button, three registers each) and `arrive` (data-table playful).
- *Pixels not repeatable*: `tinto/glass` draws the same frozen frame twice with 64 to 202 pixels different, and `tile-band`'s same seed does not paint the same bytes. The comparisons that rely on it fail.
- `tools/touch.check.mjs` is *flaky* here: 11 to 14 of 40 miss across runs on `main` and on the branch, and the list changes run to run, always "pressing it changes nothing within a frame" with reduced motion.
- `stepper` and `enquiry`: as above. `booking`: the right OTP code does not move on to the hold (timeout). `khazan`: Firefox reports an aborted Kalam font download as a console error. `menu` (playful): the count's settle sampled one frame differently. `depth-photo` runs past 15 minutes and is killed (fixed on 12 October: the harness hung on a page with JavaScript off, see "CI on Linux").
- `sound-switch` and `themb` are *flaky* (both pass alone).

### Chromium, text tier rung 2 (9 October 2026)

The full `npm run check` ran in Chromium on `run/text-tier` (`fd16f23`): **110 of 114**. The four failing files were then run three times each, interleaved, on `main` (`d63e3f9`) and on the branch. The branch passed all twelve runs, so none of the four is new:

- `abri.check.mjs`, the calm-check drift: failed on `main` in 2 of 3 runs (23.39% and 2.64% under the words), the known flake above. (Fixed 12 October 2026: see *Open findings*, the abri entry.)
- `veranda.check.mjs`, "the crowns have no pale dotted rim": failed on `main` in 1 of 3 runs (3 of 22 edge rows, worst 40 against a limit of 28). The threshold sits at the edge of the noise; it passes alone at 33 to 36.
- `studio-home/recipe.check.mjs`, playful dark, one component not skinned: passed alone 3 of 3 on both. Load only.
- `prahar.check.mjs`, `net::ERR_NO_BUFFER_SPACE` in quiet dark: a Windows socket-buffer error under load; passed alone 3 of 3 on both.

Not one of the four, but worth knowing: `tinto/glass.check.mjs` passed in the suite and is *flaky* on `main` too: in interleaved runs `main` failed 1 of 7 and the rung 1 branch 0 of 7, both on the same two warm frozen-frame checks (26 pixels changed in a 1100 by 734 frame that should not change at all).


### WebKit, text tier (9 October 2026)

The full `npm run check` in WebKit on `run/text-tier` (`5ce3732`): **85 of 117** (7 October: 83 of 114). Each of the 32 failing files was then run alone in WebKit on `main` (`d63e3f9`) and on the branch. 30 fail on both, the same way; `field` and `veranda/arrange` passed alone on both (load). `toran.check.mjs` failed on the branch run alone and passed once on `main`, then failed on `main` in 2 of 3 more runs ("a hard brush swings the left strand much further than the breeze alone", 13.6 against 7.8 to 8.9 units): a flake on both, and toran is untouched by the run. None is new.

New this run, and the same on `main`: `tinto/words`, `tinto/glass` and `vad/words` crash in their own check code in Playwright's Windows WebKit, which has no `OffscreenCanvas` (`ReferenceError: Can't find variable: OffscreenCanvas`). So there is no WebKit evidence yet for the live words in those scenes. Being fixed in the text tier: the oracle gets a document-canvas stand-in when `OffscreenCanvas` or its 2D context is missing (Safari before 17), and the checks stop assuming it.

## Known flakes

`node tools/checks.mjs` reads this table. A row excuses one failing line of one check in one engine, for a limited time. When a check listed here goes red in the engine named, and every failing line it printed (each indented problem under a `FAIL`, or the `FAIL` line itself when it has none; and any line outside a `FAIL` block that names a failure, such as a thrown error, a stack frame, "missing" or "timed out"; and a timeout) is named by a live row's clause, the runner prints `FAIL (known: <cause>)`, counts it apart from new reds in its summary, and leaves it out of the exit code: **the exit code counts only new reds.** A listed check that passes prints `pass` as usual. A known red is recorded, not re-run (RUNBOOK §6.2); any red not named by a row is a new red, and is compared with `main` before anyone believes it.

**Row criteria:** Add a row only after reproducing the flake on `main` with `tools/until-fail.mjs`, citing the evidence in the last column. Consistent failures are not flakes (`veranda/words.check.mjs` since the M1 merge, for example) and stay red until fixed. Remove rows once resolved.

- **Clause:** The failing line pattern the row excuses, matched against the `FAIL  <name>  (<detail>)` line and its indented details. Supports `/regex/` (flags after the closing slash), plain case-insensitive substrings, or `*` for the whole file (an expiring escape hatch when no specific line can be matched). Any unmatched failure line or unprinted crash (without `*`) counts as a **new red**.
- **Added and Until:** `Added` uses `YYYY-MM-DD`. Leaving `Until` empty defaults to 14 days after `Added`; otherwise specify an explicit expiry date. Past expiry, the runner prints `expired flake row: <check> (<engine>) "<clause>" (added <date>, expired <date>)` and treats failures as new reds. To renew a row, re-verify the flake on `main`, cite the new run, and update `Added` rather than only shifting `Until`.
- **Engine:** One of `chromium`, `webkit`, `firefox`, or `all`. The parser reads the first six columns, so keep `|` out of cells (use two rows instead of regex alternation).

| Check | Engine | Clause | Cause | Added | Until | Recorded |
|---|---|---|---|---|---|---|
| `packages/scenes/veranda/veranda.check.mjs` | chromium | the crowns have no pale dotted rim | the threshold sits at the edge of the noise (worst 40 against 28) | 2026-10-09 | | above, *Chromium, text tier rung 2* (`main` 1 of 3; alone 33 to 36) |
| `packages/transitions/page.check.mjs` | chromium | InvalidStateError | the cross-document view transition aborts (InvalidStateError: ViewTransition opt-in disabled), about one run in three; not root-caused. The abort surfaces in "no console or page errors across the navigation" | 2026-10-07 | | above, *The whole suite in every engine* (on `main` as well); the exit gate of 7 October |
| `packages/scenes/tinto/glass.check.mjs` | chromium | the frozen warm frame is repeatable | two warm frozen-frame checks see 26 pixels change in a frame that should not change | 2026-10-09 | | above, *Chromium, text tier rung 2* (`main` 1 of 7); the exit gate of 9 October. Clause read from the check file: these are the two warm frozen-frame comparisons; confirm on the next catch |
| `packages/scenes/tinto/glass.check.mjs` | chromium | without movable, Tinto warm is pixel for pixel | two warm frozen-frame checks see 26 pixels change in a frame that should not change | 2026-10-09 | | above, *Chromium, text tier rung 2* (`main` 1 of 7); the exit gate of 9 October. Clause read from the check file: these are the two warm frozen-frame comparisons; confirm on the next catch |
| `packages/scenes/toran/toran.check.mjs` | webkit | a hard brush swings the left strand | the check passes only when brushed > max(12, 2 x breeze) (`toran.check.mjs:91`). Failing readings, brushed against breeze: 12.0 against 11.2 (needs more than 22.4), 0.0 against 0.0 (needs more than 12), 9.7 against 0.0 (misses the floor of 12, not the breeze comparison); the older catch, 13.6 against 7.8 to 8.9, also failed (needs more than 15.6 to 17.8). The earlier text's "passing runs read 14 to 17 against 8 to 11" was recorded unpaired and is withdrawn, since some pairings of those ranges cannot pass; no passing pair is recorded. Near the threshold the clause may be flaky rather than WebKit-broken; cause unproven | 2026-11-06 | | renewed 2026-11-06: 7 of 9 WebKit runs failed it, caught on `run/htmx` at `75529a9` (not yet re-caught on `main`), machine busy (CPU 100%); rate at idle unknown (measured at CPU 100%). DEBT 108; first seen above, *WebKit, text tier* (`main` 2 of 3) |
| `packages/scenes/toran/toran.check.mjs` | webkit | reduced motion: the garland is there | 0.00% marigold in the doorway, the same figure every time it fails; the check reads the frame after a fixed 1500 ms wait (`toran.check.mjs:50-54`), so "not yet painted" is a candidate, not shown; cause unproven | 2026-11-06 | | new 2026-11-06: 4 of 9 WebKit runs, caught on `run/htmx` at `75529a9` (not yet re-caught on `main`), always together with the next row; rate at idle unknown (measured at CPU 100%). DEBT 108 |
| `packages/scenes/toran/toran.check.mjs` | webkit | reduced motion: nothing moves over three seconds | 95.76% changed, the same figure every time it fails and only with the row above (a blank or unloaded frame is a guess, not shown); cause unproven | 2026-11-06 | | new 2026-11-06: 4 of 9 WebKit runs, caught on `run/htmx` at `75529a9` (not yet re-caught on `main`); rate at idle unknown (measured at CPU 100%). DEBT 108 |
| `tools/touch.check.mjs` | firefox | /changes nothing in .* within a frame/ | reduced motion: 11 to 14 of 40 "pressing it changes nothing within a frame", a different list each run | 2026-10-07 | | above, *The whole suite in every engine* (on `main` and the branch) |
| `packages/recipes/enquiry/enquiry.check.mjs` | firefox | recipe.js alone: no page errors | the form navigates while loader.js is still importing, and the aborted import is reported as a page error | 2026-10-07 | | above, *Open findings* (failed and passed in three runs) and *The whole suite in every engine* (the same on `main`) |
| `packages/recipes/enquiry/enquiry.check.mjs` | webkit | recipe.js alone: no page errors | the same error text as Firefox, "Importing a module script failed"; that it is the same aborted loader.js import is carried over from the Firefox row and was not re-proven in WebKit | 2026-11-06 | | renewed 2026-11-06: 8 of 9 WebKit runs failed it, caught on `run/htmx` at `75529a9` (not yet re-caught on `main`), machine busy (CPU 100%); rate at idle unknown (measured at CPU 100%). DEBT 67; first seen above, *The whole suite in every engine*, WebKit (the same on `main`) |

Rows added on 7 October expire on 21 October and rows added on 9 October on 23 October, unless someone has caught the flake again and renewed them. Renewed on 6 November (expire 20 November): the webkit rows of `toran` and `enquiry`. The other October rows have expired and stay expired until someone catches them again.

## Adding a new engine-aware check

1. Reach for `harness()` in `tools/lib/component-check.mjs` if the check can use it. It already routes through `contextOptions()`.
2. If the check builds its own `browser.newContext()` calls, wrap the options in `contextOptions(engine, opts)`. Get `engine` from `engineName()`, called once near the top of the file, the way every check in this repo does.
3. If an assertion needs something only some engines provide, guard it and call `unsupportedIn(engine, thing, reason)` rather than letting it throw or silently pass.
4. Before assuming something is "just how the engine is", reproduce it in isolation (a bare page, not the whole check) and try to understand why before writing the workaround. Every fix in this file exists because that step turned up the real cause.
