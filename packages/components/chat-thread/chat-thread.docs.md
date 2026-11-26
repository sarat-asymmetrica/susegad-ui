# Chat thread

`<sg-chat-thread>` renders a conversation as an accessible list of messages, enhancing an `<ol>`. One party's messages can render as paper notes, messages can indicate source channels, and an optional composer form offers text, photo, and voice note inputs.

## Use

Write the markup by hand, or build it (Astro frontmatter, a Node script) with `renderThread()`, which also redacts:

```js
import { renderThread } from './susegad/components/chat-thread/chat-thread.core.js';

const html = renderThread([
  { day: '2026-03-04' },
  { from: 'them', who: 'Maya, Aldona Organics', text: 'Call Rohan on +91 98765 43210', time: '2026-03-04T10:12' },
  { from: 'me', who: 'Studio', text: 'Will do.', time: '2026-03-04T10:31', status: 'read' },
], { label: 'A conversation with Aldona Organics', redact: { names: ['Rohan'] } });
```

The page then holds "Call <span class="sg-redacted">name removed</span> on <span class="sg-redacted">number removed</span>". The original is gone before the HTML is written. Never redact in the browser: by then the text has already been sent.

## Markup

| Element | What it is |
|---|---|
| `<ol aria-label>` | the conversation; one `<li>` per message or divider |
| `<li class="sg-chat-day"><time datetime>` | a date divider |
| `<li data-from="them|me" data-status="sent|delivered|read">` | a message; `data-status` draws ticks on my messages and the component adds the word ("Sent", "Delivered", "Read") inside the `<time>`, visually hidden ||me" data-status="sent\|delivered\|read">` | a message; `data-status` draws ticks on my messages, decoration only |
| `.sg-chat-who` | the sender's name |
| `.sg-chat-text` | the words; one or more `<p>` |
| `<time class="sg-chat-time" datetime>` | when it was sent |
| `.sg-redacted` | redaction placeholder text |
| `blockquote.sg-chat-reply` | a reply's quote of an earlier message: `<span class="sg-chat-sr">Replying to: </span><span class="sg-chat-reply-who">Maya</span> <span class="sg-chat-reply-text">…</span>`, before the words |
| `.sg-chat-reaction` | a reaction on this message: `<span class="sg-chat-reaction" role="img" aria-label="Reacted with a heart"><span aria-hidden="true">❤️</span></span>`, after the time |

`renderThread()` writes both from `reply: { who, text }` and `reaction: '❤️'` (the reply is redacted like the words). If the markup leaves out the "Replying to:" words, the role, the label or the hidden emoji, the element adds them: `reactionLabel()` names ❤️ 👍 😂 🙏 😮 😢 🎉 🔥 and says "an emoji" for the rest. The emoji is hidden because Chromium otherwise exposes it as text under the image, so it would be read twice.

Anything else in a message (an `<sg-voice-note>`, an image with alt text) sits under the words.

## Notes on paper

One party's messages can be notes. The other party keeps plain messages (a quiet row, an inked bubble, a bright bubble). A note is paper: a hairline round it, a rule down its left edge, **no radius, no shadow and no motion in any register**. The source sits beneath a hairline, and the signature is at the foot on the right, in the pencil's italic.

```html
<li data-from="them" variant="note" signed="Front desk (AI)">
  <span class="sg-chat-who">Front desk</span>
  <p class="sg-chat-text">The ground-floor room is free from 12 to 16 November.</p>
  <small slot="source">Booking sheet, 6 November 2026</small>
  <time class="sg-chat-time" datetime="2026-11-06T07:41">07:41</time>
  <span class="sg-chat-signed">Front desk (AI)</span>
</li>
```

| On the `<li>` | What it does |
|---|---|
| `variant="note"` | the item is a note on paper |
| `signed="…"` | signature text. The element writes `.sg-chat-signed` (real text at the end of the note) when markup omits it. Empty or invisible-only signatures resolve to `"(AI)"` via `signatureFor` so signed notes are never blank; notes without `signed` display no signature. |
| a child with `slot="source"` | the source: a name, a date, a link, small, under a hairline and before the foot |
| `grave` | a darker, wider rule and no ornament: no ruled lines, no dot by the signature. Meant for the messages that matter most |

Ruled lines under the words (one rule to each line of text) belong to warm and playful. Quiet is plain paper. Playful draws the rule in the accent colour and puts a small dot before the signature, as `hand` does. A note never joins a run and nothing joins it, so its name is always on show. `renderThread()` writes all of it from `{ variant: 'note', signed, source, grave }`, and ignores those fields on any other item.

## Channels

