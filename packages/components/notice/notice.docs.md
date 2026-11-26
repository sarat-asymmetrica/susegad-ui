# Notice

`<sg-notice>` renders dated notices in a tray layout. Each slip displays issue date, effective date, summary, source attribution, and a perforated section explaining why the user received it. Withdrawn slips stay at full size with strikethrough text directly beneath the correction that replaced them.

Unlike a notification card, it has no badge, count, unread state, or dismiss button. All content (titles, body copy, and eligibility reasons) comes directly from your data.

```html
<link rel="stylesheet" href="susegad/components/stamp/stamp.css">
<link rel="stylesheet" href="susegad/components/notice/notice.css">
<script type="module" src="susegad/components/notice/notice.js"></script>

<sg-notice label="Notices"> …the finished markup, see below… </sg-notice>
```

## Two ways to fill it

**From data**, in the browser:

```js
tray.data = [
  {
    id: 'ntc_checkout_2', issued: '2026-11-04', inForceFrom: '2026-12-01',
    title: 'Checkout is at 11 am from 1 December',
    body: 'From 1 December guests check out by 11 am.',
    source: { name: 'House rules', date: '2026-11-01', url: 'https://example.com/house-rules' },
    why: ['Your stay runs from 28 Nov to 3 Dec.'],
    status: 'live',
    correctionOf: 'ntc_checkout_1',
    correctionNote: 'The notice of 2 Nov gave checkout as 10 am. The house rules say 11 am, so that notice is withdrawn.',
  },
  { id: 'ntc_checkout_1', issued: '2026-11-02', /* … */ status: 'withdrawn', correctedBy: 'ntc_checkout_2' },
];
```

`data` takes one notice, a list, or `{ notices: [...] }`. The element orders the list and draws it.

**From a server**, as markup. `trayMarkup(arrange(notices), { label })` in `notice.core.js` returns the finished HTML as one escaped string. It runs in Node and in a worker, imports only `core`'s date helpers, and is the same string the element draws. Put it inside `<sg-notice>` and the page reads the same with JavaScript off. With a script the element adopts that markup as written, watches it, and tells readers about slips that are added later.

## The fields

| Field | Meaning |
|---|---|
| `id` | A short string. It is how a correction and the slip it replaces find each other, and how a slip is told once. Without one the key is the issue day and the title. |
| `issued` | The day or time the notice was issued, as an ISO string. Required. A number is never a date. |
| `inForceFrom` | When it takes force. Optional, and not drawn on a withdrawn slip. |
| `title`, `body` | The title (140 characters at most) and one or two sentences (500 at most). A longer field is refused, never cut short. |
| `source` | `{ name, date, url? }`. The name becomes a link when `url` is an http or https address. |
| `why` | The reader's own answers that led here, one string each, up to eight. At least one is required. |
| `status` | `live` or `withdrawn`. |
| `correctionOf`, `correctedBy` | The `id` of the slip this one replaces, or of the correction that replaced it. Either side's word is enough to pair them. |
| `correctionNote` | What was wrong, in a sentence or two, drawn as a ruled note on the correction. Without it the correction is still drawn, and the console says that nothing explains what was wrong. |
| `withdrawnAt` | The day a slip was withdrawn. When it is missing, the day its correction was issued is used, and with no correction no date is shown. |

A notice that is missing a required field, holds a date that is not a date, or has a field that is too long is not drawn. One plain line takes its place in the tray, which names no field and none of the notice's words, and the element fires `sg-notice-invalid` with the problems.

## What the tray does

- **Order:** Newest issued first; equal dates preserve the input order.
- **Withdrawn slips:** Extracted from date order and placed directly beneath the matching correction at the same width and left edge. Chains (a correction later withdrawn by another) stack downward in sequence. An orphaned withdrawn slip stays in its original date position. Withdrawn slips are never hidden or shrunk.
- **Withdrawn slip layout:** Title and text are struck through inside `<del>`. A stamp in the header displays "Withdrawn" and the date, alongside "Replaced by the correction above." Reasons and source remain visible.
- **Correction layout:** Header carries a "Correction" tag, with a ruled note headed "What was wrong" below the body text.
- **Perforation stub:** A dashed rule across the top of the stub, followed by "Why you are seeing this" and the list of reasons.

## What "arrives" means

