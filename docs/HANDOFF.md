# Handoff

A technical guide for front-end engineers and accessibility reviewers adopting Susegad UI. Every section provides copy-pasteable commands and exact file paths. If any command or path is incorrect, file an issue (see "Report an issue").

## What this is

Susegad UI is a front-end library of plain ES modules and custom elements (`<sg-*>`), with zero runtime dependencies and no required build step. Every component supports three registers (`quiet`, `warm`, and `playful`), toggled via a single HTML attribute, letting the same markup serve an enterprise audit report or a festival site. Like shadcn/ui, the CLI copies component source files directly into your project so you own and modify them freely.

Code is MIT-licensed. Documentation, stories, and sample copy are CC BY 4.0. Self-hosted fonts retain their own licences, primarily the SIL Open Font License. See `docs/CHARTER.md` for scope and architectural constraints.

## Start in five minutes

Requirements: Node 22 or later and Git. The only network download is `serve` in the final step (fetched once via `npx`). The generated site itself has zero dependencies.

The `create` command scaffolds a working event site: a header with a language switcher, a hero scene, agenda, speakers, venue details, and a footer. Because `create` is newer than the 0.1.0 release published on npm, run it from a clone of the repository:

```sh
git clone https://github.com/sarat-asymmetrica/susegad-ui
node susegad-ui/packages/cli/bin/susegad.mjs create my-site
```

If `susegad-ui/packages/templates/event/` is missing from your clone, pull the latest commits. Once a newer release is published to npm, the equivalent command is `npx @susegad/cli create my-site` (the package name is `@susegad/cli`, not `susegad`).

When run in an interactive terminal, the CLI prompts for confirmation before writing (pass `--yes` to skip) and aborts if the target directory is non-empty. Abridged output:

```
Starting the event site in my-site (look: quiet; pages: en-IN, gom-Deva, gom-Latn).

Made 14 files of your own, and copied 144 files from 21 library pieces into susegad/:
  gom-deva/index.html, gom-latn/index.html, index.html  (the pages)
  KONKANI-FOR-READER.md, look.js, package.json, page.js, pages.mjs, posters/, README.md, site.css, strings.js
  susegad/  (core-intl, core-strings, tokens, agenda, ... and venue)
I noted what I copied in susegad.json, so next time I can tell your edits from mine.

The Konkani is a first draft by a non-native writer. Ask a Goan reader to check KONKANI-FOR-READER.md before you publish.

What to do next
  1. Open it. ...
  2. Change the words. ...
  3. Read the docs. ...
```

The next steps below cover those three items in detail.

Serve the generated directory and open the printed URL:

```sh
cd my-site
npx serve
```

The output consists of plain static files, but ES modules require HTTP(S) rather than a `file://` URL.

### What you get

| In `my-site/` | Purpose |
|---|---|
| `index.html`, `gom-deva/index.html`, `gom-latn/index.html` | Static HTML pages in English, Konkani (Devanagari), and Konkani (Romi). |
| `strings.js` | All copy by locale, plus shared site data: dates, schedule, speakers, venue coordinates, base URL, and default register. |
| `pages.mjs` | Optional build script that regenerates the three HTML pages from `strings.js`. |
| `KONKANI-FOR-READER.md` | Side-by-side table of English and Konkani strings for native-reader review. |
| `susegad/` and `susegad.json` | Copied library components and the lockfile tracking their hashes. |

The sample event (Mandovi Conclave in Panjim) and speaker entries are placeholder data. Replace all sample copy before publishing. It does not depict any real event or individual, and speakers default to initials rather than photographs: add photographs only with recorded consent from the individual.

### The quiet default

The template defaults to the `quiet` register: minimal state transitions, hairline borders, and a static hero frame. Visitors can still trigger the hero play control to animate the scene. Append `?register=warm` or `?register=playful` to preview the other registers, or update `REGISTER` in `strings.js` to change the default. All three registers pass the same accessibility checks.

The site script `look.js` reads only `?register=` and `?theme=light|dark` from the query string. To test a palette, set `data-palette` on `<html>` (see "Theming with tokens"). The hero illustration depicts a room at dawn and keeps its own tones across themes; `data-theme` updates the surrounding page tokens.

### Editing copy