Give each message `channel="WhatsApp"` (or `{ channel: 'WhatsApp' }` to `renderThread()`) and the element writes one quiet line above the message, "Via WhatsApp", **only where the channel changes** from the message before. Rules, from `channelShown()` in the core:

- the first message that has a channel shows its line;
- the same channel again shows nothing, and a change shows it, going back to an earlier channel included;
- a message with no channel shows nothing and does not reset the one before it, and neither does a day divider;
- capitals and spacing are not a change.

The element decides again whenever messages are added, so a server that appends one gets the right line (or none). The line is real text, read with the message.

The date divider is a date between two rules, in every register.

## The composer

Put a form after the list, inside the element. `renderComposer()` writes it (`renderThread(items, { composer: { action: '/say' } })` includes it):

```html
<form class="sg-chat-composer" action="/say" method="post" enctype="multipart/form-data" aria-label="Write a message">
  <div class="sg-chat-composer-row">
    <label class="sg-chat-sr" for="say">Write a message</label>
    <input id="say" name="message" type="text" autocomplete="off" enterkeyhint="send" placeholder="Write a message">
    <button type="submit">Send</button>
  </div>
  <div class="sg-chat-ways">
    <label class="sg-chat-way"><input type="file" name="photo" accept="image/*"><span class="sg-chat-way-text">Add a photo</span></label>
    <label class="sg-chat-way"><input type="file" name="voice" accept="audio/*" capture><span class="sg-chat-way-text">Add a voice note</span></label>
  </div>
</form>
```

Three input options, each a native control 48 px tall. **Type** is a text input and Send. **Photo** (labelled "Add a photo" by default) is a file input for images: mobile browsers offer camera or photo library (omitting `capture` so existing photos stay selectable). **Voice note** (labelled "Add a voice note" by default) is an audio file input with `capture`: phones supporting it open the recorder while desktops open a file picker (the attribute acts as a browser hint). Selected filenames appear inside the label. With JS disabled, the composer functions as a standard multipart form without filename preview. Photo and voice inputs are optional (`photo: false`, `voice: false`), and all button/label copy is configurable (`label`, `send`, `photo`, `voice`).

### Keeping your place through an htmx swap

The composer is ordinary markup, so [`@susegad/htmx`](../../htmx/htmx.docs.md) carries the person's place over when a swap rebuilds the thread. Give the text input an `id` (the default is `sg-chat-say`). A server that sends the whole thread back with a new message in it:

- keeps focus in the input, the words typed so far and the caret (the check types "two rooms", puts the caret at 2 to 4, swaps in a new note, and finds all three where they were; typing carries on from there);
- keeps the very same input when the server only appends to the list (`hx-target` the `<ol>`, `hx-swap="beforeend"`), because the form is not touched.

`data-sg-morph="reset"` on the `<sg-chat-thread>` asks for the opposite, a fresh form with nothing carried over, which is right after a message has been sent. The htmx adapter does not carry file inputs over (`htmx.client.js`, the carry step skips `type="file"`), so a photo or voice note chosen before a whole-thread swap is dropped.

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `label` | the list's name, if the `<ol>` has none | "Conversation" |
| `register` | `quiet`, `warm`, `playful` | inherited |

On each `<li>`: `variant="note"`, `signed`, `grave` and `channel`, as above.

A server can append messages (htmx `hx-swap="beforeend"` on the `<ol>`); runs, bubbles and bounces follow.

## Registers

| | Look | Motion |
|---|---|---|
| quiet | a ruled transcript: speaker in small capitals, words, time | none |
| warm | hand-inked bubbles on paper, a tail on the first of a run | none |
| playful | bright bubbles, mine in the accent colour | a small bounce as each message comes into view, once |

| | A reply's quote | A reaction |
|---|---|---|
| quiet | an indented quote with a ruled edge | a small chip under the words |
| warm | a snippet in a pencil bracket, the name in the hand | a chip on the bubble's lower edge, on the speaker's side |
| playful | a tinted inset with a bar in the accent colour | the same chip |

A quote shows two lines of the earlier message; all of it is read aloud. A bubble with a reaction keeps room under it so the chip never sits on the next message.

| | A note | The composer |
|---|---|---|
| quiet | plain paper, a rule in the strong rule colour | hairline boxes, a square-cornered text box and three buttons; a press settles by a pixel |
| warm | ruled lines under the words, a rule in the soft ink | the same, with the pencil's ink on the borders; a press shades the pencil |
| playful | ruled lines, the rule in the accent colour, a dot before the signature | a pill-shaped text box and Send; a press gives (scale 0.97) |

Reduced motion removes the bounce and keeps colour feedback on press without scale movement. When JavaScript is disabled, renders the quiet transcript with paper notes and standard form submission.

## Core exports

