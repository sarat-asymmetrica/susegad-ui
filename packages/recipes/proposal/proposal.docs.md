# Proposal

Author a proposal in Markdown and compile it into a single sealed `.folio.html` file: it opens offline, adapts cleanly to mobile screens, prints cleanly on A4 or Letter, calculates pricing directly from the booking kernels, and supports both on-screen and paper signatures.

```sh
node packages/recipes/proposal/build.mjs path/to/proposal.md --pdf
node packages/folio/bin/folio.mjs verify path/to/<name>.folio.html
```

Passing `--pdf` also exports `<name>.A4.pdf` and `<name>.Letter.pdf`. Use `--register quiet|warm|playful` to override front matter, and `--page-only` to write the unsealed HTML beside the source for local inspection via `npm run serve`. Both the test suite and `npm run check` build against `examples/sample/proposal.md`.

## Authoring a proposal

```markdown
---
title: A booking site for the house at Aldona
for: The owners, Casa Aldona
from: The studio
date: November 2026
valid-until: 2026-12-15
status: internal review, not for sending
lang: en-IN
register: warm
palette: casa
---

:::scene{name=paus}
# A booking site for the house at Aldona
For the owners of Casa Aldona, from the studio. November 2026.
:::

Introductory summary beneath the cover, before the first section.

## Your rate card

::price-table{from=kernels-booking view=bands}
::price-table{from=kernels-booking arrival=2026-11-16 departure=2026-11-20}

## Scope & pricing

| Deliverable | Price |
|---|---|
| Website (custom domain and enquiry form) | ₹40,000 |

**Option 1, the website.** Custom site and enquiry form. ₹40,000.

**Option 2, the website with the booking engine.** Everything in Option 1, plus online bookings. ₹95,000.

## Project plan

:::timeline
1. **Confirm an option.** Sign below or send a message.
2. **Website launch.** Rooms, rates, and enquiries live.
:::

## Approval & signature

::signature{name="The owners" for="Casa Aldona" option}
```

| Element | Syntax & behaviour |
|---|---|
| Cover | A `:::scene` block before the first `##` becomes the cover banner with its heading overlaid. Without one, the title renders as a plain heading. |
| Metadata | `for`, `from`, `date`, and `valid-until` (`YYYY-MM-DD`) in front matter render as a letterhead definition list beneath the cover. |
| Draft status | Include `status:` while drafting. The text before the first comma is stamped prominently across the corner. Remove it before sending. |
| Sections | Each `##` heading starts a `<section>`. Use `###` for subsections. |
| Rate card | `::price-table{from=kernels-booking view=bands}` prints seasonal bands, weekday/weekend rates, and minimum stay rules. |
| Stay quote | `::price-table{from=kernels-booking arrival=... departure=... guests=2}` itemises each night, GST, total, and refundable deposit, with an inline date explorer. |
| Timeline | `:::timeline` accepts `1. **Title.** Details` steps or `- date: summary` items. |
| Data tables | Standard Markdown tables stack into labelled cards on small viewports using column headers. Leave the first column header blank to treat row titles as card headers. |
| Callout notes | `:::note` highlights terms or caveats the client should not miss. |
| Options | Paragraphs beginning with bold `**Option 1, ...**` are converted into radio choices before the signature block. |
| Signature | `::signature{name=... for=... option}`; add `required` to enforce selection and signature, or `options="A\|B"` to specify custom choices. |

Page chrome labels (`For`, `From`, `Date`, `Valid until`, and the print button) live in `proposal.core.js`; table headings and notes live in `price-table.core.js`.

## Registers

- **Quiet:** Formal styling with straight hairlines, no section numbers, no elevation, a square stamp, and a static cover scene.
- **Warm** (default): Inked divider strokes, hand-lettered section numbers, and elevated callout cards.
- **Playful:** Accent-tinted rules, section numbers inside accent discs, and a slightly steeper stamp angle.

## Print output

Folio's print stylesheet configures the page size (A4 or Letter based on the reader's paper), running headers, page numbers, and cryptographic seal notice. The proposal stylesheet keeps headings attached to their following content, prevents page breaks inside table rows, notes, and signature blocks, prints radio options as checkable circles, renders the name input as a signature line with a "Date signed" rule, and preserves any drawn signature.

## Without JavaScript

All core content remains accessible without client scripts: the cover text, build-time price tables, ordered timeline list, radio options, and typed signature field all render in static HTML. Interactive enhancements (re-pricing dates, scrubbing the timeline, drawing a signature, and the print button) are hidden or omitted when JavaScript is unavailable.