1. Update `strings.js`. English strings live under `'en-IN'`, and each Konkani locale shares the same keys.
2. Run `node pages.mjs` inside `my-site/`. It outputs `wrote index.html`, `wrote gom-deva/index.html`, and `wrote gom-latn/index.html` (with backslashes on Windows).
3. Run `node pages.mjs --check` to verify the HTML files match `strings.js`. If they are out of sync, it prints `index.html is not what strings.js makes` and exits 1.

If you prefer editing the HTML directly, skip `pages.mjs`; the generated pages do not depend on it.

### The Konkani pages

The bundled Konkani copy is an unverified draft written by a non-native writer. Have a native Goan Konkani reader review it before publishing. `KONKANI-FOR-READER.md` aligns every key beside its English source for single-sitting review. Any untranslated key formatted as `[TODO gom-Deva hero.title]` renders visibly on the page by design so missing translations cannot slip into production unnoticed.

Shared library UI strings (language switcher labels, footer labels, "close", "next") are also in draft review. Run `node tools/strings-review.mjs` in the repository to list every key awaiting native-reader sign-off.

### Configuration options

- **Site URL:** Set `SITE` in `strings.js`, or pass `--site https://your.domain` to `create`. `hreflang` links require absolute URLs before deployment.
- **Venue:** Update `VENUE` (latitude and longitude) and venue copy. Default coordinates point to central Panjim.
- **Schedule:** Update `SCHEDULE` entries with ID, start/end times (IST, 24-hour), room, and track. Keep each session's `speaker` key aligned with `SPEAKERS`.
- **Hero scene:** See `packages/templates/event/README.md` to swap the hero `<sg-scene>` and regenerate its poster images.
- **Initial register and languages:** Pass `--register warm`, `--lang en-IN,gom-Deva` (to omit Romi), or `--template event` to `create`.

## Add a component

The same CLI works for adding individual components to a generated site or an existing codebase. Run it from a clone via `node susegad-ui/packages/cli/bin/susegad.mjs`, or via `npx @susegad/cli` once a release newer than 0.1.0 is published (0.1.0 includes `list`, `info`, `add`, `diff`, `skill`, and `check`, reading from the live registry at susegad.asymmetrica.ai).

Lockfile resolution depends on where you run the CLI:

- **Inside a `create` site:** Run commands from the site root. `susegad.json` lives there, so `add` and `diff` need no `--dir`.
- **In an existing project:** Pass `--dir src/lib` (or any target directory). Components install into `<dir>/susegad/`, and the lockfile is written to `<dir>/susegad.json`.

Inside `my-site/` (assuming `susegad-ui` is cloned alongside it):

```sh
cd my-site
node ../susegad-ui/packages/cli/bin/susegad.mjs list                # all registry items, grouped by type
node ../susegad-ui/packages/cli/bin/susegad.mjs info date-range     # files, dependencies, prompt, and docs
node ../susegad-ui/packages/cli/bin/susegad.mjs add date-range      # copies date-range and its dependency kernels-booking
node ../susegad-ui/packages/cli/bin/susegad.mjs diff                # shows files modified since install
```

The examples below abbreviate the CLI path as `susegad`. In an existing project, pass `--dir` to `add` and `diff`:

```sh
node ../susegad-ui/packages/cli/bin/susegad.mjs add stamp date-range --dir src/lib
node ../susegad-ui/packages/cli/bin/susegad.mjs diff --dir src/lib
```

`add` copies the requested item and all its dependencies, then prints the HTML tags needed on your page. Items already present report "already here": because the event template includes `stamp`, running `add stamp` makes no changes, whereas `add date-range` pulls in `kernels-booking` as well (16 new files). File hashes are recorded in `susegad.json`. Re-running `add` updates unmodified files while leaving locally edited files intact unless you pass `--overwrite`; run `susegad diff <item> --patch` to inspect differences first.

`diff` exits 0 when all files match upstream and 1 when any file differs. In a generated site, editing `strings.js` or HTML pages causes `diff` to flag them as "edited", which is expected. Do not treat `diff` exit code 1 as a CI failure unless you want to enforce zero local edits inside `susegad/`.

See `packages/cli/README.md` for full CLI options, including installing from a specific commit via `--ref`.

### If the project already uses shadcn

`npx shadcn@latest add https://susegad.asymmetrica.ai/r/button.json` works once `/r/` is live with the current release (until then, `references/install-shadcn.md` documents serving the shadcn registry view locally). It requires three standard files in the target project (`package.json`, `components.json`, and `jsconfig.json`), shown in `references/install-shadcn.md`.

