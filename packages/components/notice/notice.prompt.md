# Notice

## The prompt

Build a web component for a dated notice slip tray. `<sg-notice>` renders a list of slips, where each slip is an `<article>` with a header, body, and stub. The header shows the issue date and optional effective date in `en-GB` format ("9 Nov 2026"). The body contains a title, summary text, and a source line (linked when given an HTTP/HTTPS URL, with source date). Below a dashed perforation, the stub displays "Why you are seeing this" and lists the user's eligibility reasons. Never style or behave as a notification card: no badge, count, unread mark, or dismiss button. Input data matches `{ id, issued, inForceFrom, title, body, source: { name, date, url }, why: [string], status: 'live' | 'withdrawn', correctionOf, correctedBy, correctionNote, withdrawnAt }`. Notices missing required fields (title, body, issue date, source name and date, reason, or status) render a single refusal line instead of partial content. Withdrawn slips stay full-size with `<del>` strikethrough, a "Withdrawn" stamp with date, and a line noting the replacement above, positioned directly beneath their matching correction at the same width. Corrections carry a ruled note headed "What was wrong". Remaining slips sort newest first. New notices added to an already visible tray announce once as a single sentence per batch via a polite live region. Redraws, attribute updates, withdrawals, and duplicate swaps stay silent; initial slips do not announce. Corrections announce once and name the notice they withdraw. Paper styling: zero border radius, shadow, filter, or motion in any register (cancelling `sg-stamp` landing animation). Server-rendered HTML works without JavaScript. Keep date parsing, validation, sorting/pairing, announce-once tracking, and markup generation pure and tested in Node.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| dated, en-GB | `dayOf()` through core's intl | `parseWhen` and `formatDate` read an ISO day or time in a zone (UTC unless `zone` says otherwise) and write "9 Nov 2026". A number or a day that is not on the calendar is no date. |
| a slip on a tray | `trayMarkup()` | A `ul` with a `li` for each slip, or for a correction with the slip it replaced. The same string comes from Node, a server or the element. |
| not drawn if it lacks something | `noticeModel()` | Lists each problem as `{ field, why }`. The tray shows one plain line and names no field and none of the notice's words. |
| withdrawn, kept, beneath its correction | `arrange()` | Takes withdrawn slips out of the date order and sets each directly under the correction that names it (from either side, and in chains). Nothing is dropped. |
| struck | `del` and CSS | `text-decoration: line-through`, one pixel, in the soft ink, which is 4.5:1 on the withdrawn paper. The words stay readable and stay in the reading order. |
| a Withdrawn stamp | the existing `sg-stamp` | `role="none"` so it is not a second live region, `tone="neutral"`, the word and the date as its text. The notice cancels the stamp's landing animation. |
| a perforation | a repeating gradient | A 2 px row of dashes on the stub's first edge. The dashes are the soft ink (3:1 or more on the paper and the stub). Print draws them black. |
| why you are seeing this | the stub | A paragraph heading and a list of the reader's own answers. The default heading is "Why you are seeing this". |
| announced once | `createArrivals()` and `announce()` | A set of told keys shared by every tray on the page. The first slips are seeded without a word. Slips never seen before are told in one sentence. |
| a correction names what it withdraws | `announcement()` | "Correction: <title>. It withdraws the notice of <date>." A withdrawn slip is left out of a batch that holds its correction. |
| a swap that adds a slip | `MutationObserver` | The element reads the slips in its markup after each change and offers them to the same rule. |
| works with JavaScript off | finished markup | The page ships `trayMarkup()` output. The element adopts it and changes nothing. |

## Registers

| | Paper | Top rule | Stamp |
|---|---|---|---|
| quiet | the page's own surface | one hairline | square, plain |
| warm | raised paper | a double rule in the text colour | a slight still tilt, carved ink |
| playful | raised paper | a 4 px rule in the accent colour, longer dashes | a steeper still tilt |

None of them moves, rounds a corner or casts a shadow.