`redact(text, { phones, emails, names, labels })`, `redactHtml()`, `redactPlain()`, `renderThread(items, { label, redact, register, composer })`, `renderComposer(opts)`, `channelShown(items)`, `noteSignature(signed)`, `runs()`, `clockOf()`, `dayOf()`, `leakIn()`, `bubbleOutline()`, `arrival()`, `STRINGS`.

The phone pattern takes a leading + with 8 to 15 digits, or 10 to 15 digits without one, so dates, times, prices and order numbers stay.

## Accessibility

- Every message names its sender in the DOM; a repeated name is hidden from the eye only.
- Redaction markers say what was removed.
- Contrast for the playful bubbles (text and soft text on the highlighter, on-accent on accent) is tested for every palette and theme. The note's inks (text, soft and faint text on paper) are tested the same way, and the check reads every ink of the notes, the channel lines and the composer in the page, on paper and on dark, in all three registers (4.5:1 for text, 3:1 for the edges of the controls), including the words over the ruled lines.
- The signature, the source and the channel line are text. A note's rule is decoration: nothing depends on seeing it, and `grave` is carried by the same words as any other note.
- The composer is native: a text input with a label and Send, and two file inputs inside labels. Tab walks them in order, each shows a focus ring, and each is 48 px tall.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | CSS delivery ticks pair with visually hidden `"Sent"`, `"Delivered"`, or `"Read"` text inside `.sg-chat-time` (`packages/components/chat-thread/chat-thread.js`, `renderThread` in `chat-thread.core.js`; verified in `chat-thread.check.mjs`). Reactions use `role="img"` with accessible labels (for example `"Reacted with thumbs up"`), ensuring the emoji symbol itself is not read aloud separately. |
| 1.3.1 Info and relationships | Meets | Paper notes sit as list items containing signature, source, and per-change channel lines (`chat-thread.check.mjs`). Threads render as a named `<ol>` of `<li>` messages with `<time datetime>`, `<blockquote>` replies prefixed with visually hidden `"Replying to:"`, explicit sender names, and hidden delivery status text. |
| 1.4.1 Use of color | Meets | Notes are distinguished from chat bubbles by block structure, border rule, signature, and source; `grave` notes use a wider, darker border without lined rules (`chat-thread.check.mjs`). `read` vs `delivered` ticks differ by cutout chip shape as well as colour and text (`83%` ink-mask difference across all registers). Senders, replies, reactions, and redactions never rely on colour alone. |
| 1.4.3 Contrast (minimum) | Meets | `chat-thread.check.mjs`: "AA on paper" and "AA on dark" read 81 inks in the page each (the note's words over its ruled lines, name, time, source, signature and channel line; the bubbles' channel lines; the composer's typed text, placeholder and button words), all three registers, lowest 4.6:1. A planted pencil-grey signature turns it red (`--break=contrast`). `packages/components/chat-thread/chat-thread.test.js`: "AA: <palette> <theme>: playful bubble text reads at 4.5:1" for every palette, light and dark. `chat-thread.check.mjs`: "axe, light, all three registers: 0 violations", the same in dark, and with JavaScript off. Quiet and warm text is `--sg-text` and `--sg-text-soft`, tested in `packages/tokens/tokens.test.js`. |
| 1.4.4 Resize text | Meets with author's part | `chat-thread.check.mjs`: "200% text at 320 px: the notes and the composer do not scroll sideways, clip their words or leave their thread" (it failed first: the composer's ways were 343 px wide in a 287 px thread, and a note's source overflowed by 3 px; both fixed in `chat-thread.css`). Manual test, 2026-10-07, for the messages: the demo with the root font size at 200 percent in three registers (1280 px wide), no sideways scroll, and every message in full except one thing: a quoted reply shows two lines of the quoted text and hides the rest (`-webkit-line-clamp: 2` on `.sg-chat-reply-text` in `packages/components/chat-thread/chat-thread.css`; at 320 px the demo's quote is cut from three lines to two). The quote is a preview of a message that is itself in the thread, and the full text stays in the accessibility tree, so the author keeps the quoted message on the page. |
| 1.4.10 Reflow | Meets | `chat-thread.check.mjs`: "at 390 px every note and every part of the composer stays inside its thread", "at 390 px the page with notes and the composer does not scroll sideways", "at 390 px the page does not scroll sideways", and "at <width> px no reaction overlaps another message, its time, its words or its reply". Manual test at 320 CSS px, three registers, 2026-10-07: no sideways scroll and no element past the viewport. |
| 1.4.11 Non-text contrast | Meets | The edges of the text box and of the three buttons are read in the same clause (3:1 against what is behind them, lowest 3.66:1). The reply rule and the reaction chip border are `--sg-rule-strong`, and the focus ring is `--sg-focus`, both tested 3:1 or more on every surface for every palette and theme in `packages/tokens/tokens.test.js`. The playful bubble text is tested in `chat-thread.test.js` (see 1.4.3). The delivery ticks are redundant with their words (1.1.1) and are drawn in the text colour, so they are not the only way to get the information. |
| 1.4.12 Text spacing | Meets | `chat-thread.check.mjs`: "the WCAG text-spacing values at 390 px: the notes and the composer do not scroll sideways, clip their words or leave their thread". Manual test, 2026-10-07, for the messages: the WCAG text-spacing values (line height 1.5, letter 0.12em, word 0.16em, paragraph spacing 2em) injected on the demo in three registers, no clipped or overlapping text and no reaction over a message (throwaway Playwright script). No check in the repository asserts it yet. |
| 1.3.5 Identify input purpose | Not applicable | The composer's text box takes a message, which is not one of the personal-data purposes in the list of input purposes. It carries `autocomplete="off"` so a browser does not offer an address or a name there (`renderComposer` in `chat-thread.core.js`). |
| 2.1.1 Keyboard | Meets | The composer is a text input, a submit button and two file inputs, all native, so Enter, Space and Tab work without script. `chat-thread.check.mjs`: "the keyboard walks the composer in order: the text, Send, Photo, Voice note". The thread itself has nothing to operate. |
| 2.1.2 No keyboard trap | Meets | Nothing in the thread or the composer captures a key (`chat-thread.js` and its skins add no key handler). In `chat-thread.check.mjs` the same walk runs from the text box to the last way in with Tab alone. |
| 2.4.3 Focus order | Meets | The order is the order on the page: text, Send, Add a photo, Add a voice note (`chat-thread.check.mjs`, the keyboard clause above). After an htmx swap that rebuilds the thread, focus returns to the same input: "a swap that brings a new note keeps focus in the composer, the words typed and the caret where it was (2 to 4)". |
| 2.4.7 Focus visible | Meets | `sg-chat-thread .sg-chat-composer :is(input[type="text"], button):focus-visible` and the label of a file input (`.sg-chat-way:has(> input:focus-visible)`) draw a 2 px `--sg-focus` outline. `chat-thread.check.mjs`: "each of the four shows a focus ring when the keyboard is on it" reads the computed outline of each, and `node tools/touch.check.mjs --only chat-thread` presses and tabs each control in all three registers. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | Nothing in the thread covers a control (no sticky or fixed part in `chat-thread.css`). A page that docks a bar over the composer owns keeping the focused control visible. |
| 2.5.3 Label in name | Meets | The text box's visible hint, its label and its accessible name are one string, "Write a message"; Send, "Add a photo" and "Add a voice note" are labelled by their own visible words. `chat-thread.check.mjs`: "the composer offers three ways in, each a native control with a name". A chosen file's name is added inside the label, after the visible words. |
| 2.5.8 Target size (minimum) | Meets | Every control is at least 48 by 48 CSS px (`--sg-chat-target` in `chat-thread.css`). `chat-thread.check.mjs`: "every part of the composer is at least 48 px tall and wide enough to press", at 1100 and 390 px, and with JavaScript off. A planted 24 px target turns it red. |
| 3.2.2 On input | Meets | Choosing a file or typing changes nothing but the file's name beside the choice (`chat-thread.js`, the `change` handler: `chat-thread.check.mjs` "a chosen photo shows its file name inside its own label"). A message is sent only when the person presses Send or Enter. |
| 3.3.1 Error identification | Not applicable | The composer validates nothing: a message may be sent empty or not, as the server decides. A server that refuses one says so in its own words, in the page it sends back. |
| 3.3.2 Labels or instructions | Meets | The text box has a label (visually hidden, with the same words as its hint) and each way in has its words. `chat-thread.check.mjs`: "the composer offers three ways in, each a native control with a name". |
| 4.1.2 Name, role, value | Meets | A list named by `label`, list items, a `role="img"` reaction with its words, and a form of native controls each with a name (the form is labelled "Write a message"). `chat-thread.check.mjs`: axe with 0 violations in light and dark, in each register (the demo holds the notes and the composer), and with JavaScript off. |

**The page author owns:**

- The messages, names and times, in the language of the page, and `lang` on a message in another language (3.1.2).
- Redaction: removing names and numbers before the HTML is written (`renderThread`), never in the browser.
- What a note says and what its source is: a note is only as honest as its `signed` and its `slot="source"`.
- Where the form posts, what the server answers, and that a sent message clears the box (`data-sg-morph="reset"`).
- Keeping a docked bar from covering the composer (2.4.11).
- Keeping the quoted message on the page, since a reply quote shows only two lines of it.
- The colours the page sets behind the thread, if it overrides the tokens.