Font caveat: the shadcn registry view excludes font files and audio assets. Do not link `susegad/tokens/fonts.css` after a shadcn install, or the browser will log 404 errors and fall back to system fonts. Run `susegad add tokens` to copy the `.woff2` files before linking `fonts.css`. Note also that shadcn does not write `susegad.json`, so `susegad diff` cannot track upstream changes.

## Theming with tokens

Colour, type, space, and motion are defined as CSS custom properties in `tokens/tokens.css`. Load fonts before tokens in `<head>`:

```html
<link rel="stylesheet" href="susegad/tokens/fonts.css">
<link rel="stylesheet" href="susegad/tokens/tokens.css">
```

Set the register, palette, and theme attributes on `<html>`:

```html
<html lang="en-IN" data-register="quiet" data-palette="casa" data-theme="dark">
```

| Attribute | Values | Notes |
|---|---|---|
| `data-register` | `quiet`, `warm`, `playful` | Default is `warm`. `prefers-reduced-motion` always overrides the register. |
| `data-palette` | `susegad`, `casa`, `azulejo`, `haldi` | Default is `susegad`. |
| `data-theme` | `light`, `dark` | Omit to follow the user's system colour scheme. |

All three attributes work on `<html>` or any descendant element, so you can scope a `warm` section inside a `quiet` page.

Reference semantic roles rather than raw colour values. Core tokens:

| Role | Purpose |
|---|---|
| `--sg-surface`, `--sg-surface-raised`, `--sg-surface-sunk` | Page background, cards, wells, and inputs. |
| `--sg-text`, `--sg-text-soft`, `--sg-text-faint` | Text hierarchy; all three meet 4.5:1 contrast on every surface. |
| `--sg-accent`, `--sg-on-accent`, `--sg-accent-text` | Primary action fill, foreground on accent, and accent-coloured text. |
| `--sg-success`, `--sg-warning`, `--sg-danger`, `--sg-info` | Status text and icons. |
| `--sg-focus` | Focus ring colour. |
| `--sg-rule`, `--sg-rule-strong` | Hairlines and control borders required for interactive visibility. |

Spacing uses `--sg-space-1` through `--sg-space-8`, fluid typography uses `--sg-step--1` through `--sg-step-5`, and motion durations use `--sg-dur-quick`, `--sg-dur-calm`, and related tokens. Register changes adjust these durations and `prefers-reduced-motion` collapses them automatically.

To override a colour role, redefine it in your CSS after `tokens.css` using `light-dark()`:

```css
:root {
  --sg-accent: light-dark(oklch(50% 0.13 250), oklch(72% 0.12 250));
  --sg-accent-text: light-dark(oklch(46% 0.13 250), oklch(72% 0.12 250));
}
```

Built-in palettes pass 4.5:1 for text and 3:1 for focus rings and control borders across all surfaces and themes. Custom overrides are unverified until you run `node tools/axe.mjs` against the page (see "Checks you can run"). To derive a palette from client photographs, run `node packages/tokens/tools/palette-from-photo.mjs a.jpg b.jpg --name client --out client.css`, which emits a `[data-palette="client"]` block alongside a contrast report.

See `packages/tokens/README.md` and `references/tokens.md` for the sixteen-beat stagger and the `.sg-vh` screen-reader-only utility class.

### Fonts by script

`tokens/fonts.css` declares self-hosted `@font-face` rules partitioned by `unicode-range`, so each page downloads only the scripts it renders with zero third-party network calls. Display faces are Castoro with Tiro Devanagari Marathi and Tiro Kannada; body faces are Mukta with Noto Sans Kannada. Each stack falls back to metric-matched system fonts.

Wrap every run of Indian-language text in a `lang` attribute. Because Devanagari carries marks above and below the baseline, `:lang(hi|mr|kok|gom|kn|sa|ne)` increases line height (decision 0025), while Konkani in Romi (`gom-Latn`) retains Latin line height. Apply `line-height: var(--sg-leading-body)` directly on text elements so the custom property takes effect where rendered.

## Languages

Each language has its own static URL. Decision 0025 (`docs/decisions/0025-languages.md`) defines the rules, which the event template implements:

- **One URL per language:** `/` for English, `/gom-deva/` and `/gom-latn/` for the two Konkani scripts. Pages work without JavaScript and are directly linkable and indexable, with no client-side text swapping.
- **Language tags:** `en-IN`, `gom-Deva` (Konkani, Devanagari), and `gom-Latn` (Konkani, Romi). Always include the script subtag for Goan Konkani (`gom`).
- **`hreflang` links:** Every page lists all alternates in `<head>`, including itself and `x-default`, using full absolute URLs.
- **`<sg-lang>` switcher:** Renders ordinary links naming each language in its own script, with `aria-current="page"` on the active locale. It never redirects automatically. See `packages/components/lang/lang.docs.md`.
- **Library UI strings:** Shared labels (close, menu, next, loading) live in `core/strings.table.js`. Missing Konkani keys fall back to English rather than rendering empty strings.

To add another language to a generated site, add an entry to `LANGS` in `strings.js` (e.g., `{ tag: 'hi', folder: 'hi' }`), add a translated `COPY.hi` object, add the native script name to `names` in `pages.mjs`, and run `node pages.mjs`. See the generated site's `README.md`.

Konkani strings remain in draft status until signed off by a native reader. Signed-off keys are listed in `REVIEWED` inside `strings.js`; `unreviewed()` and `tools/strings-review.mjs` report remaining keys. Treat machine-translated strings as drafts only.

## Scenes and performance

A scene is a code-drawn illustration that frames your content. For lightweight initial page loads, wrap `<sg-scene>` in `<sg-lazy>` (decision 0024) so the poster renders first and scene code loads on demand:

```html
<sg-lazy src="susegad/scenes/pahat/index.js">
  <picture>
    <source type="image/avif" srcset="posters/hero.avif"><source type="image/webp" srcset="posters/hero.webp">
    <img src="posters/hero.jpg" width="720" height="450" alt="A desk at dawn." decoding="async">
  </picture>
  <sg-scene name="pahat" hidden></sg-scene>
</sg-lazy>
```

The poster paints immediately and keeps the page usable without JavaScript. Once the page loads and the element comes within 200 px of the viewport, the scene starts unless any of these conditions apply:

- `prefers-reduced-motion: reduce` is active;
- Save-Data is enabled;
- the active register is `quiet`;
- the device reports 2 GB of memory or less.

Under those conditions, the poster stays visible as a static still. A page can provide a Play control wired to `start()` to let users run the scene explicitly. `data-state` reports `poster`, `loading`, `live`, or `failed`, and `data-hold` indicates why playback is held. If loading fails, the poster remains in place.

Images follow decision 0023: procedural art stays in code, vector illustrations use SVG, photographs and posters use AVIF, WebP, and JPG inside `<picture>` (with `alt`, `width`, and `height` on the fallback `<img>`), and social cards use JPG. No new GIFs. Always set explicit `width` and `height` attributes on `<img>` to prevent layout shift.

## Browsers

See `docs/BROWSERS.md` for the full support matrix and fallback behaviour. In summary: automated checks run in Chromium (required CI gate), WebKit, and Firefox (informational CI runs with documented open findings). Mobile viewports are emulated at 390 px rather than tested on physical hardware. The support policy covers the current and previous major versions of Chrome, Edge, Firefox, and Safari; browsers without ES modules or custom elements are unsupported.

## Accessibility and conformance

The library targets WCAG 2.2 Level AA. Each component's docs file (`packages/components/<name>/<name>.docs.md`) includes a conformance table under "Accessibility" detailing A and AA criteria, verification methods, and author responsibilities. `docs/reference/accessibility.md` aggregates all components and lists known gaps; `docs/contributing/conformance.md` documents the table schema, the four statuses, and the automated validator.

Responsibilities that remain with the page author:

- **Alt text:** Provide descriptive alt text for informative images and empty `alt=""` for decorative ones.
- **Headings and title:** Maintain logical heading hierarchy and a unique `<title>`.
- **Page and inline language tags:** Set `lang` on `<html>` and on inline spans in other languages.
- **Link text:** Ensure link labels make sense out of context.
- **Sticky headers and banners:** Verify fixed overlays do not obscure focused controls during keyboard navigation.
- **Custom colour overrides:** Verify contrast whenever overriding built-in palette tokens.

The touch contract (`docs/contributing/touch-contract.md`) requires every interactive component to respond to touch, mouse, and keyboard input within one frame across all registers, pairing a colour change with any movement and keeping interaction transitions under 300 ms. `node tools/touch.check.mjs` enforces this contract.

On GIGW 3.0: `docs/contributing/conformance.md` records what has and has not been verified. WCAG 2.2 AA tables cover the WCAG 2.1 AA criteria referenced by GIGW, but GIGW-specific checkpoints are not mapped and certification applies to deployed sites rather than individual components. Treat the conformance tables as audit inputs, not certification.