A notice **arrives** when it is added to a tray that is already showing. The element then says one sentence about it, once, through a polite status region (`announce()` from `core`). A withdrawn slip is told as "Notice withdrawn on {date}: {title}", or "Notice withdrawn: {title}" when it has no date.

| It is | So the element |
|---|---|
| a tray's first notices, whether they are in its markup or in the first `data` it is given | records them and says nothing. They are the page. |
| a tray marked `arrival`, with notices the page has not told before | says them once. Use it when the server knows these notices are news. |
| a notice that is added later to a tray that has shown nothing yet, because its markup holds an empty list or its first `data` was `[]` | says it once. The tray was showing, and this is news. |
| a notice added to a showing tray by `data`, by a swap that adds a slip, or by script | says it once, in one sentence for a batch. |
| a correction that lands | says it once and names what it withdraws: "Correction: <title>. It withdraws the notice of 2 Nov 2026." |
| a redraw of the same notices, a new value for `register`, `label`, `level` or `zone`, the tray moved in the page | says nothing. |
| a slip turning withdrawn | says nothing. The correction that withdraws it is the arrival. |
| the same notices swapped in again, or in another tray | says nothing. The told set is shared by every tray on the page. |

The words say the title and, when there is one, when it takes force, and never the body. A page that fetches its notices and then sets `data` therefore says nothing for those notices, and a tray that was written with an empty list says each notice that is added to it.

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `label` | the tray's name for assistive technology | `Notices` |
| `level` | the heading level of each title, 2 to 6 | `3` |
| `zone` | an IANA zone the dates are read in. A plain day is the same in every zone. | `UTC` |
| `arrival` | boolean: its first notices are news | absent |
| `register` | `quiet`, `warm`, `playful` | inherited |

Property: `data`. Read only: `arranged` (the last tray as `{ rows, flat, invalid }`). Events, all bubbling: `sg-notice { count }`, `sg-notice-arrival { text }`, `sg-notice-invalid { items }`.

## Registers

| | Paper | Top rule | Stamp |
|---|---|---|---|
| quiet | the page's own surface | one hairline | square and plain |
| warm | raised paper | a double rule in the text colour | a slight tilt and carved ink |
| playful | raised paper | a 4 px rule in the accent colour, longer dashes | a steeper tilt |

A notice is a paper object. In every register it has no radius, no shadow, no filter and no motion, and a stamp that is added after the page loads does not fade or press: the element cancels its landing in the task it starts in. The tilt is a still transform on the stamp, the same under reduced motion. Quiet is the whole design, and warm and playful change the paper and the top rule only.

## Styling hooks

