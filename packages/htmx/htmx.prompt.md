# Server-driven pages with htmx 4

*A server draws a page from Susegad pieces, htmx 4 swaps parts of it and streams updates, and the person using it never sees that it is server-driven: focus stays, open things stay open, nothing jumps.*

```html
<script src="htmx.min.js"></script>
<script type="module">
  import { install } from './susegad/htmx/htmx.client.js';
  install(window.htmx, { manifest });       // before any piece is defined
  await import('./susegad/components/tabs/tabs.js');
</script>
<button hx-get="/refresh" hx-target="#app" hx-swap="innerMorph">Refresh</button>
<div id="app">…</div>
```

## The prompt

Make a server-driven page out of Susegad pieces with htmx 4, where a morph never costs a piece its place. Write the server side first, as pure functions with no DOM and no module-scope work, so they run in Node and in a Cloudflare Worker: a function that builds one `sg-*` element from data (a tag that is not `sg-*` is refused, an attribute name that could change the markup is refused, an attribute starting with `on` is refused, so is every `hx-on` spelling, a `js:` or `javascript:` value on an `hx-*` attribute and a `[filter]` in `hx-trigger`, because htmx runs those as script, every value and every piece of text is escaped (each plain item of an array too, and `false` prints nothing), and markup built by these functions is marked safe so it is never escaped twice), a function that wraps markup in an `<hx-partial hx-target hx-swap>` envelope after checking the swap style, and a function that writes one server-sent event, splitting every line break in the data into its own `data:` line and refusing a line break in the event name or id. Then write the client as one htmx 4 extension, registered with `htmx.registerExtension`, that loads before the pieces. For each piece it remembers the markup the server last sent, recorded before the piece enhances itself. In a morph it compares that with the new markup: nothing changed, so leave the piece alone; same structure with new words or values, so write only the difference into the nodes that hold it; a changed structure, or the server asking with `data-sg-morph="renew"`, so rebuild the piece from the server's markup and carry over focus, the caret, typed text, an open dialog and the chosen tab, unless the server says `data-sg-morph="reset"` (a form that was just submitted), which rebuilds the piece and carries nothing over. A piece with a shadow root goes to htmx's own morph. Inside every morph, an attribute the server has not changed is left as the page holds it, so roles, aria state, classes and styles the piece set for itself survive. Mark the region being replaced `aria-busy` while a request waits, clear it when the swap lands or the response turns into a stream, and never write a value into a measured indicator: a determinate progress moves only when the server sends a new value. Keep the decisions in a pure core that Node can test, driven by the custom-elements manifest and not by a list written by hand, and prove it by breaking each rule on purpose and watching a test go red.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| remembers the markup the server last sent … before the piece enhances itself | baseline, recorded at define time | `customElements.define` is observed, never replaced. Just before a piece's tag is defined, the elements already in the page are described (tags, attributes, text, in order) and kept per node. A swap's fragments are described before they are inserted. |
| leave the piece alone | skip | `htmx:before:morph:node` returns false for the piece, so htmx neither compares nor touches it. Its focus, open state and animations never notice the swap. |
| write only the difference into the nodes that hold it | patch | Both descriptions have the same skeleton, so node *i* of the baseline is the node the server means. Changed attributes are set, dropped ones removed, changed text written. The piece's own additions are not in the difference. |
| rebuild the piece … and carry over | renew | The server's markup is cloned, described, swapped in once the morph is done, and enhanced by connecting. Focus and caret by `id` or position, typed text for a field whose server value did not change, `show()` for an open dialog, `select()` for a tab list. |
| an attribute the server has not changed is left as the page holds it | attribute verdict | `htmx:before:morph:attr` returns false when the value the server last sent equals the value it sends now. A changed value is set, a dropped one is removed. |
| a piece with a shadow root | native | The manifest gives slots or parts to shadow-DOM pieces only, so the core reads the treatment from `custom-elements.json`. |
| mark the region being replaced `aria-busy` … never for the life of a stream | honest waiting | `aria-busy` on the target in `htmx:before:request`, cleared on the swap, on `finally`, or on a response whose type is `text/event-stream`. |
| a determinate progress moves only when the server sends a new value | honest motion | The adapter writes no value to any indicator. A determinate `sg-progress` used as an `hx-indicator` gets one console warning. |
| splitting every line break into its own `data:` line | event framing | A newline in markup would otherwise end the event early or start a field. |

## Accessibility

- Focus and the caret survive a swap that changes a piece's neighbours, and come back after a piece is rebuilt.
- A dialog that was open and modal is open and modal again, so Escape and the focus trap still work.
- Roles and names that a piece adds for assistive technology are not stripped by a morph.
- A region says it is busy while a request waits, and stops saying it when the answer arrives.
- Reduced motion is the piece's own: a progress value jumps, no motion is added by a request.

## Credit

htmx is by Big Sky Software and its contributors (Zero-Clause BSD). Its morph follows the idiomorph algorithm; nothing is ported from it here.
