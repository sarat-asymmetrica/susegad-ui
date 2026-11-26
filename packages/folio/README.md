# Folio: build, seal and print

Folio bundles a page into a single sealed `.html` file that works offline, makes zero network requests, prints cleanly, and embeds verification instructions in its footer.

```sh
npm run folio -- build packages/folio/samples/stay-note.html --budget 1.5MB --pdf
npm run folio -- verify packages/folio/samples/stay-note.folio.html
```

## `folio build <page.html>`

| Option | Purpose |
|---|---|
| `--out <file>` | Output path. Defaults to `<page>.folio.html` beside the source. |
| `--budget <size>` | Fail when output exceeds size, e.g. `1.5MB`. Default: `3MB`. The build report lists each bundled asset largest first. |
| `--page A4\|Letter` | Target print paper size (`A4`, `Letter`, or `auto`). Default: `A4`. |
| `--pdf [file]` | Also export a PDF via Chromium using print media emulation. |
| `--no-check` | Skip offline verification in headless Chromium. |

Build pipeline, in order:

1. **Character inventory:** Opens the page in Chromium to record every rendered character (including shadow roots, alt text, labels, and link URLs) and the font drawing each one.
2. **Scripts:** Bundles every `<script type="module">` (external or inline) with esbuild so shared modules run once, and inlines classic scripts. Development helpers under `/tools/` are omitted with a log note.
3. **Styles:** Combines `<link rel="stylesheet">` tags into a single `<style>` block with `@import` rules inlined.
4. **Fonts:** Subsets each `@font-face` to the characters it renders, assigning each character to the first matching family in its stack. Unused faces are dropped; active Latin faces retain printable ASCII for user input and the integrity footer. Subsetting runs through HarfBuzz (`subset-font`) to preserve Devanagari and Kannada shaping, while `local()` fallbacks remain intact.
5. **Images:** Inlines `<img>` and CSS images as data URIs. Raster images re-encode to WebP via Chromium (or AVIF if `sharp` is installed), capped at 2000 px wide and keeping the original when smaller.
6. **Print and seal:** Injects `folio-print.css`, page size rules, running headers and page numbers, `folio-print.js`, and the integrity footer.
7. **Content Security Policy:** Prepends a strict `Content-Security-Policy` `<meta>` tag permitting inline scripts and styles solely by SHA-256 hash, blocking all network requests and form submissions, and restricting images, fonts, and media to `data:` and `blob:`. Re-opens the page in Chromium (default, reduced-motion, and print views) to hash any dynamically injected styles (such as scene shadow styles) with `'unsafe-hashes'` until no violations remain.
8. **Integrity hash:** Computes the SHA-256 digest of the entire document and writes it into both the `folio-integrity` `<meta>` tag and the footer.
9. **Offline verification:** Opens the final file with all network requests blocked and verifies zero network requests, zero console errors, zero CSP violations, and all expected scenes rendered.

A remote script, stylesheet, or image fails the build with an error message: sealed documents cannot load external assets. Standard outbound links (`<a href="https://...">`) are allowed because they are not fetched automatically.

## The seal

The hash covers every byte of the file, with both hash slots (the `folio-integrity` meta tag and the footer) zero-filled to 64 zeros during computation so the digest can reside inside the document it verifies.

- `folio verify <file.html>` checks the digest and exits 0 on a match or 1 on mismatch. Modifying any byte, including a single character of the printed hash, fails verification.
- In the browser, the footer provides a file picker that hashes the selected file locally using Web Crypto and compares it against the embedded digest without sending data over the network. In print, the footer instructs readers to run `folio verify`.

## Print

`folio-print.css` enforces a print-ready layout: light colours regardless of screen theme, hidden buttons and inputs, scenes kept unbroken at a 130 mm max width, inline URLs after links, `break-after: avoid` on headings, and unbroken table rows. `folio-print.js` renders every `<sg-scene>` to its finished still before printing and resumes playback afterwards if it was running. PDFs render at 2× density so scene canvases stay sharp.

## Pure modules and tests

`build/assets.mjs` (sizes, `unicode-range`, `@font-face`, URLs, font-per-character mapping, budget table) and `build/seal.mjs` (CSP, hashing, verification) are pure and tested in `folio.test.js`. `build/browser.mjs` isolates everything requiring Chromium.

## Known limits

- HTML extraction uses regex patterns rather than a full DOM parser, targeting Folio-authored pages rather than arbitrary HTML.
- Dynamic `import()` calls with computed paths (as `<sg-empty>` uses for its scene) cannot be statically bundled. The builder logs a warning; import the scene module directly in the page.
- In-page verification requires the user to select the file manually because a sealed document cannot read its own bytes from disk.

## Markdown with directives (`md/`)

`folio build doc.md` compiles Markdown into a Folio HTML page (`toDocument`), then bundles and seals it. Front matter sets `title`, `lang`, `register`, `theme`, and `description`.

```markdown
---
title: Restoring the house at Balcão
register: warm
---
# Restoring the house at Balcão

:::scene{name=kolam seed=7}
## Where we start
Markdown inside a scene sits over the drawing.
:::

:::note{tone=warning}[Before you sign]
The rate card is provisional.
:::

::price-table{from=kernels-booking arrival=2026-11-16 departure=2026-11-20 guests=2}

:::timeline{scrub}
- 2026-11-02: Survey the roof
- 2027-02: New roof on
:::

:::diagram{title="How a guest books" steps}
Guest -> Portal: chooses dates
:::

::signature{name="The owner" role="for the family" required}
```

| Directive | Form | Attributes | Fallback without component |
|---|---|---|---|
| `scene` | leaf or container | `name` (required), `register`, `seed`, `label`, `progress`, `paused`, plus scene parameters | Inner Markdown remains readable |
| `note` | container | `tone` = `info`, `tip`, `warning`, `success`; `[label]` | Standard `<aside>` block |
| `diagram` | container | `title`, `steps`, `register`, `direction`; one line per connection | Source lines rendered in `<pre>` |
| `price-table` | leaf | `from=kernels-booking`, `view=bands`, `arrival`, `departure` (valid dates, up to 90 nights), `guests` (1–20), `room` | Summary text naming dates and guest count |
| `timeline` | container | `title`, `scrub`; `- when: what` lines (`YYYY-MM-DD`, `YYYY-MM`, or label) or numbered steps | Ordered list with formatted dates |
| `signature` | leaf | `name`, `role`, `label`, `field`, `required`, `option`, `options` | Labelled text input for typed signature |

Attributes use `{key=value key="a value" #id .class flag}`, and `[label]` precedes or follows them. Container directives close with a matching colon fence; nest containers using longer fences. Syntax and attribute errors are collected across the entire file and reported with line numbers before aborting:

```
proposal.md has 2 issues to fix:
  line 3: ::scene: needs name, such as ::scene{name=...}
  line 5: ::price-table: departure must be after arrival
```

Component modules are imported only when present in the project; otherwise static HTML fallbacks render with a build warning. The directive parser is custom and dependency-free (decision 0012).