## Checks you can run

From a clone of the repository:

```sh
npm ci
npx playwright install chromium
```

`npm ci` may report "4 high severity vulnerabilities" (verified 7 October 2026). `npm audit` identifies two dev-only packages: `sharp` (bundled SVG library) and `undici` (via `wrangler`, used for deploying the docs site). `npm audit --omit=dev` reports 0 vulnerabilities, and nothing from `node_modules` ships in generated sites or copied components. These dev advisories apply only if you point those build tools at untrusted images or servers. Avoid `npm audit fix --force`, which downgrades `wrangler`; run `npm audit` for the current list.

| Command | Coverage |
|---|---|
| `npm test` | Pure-logic Node unit tests (dates, currency, timing, registry, copy tools). Runs in 48 to 88 seconds depending on CPU load. |
| `npm run check` | Browser verification across 114 checks (keyboard navigation, focus, accessible names/roles, no-JS fallback, target sizes, 390 px reflow). Uses Chromium by default and prints one line per check (the first line takes 1 to 2 minutes). On a quiet machine, Chromium completed in 72 minutes (112/114 passed; one failure was fixed after the run and `packages/transitions/page.check.mjs` flakes roughly 1 in 3 suite runs while passing standalone). Use `--engine=webkit` (72 min, 83/114) or `--engine=firefox` (108 min, 101/114) for other engines; see [BROWSERS.md](BROWSERS.md) for engine-specific gaps. Single-component checks run in seconds, e.g., `node packages/components/stamp/stamp.check.mjs` (7 seconds). |
| `node tools/checks.mjs --engine=webkit` | Runs browser checks in WebKit (or `--engine=firefox`). Run `npx playwright install webkit firefox` first. Compare failures against [Open findings](BROWSERS.md#open-findings-as-of-7-october) in `docs/BROWSERS.md` before assuming a regression. |
| `node tools/axe.mjs --url /packages/components/stamp/demo.html` | Runs axe-core (WCAG 2.2 AA rules) across all three registers and both themes. Handles Git Bash path rewriting on Windows automatically; prepend `MSYS_NO_PATHCONV=1` if a shell path error occurs. |
| `node tools/copy-lint.mjs` | Enforces copy rules (no em dashes, no filler hedging phrases). |
| `node tools/strings-review.mjs` | Lists Konkani strings awaiting native-reader sign-off. |
| `node tools/review-pack.mjs scene-kolam` | Generates an evidence pack (screenshots across registers, axe results, performance metrics, and test output) for a single item. |

Automated checks catch many regressions but do not replace manual keyboard and screen-reader testing.

## Report an issue

Open an issue at https://github.com/sarat-asymmetrica/susegad-ui/issues. <!-- owner: confirm the issue tracker is open -->

Include the following details:

- **Steps to reproduce:** Page URL or minimal HTML snippet showing the issue.
- **Expected vs. actual behaviour:** Describe both and attach a screenshot for visual issues.
- **Browser, version, and OS:** Exact browser version and platform (e.g., Safari 18 on iPhone, Firefox 140 on Windows 11), plus any screen reader or assistive tech in use.
- **Register, theme, palette, and language:** Include `data-register`, `data-theme`, `data-palette`, and `lang`.
- **Component and version:** Copy the version from `susegad.json`.
- **Console errors:** Any errors or warnings from browser DevTools.

For Konkani copy corrections, include the string key (e.g., `hero.title`) and your suggested phrasing. Omit personal names, phone numbers, or sensitive data, as issues are public.

## Where to read next

- **Component docs and prompts:** `packages/components/<name>/<name>.docs.md` for API and accessibility conformance; `<name>.prompt.md` for the generation prompt and words-to-code map. Scenes store prompts at `packages/scenes/<name>/<name>.prompt.md`; recipes use `README.md`.
- **Live gallery:** https://susegad.asymmetrica.ai shows every component and scene across all three registers.
- **Agent integration:** `SKILL.md` and `references/` (`components.md`, `scenes.md`, `tokens.md`, `folio.md`, `recipes.md`, `install-shadcn.md`).
- **Architecture decisions:** `docs/decisions/`.
- **CLI reference:** `packages/cli/README.md`.
- **Event template:** `packages/templates/event/README.md`, or `README.md` inside a generated site.
- **Changelog:** `CHANGELOG.md`.