`--sg-notice-measure` (the tray's widest width, `36rem`). The slip reads `--sg-surface`, `--sg-surface-raised`, `--sg-surface-sunk`, `--sg-text`, `--sg-text-soft`, `--sg-rule-strong` and `--sg-accent` from the tokens.

## Accessibility

- A `ul` with a `li` for each slip or each correction with what it replaced, named by `label`. Each slip is an `article` named by its title, and the title is a heading at `level`.
- Struck words are in `del`, and the strike is never the only signal: the stamp says "Withdrawn" and the date, and a line says what replaced the slip.
- The stamp is `role="none"` so it adds no second live region. Announcements go through one polite region, or `ariaNotify` where the browser has it.
- The perforation is drawn with CSS and carries no meaning. The reasons are real list items under a visible heading.
- The only controls are the source links, native `a` elements, 44 px tall with a focus ring.
- With JavaScript off the server's markup is the page. The stamp's own styles are in `stamp.css`, so load it too.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The piece draws no image. The perforation is a CSS background with no meaning, and the stamp is text (`notice.css`, `notice.core.js`). |
| 1.3.1 Info and relationships | Meets | A list of articles with headings, `time`, `del` and a labelled list of reasons (`notice.test.js`: "the tray is a list"). The demo's recorded accessibility tree is `tools/a11y-baseline/packages__components__notice__demo.html.aria.yml`. |
| 1.4.1 Use of color | Meets | A withdrawn slip says Withdrawn and its date in the stamp and says what replaced it in words, as well as striking its text. `notice.check.mjs`: "the withdrawn slip: title and text struck". |
| 1.4.3 Contrast (minimum) | Meets | `notice.check.mjs`: "AA on paper and on dark" reads the painted colours in 4 palettes, 2 themes and 3 registers, struck words and stamp included; `notice.test.js` reads the stylesheet's roles on all three surfaces. A planted pale grey fails both. |
| 1.4.4 Resize text | Meets | `notice.check.mjs`: "390 px at 200% text" has nothing sideways and no slip or stamp wider than its box. |
| 1.4.10 Reflow | Meets | `notice.check.mjs`: "390 px: nothing scrolls sideways", in quiet light and playful dark. |
| 1.4.11 Non-text contrast | Meets | The perforation is the soft ink, 3:1 or more on the paper and the stub. `notice.check.mjs`: "the perforation is drawn" reads it from painted pixels, and a control with it switched off fails. Focus rings use the focus token. |
| 1.4.12 Text spacing | Meets | `notice.check.mjs`: "with the 1.4.12 text spacing applied" has nothing sideways and nothing cut. There are no fixed heights anywhere in `notice.css`. |
| 2.1.1 Keyboard | Meets | The only controls are native links. `notice.check.mjs`: "Tab reaches all 3 source links in order". |
| 2.1.2 No keyboard trap | Meets | The piece handles no keys and takes no focus, so focus moves on as the browser moves it (`notice.js`). |
| 2.4.3 Focus order | Meets | Tab order is the markup order, which is the reading order: a correction, then the slip it replaced (`notice.check.mjs`: "Tab reaches all 3 source links in order"). |
| 2.4.4 Link purpose (in context) | Meets with author's part | The link text is the source's name, inside a line that begins "Source:" and ends with its date (`notice.core.js`: `slipMarkup`; `notice.check.mjs` names each link by its text: Ferry operator, House rules). The page author supplies a source name that says what it is. |
| 2.4.7 Focus visible | Meets | A 2 px outline from the focus token (`notice.check.mjs`: "Tab reaches all 3 source links"). |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | The check finds each focused link clear of anything over it on the demo (`notice.check.mjs`). A sticky bar or a bottom dock on the page must leave room, which is the author's. |
| 2.5.3 Label in name | Meets | The accessible name of a link is its visible text, with no `aria-label` (`notice.core.js`: `slipMarkup`). |
| 2.5.8 Target size (minimum) | Meets | A source link is 44 px tall (`notice.check.mjs`: "a 44 px tall target"). |
| 4.1.2 Name, role, value | Meets | Native `a`, `article`, `ul`, `time` and headings. axe reports 0 violations closed, with a link focused, at 390 px playful dark and with JavaScript off (`notice.check.mjs`). |
| 4.1.3 Status messages | Meets | `notice.check.mjs`: "announced once" counts the announcements in both paths (`ariaNotify` and the live region): 0 at load, 0 after attribute changes, 1 for a new notice, 2 once a correction lands, 3 for a slip swapped in, and no more when it is swapped again. A control with the once-rule removed counts more. |

**The page author owns:**

- The words: the title, the text, the source's name, the reader's answers and the correction note, in the language of the page, with `lang` on any part in another language.
- A source name that is plain enough to be a link on its own, and a real address for it.
- The viewport meta, and room above any sticky bar or bottom dock the page adds, so a focused link is never covered.
- The heading level (`level`) that fits the page's outline.
- Marking a tray `arrival` only when the notices in it are news.

## Budget

| File | Bytes |
|---|---|
| `notice.js` | about 7 KB |
| `notice.core.js` | about 14.5 KB |
| `skins/*.js` | about 0.2 KB each |
| `notice.css` | about 8.7 KB |

The declared budget is 22 KB of JavaScript. Nothing runs per frame. The element reads its markup when it changes and animates nothing. It imports the stamp and `core`'s announcer, which carry their own budgets.

## Known limits

- A notice is announced with its title and force date only. A reader who wants the body reads the slip.
- Dates are read in one zone per tray. Mixed zones in one tray need one tray each.
- The stamp is the library's `sg-stamp` and is not edited. In warm and playful its carved ink texture sits on the word "Withdrawn". `notice.css` removes the stamp's ghost, rounded corners, halo and diamonds, and `notice.js` cancels its landing.
- A tray element with no markup and no `data` yet is not showing anything: the first `data` it receives is the page, even when it is one new notice. Write the empty list (`trayMarkup` with no notices does) when later notices should be news.
