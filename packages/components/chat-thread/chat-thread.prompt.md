# Chat thread

*A conversation shown as text instead of a screenshot: a client's messages on a case study, a support transcript, what guests asked before they booked.*

A screenshot of a chat is a picture of words: a screen reader can't read it, it can't be searched, and the phone numbers in it are there for anyone to zoom into. This is the same conversation as a list.

```html
<link rel="stylesheet" href="susegad/components/chat-thread/chat-thread.css">
<script type="module" src="susegad/components/chat-thread/chat-thread.js"></script>

<sg-chat-thread>
  <ol aria-label="A conversation with Aldona Organics">
    <li class="sg-chat-day"><time datetime="2026-03-04">4 March 2026</time></li>
    <li data-from="them"><span class="sg-chat-who">Maya, Aldona Organics</span>
      <p class="sg-chat-text">Can we move the shoot to Friday?</p>
      <time class="sg-chat-time" datetime="2026-03-04T10:12">10:12</time></li>
    <li data-from="me" data-status="read"><span class="sg-chat-who">Studio</span>
      <p class="sg-chat-text">Friday works.</p>
      <time class="sg-chat-time" datetime="2026-03-04T10:31">10:31</time></li>
  </ol>
</sg-chat-thread>
```

## The prompt

Make a web component that shows a chat conversation as real text. The markup is an ordered list with a name; each message is a list item with the sender, the words and a `<time>`, and a date divider is a list item holding a date. Without JavaScript it must read as a ruled transcript. Take phone numbers, emails and names out before the HTML exists, in a pure function a build step calls, and put a visible marker in their place that says what was removed, so the original text is never in the page. Give it three registers. Quiet: a court record, every message on its own row, the speaker in small capitals, the time at the end, hairline rules between rows; on a narrow screen the speaker and time share a line above the words. Warm: speech on paper, each message in a hand-inked bubble with a small tail on the speaker's side, drawn twice like a nib going round, fitted to the message's measured size. Playful: bright bubbles, mine in the accent colour, theirs in the highlighter, and each one bounces a little as it scrolls into view, once, never under reduced motion. In a run of messages from one person, hide the repeated name from the eye only. Show sent, delivered and read ticks, and also say the status in words inside the `<time>` (visually hidden "Sent", "Delivered", "Read"); a read tick is a different shape from a delivered one, a solid chip with the ticks cut out, so colour is never the only difference. A reply quotes the earlier message inside its bubble as a blockquote that begins with visually hidden words, "Replying to:", then who said it and two lines of what they said: in quiet an indented quote with a ruled edge, in warm a snippet in a pencil bracket, in playful a tinted inset with an accent bar. A reaction is one emoji in a small chip, `role="img"` with a label such as "Reacted with a heart" and the emoji itself hidden, so it is read once as words; in quiet it sits under the words, in warm and playful on the bubble's lower edge on the speaker's side, with room kept under the bubble so it never covers the next message. One party's messages can be notes on paper, set with `variant="note"` on the item: a hairline round a block of paper with no radius, no shadow and no motion in any register, a rule down its left edge (3 px), the source in a `slot="source"` child small beneath a hairline, the time at the foot on the left and the signature at the foot on the right in italic, as real text from `signed` (a signature that says nothing a person could read becomes "(AI)", by the hand piece's own rule, and a note with no `signed` has none); the other party keeps plain messages. Warm lays notebook ruled lines under the words only, one rule to each line of text; playful draws the rule in the accent colour and puts a small dot before the signature; a `grave` note has a darker, wider rule and none of that ornament. A message can carry `channel`; write one quiet line above it, "Via WhatsApp", only where the channel changes from the previous message that has one (a message with no channel, and a day divider, never reset it; capitals and spacing are not a change), decided in a pure function and again by the element whenever messages are added. A date divider is a date between two rules. After the list, a form offers three ways in, each native and 48 px tall: a text input (visually hidden label, the same words as its hint, `autocomplete="off"`) with Send, a file input for a photo (`accept="image/*"`, no `capture`, so a taken photo can be chosen) and a file input for a voice note (`accept="audio/*" capture`); a chosen file's name shows in its label; it is an ordinary multipart form with no script. Give its controls an id or a name so that an htmx swap which rebuilds the thread carries the person's focus, caret and typed words over to it, and prove that with a real swap and with a server that asks for a reset.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| an ordered list with a name | native first | `<ol aria-label>`; the element names it from `label` (or "Conversation") when the markup doesn't. |
| before the HTML exists | build-time redaction | `redact()`, `redactHtml()` and `renderThread()` in `chat-thread.core.js` return runs where a redacted run keeps only its kind. The original characters are dropped in Node, so no CSS or script can reveal them. `leakIn()` warns in the browser if a marker still holds digits, an @ or a sentence. |
| a court record | CSS grid | Three columns (speaker, words, time) with a hairline under each row; a container query folds it to two at 30rem. |
| hand-inked bubble … fitted to the measured size | noise, SVG | `bubbleOutline(w, h, seed, { side, tail })` resamples a rounded rectangle with a tail every 5 px and pushes each point out by seeded Perlin noise; two passes, the second fainter. A ResizeObserver redraws only when a bubble's size changes. |
| bounces a little … once | Web Animations, IntersectionObserver | `arrival(motion, order, from)` returns keyframes (transform and opacity only) at full motion, null otherwise. Each message animates the first time it is 20% in view; a batch is staggered and capped. |
| hide the repeated name from the eye only | visually hidden | `runs()` marks the second message of a run `data-run="continue"`; warm and playful clip its name to 1 px, so it is still read aloud. |
| begins with visually hidden words, "Replying to:" | a named quote | `blockquote.sg-chat-reply` with a clipped `.sg-chat-sr` span; the element adds it if the markup didn't. The check reads Chromium's accessibility tree and finds "Replying to: Maya, Aldona Organics Can we move…". |
| read once as words | role="img" | `reactionLabel(emoji)`; the emoji sits in an `aria-hidden` span, because Chromium exposes an image's text children. The check counts one "Reacted with a heart" and no emoji text. |
| never covers the next message | layout | `li:has(> .sg-chat-reaction) { margin-bottom }`; the check compares the chip's box with every other message and its own words, time and quote at 1280 and 390 px. |
| a note on paper | native element, CSS | `li[variant="note"]`: a flex-wrap box whose children are 100% wide in order, the source `order: 1` under its hairline, the time and the signature `order: 2` on one row with `margin-inline-start: auto` pushing the signature to the right. `border-radius: 0; box-shadow: none` in one rule for every register. The check measures the corners, the rule, the signature's distance from the right edge and its position under the words and the source. |
| signed … from `signed` | hand's own rule | `noteSignature()` calls `signatureFor()` from `hand.core.js`; the element writes `.sg-chat-signed` from the attribute if the markup has none. |
| ruled lines under the words | CSS gradient, `lh` unit | `repeating-linear-gradient` on `.sg-chat-text` only, `1lh - 1px` of nothing and a 1 px line, so one rule falls under each line of text. A grave note's selector excludes it. |
| only where the channel changes | pure function | `channelShown(items)` returns one boolean per item; the element maps the list's `channel` attributes through it and adds or removes `.sg-chat-channel` each time messages change. |
| three ways in | native controls | a text input and Send, and two `<label>`s each holding a file input stretched over the label, so a press lands on the real control and Tab reaches it. `renderComposer()` writes the form. |
| keeps focus through a swap | the htmx adapter | the form is ordinary markup in the thread; the adapter rebuilds the thread and carries over focus by `id`, the caret and the typed words. The check swaps a thread with a new note in and finds focus, caret and words where they were, then asks for `data-sg-morph="reset"` and finds them gone. |
| ticks, said in words too | CSS mask, two mask layers | `data-status="sent|delivered|read"` draws a tick on an empty `::after`; a visually hidden word inside `.sg-chat-time` says it. Read is the chip layer minus the tick layer (`mask-composite: subtract`), so it differs from delivered by shape. |

## Accessibility

- A named ordered list; every message carries its sender's name in the DOM.
- Redaction markers are text ("number removed"), so everyone learns the same thing.
- Nothing in the thread is focusable except the builder's own links.
- The bounce runs only at full motion (playful, no reduced motion) and never hides a message before it arrives.
- Forced colours: bubbles get a system-colour border; ticks and redaction bars stay visible.
