# Proposal

*A proposal written in Markdown and built into a single sealed HTML file: opens offline, prints cleanly, computes stay pricing from booking rules, and supports screen or paper signatures.*

## The prompt

Build a recipe that compiles a Markdown proposal into a self-contained, sealed HTML document. Parse front matter for `title`, `for`, `from`, `date`, `valid-until`, draft `status`, `lang`, `register`, and `palette`. Render a cover header with an illustrated scene, overlaid title and byline, a corner `<sg-stamp>` for draft status (kept as real DOM text), and a letterhead `<dl>` below. Wrap each `##` heading and its content in a `<section>` headed by an inked divider rule and hand-lettered section number. Pre-render pricing tables at build time using the booking kernels so figures work without JavaScript: both a seasonal rate card (`view=bands`) and an itemised stay quote showing pre-GST subtotal, GST line, total, and refundable deposit, labelling unconfirmed rates as "provisional" and adding a native `<details>` date explorer enhanced by the same kernels. Render the project plan as an ordered list with a progressive-enhancement range scrubber that highlights the active step, dims completed steps, and announces step transitions politely. Tag every Markdown table cell with `data-label` from its column header so mobile viewports stack rows into labelled cards. Convert `**Option 1, ...**` paragraphs into native radio buttons paired with `<sg-signature>` for typed or drawn signatures, a live status indicator, and a print/save button. In print CSS, render radio inputs as checkable circles, style the typed name field as a signature line with a "Date signed" rule, and include drawn signature strokes when present. Support three visual registers: `quiet` (formal hairlines, no numerals, no elevation), `warm` (hand-drawn rules and numerals), and `playful` (accented rules, numeral discs, slightly tilted stamp).

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Self-contained, sealed HTML document | Folio builder | `build.mjs` compiles Markdown via Folio's parser and directive renderers, wraps it with `proposalPage`, and passes it to `packages/folio/build`, which inlines assets, subsets fonts, enforces CSP, embeds a SHA-256 seal, and verifies offline loading. |
| Validity date | Front matter | `valid-until: 2026-09-30` renders as `<time datetime>` formatted in readable date form. |
| Draft status corner stamp | Composition | `status: internal review, not for sending` renders `<sg-stamp tone="warning">` with "Internal review" as its primary label, anchored to the corner away from cover text. |
| Sectioned document outline | Heading split | Rendered HTML splits at each `<h2 id>` into `<section aria-labelledby>`, supporting semantic landmarks and `break-after: avoid` in print. |
| Hand-drawn section rule | CSS mask | Tapered inline SVG stroke applied as a CSS mask over `--sg-rule-strong`, adapting to palette and theme. |
| Hand-lettered section numbers | CSS counter | `counter(section, decimal-leading-zero)` styled in the hand font at the trailing end of the rule. |
| Build-time kernel pricing | Pure core | `price-table.core.js` invokes `quote()` in Node; `::price-table` emits static `<table>` markup while `<sg-price-table>` adds the date explorer. |
| Interactive timeline scrubber | Native range | `<input type="range">` updates `aria-valuetext` ("Step 2 of 8: ...") and updates a polite live region on user interaction. |
| Mobile stacked table cards | Container query | `stackTables` injects `data-label` per cell from column headers; below `34rem`, rows stack into blocks displaying `attr(data-label)`. |
| Option selection & signature | Directive | `::signature{name=... for=... option}` extracts option paragraphs into a `<fieldset>` of radios before `<sg-signature>`, keeping the first input as the typed name. |
| Print or save signed copy | Progressive enhancement | `.proposal-keep` starts `hidden`; `proposal.js` reveals it, updates status text ("Signed by Maria for option 2"), and triggers `print()`. |
| Paper-ready options & signature line | Print CSS | Overrides Folio's input hiding to draw radio circles, a signature line, and a "Date signed" rule. |

## Accessibility

- Semantic structures throughout: tables use `<caption>` and row headers, timelines use `<ol>`, signatures use labelled inputs, and options use `<fieldset>` and `<legend>`.
- Status stamps are real DOM text rather than rasterised text images.
- Cover scene text sits inside a high-contrast reading panel over a scrim, with a pause control and `prefers-reduced-motion` still fallback.
- Interactive targets (radio options, disclosure summary, range input, and buttons) meet a 44 px minimum height.

## Credit

Inspired by the Casa Exemplo proposal and traditional letterheads, rate cards, and signed estimates used by Goan builders and independent hotels. Tier: pan-Indian.
