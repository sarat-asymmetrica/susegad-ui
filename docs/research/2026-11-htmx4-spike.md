# Spike: does htmx 4 keep Susegad elements alive?

*6 November 2026, GOAL-HTMX rung 1a. Run on htmx 4.0.1 (npm dist-tag `next`, published 1 November 2026; `latest` is still 2.0.11) with the real components, in Chromium. Everything below was measured by `packages/htmx/spike/spike.mjs` (the page it drives is `spike.html`, with a stand-in `fetch` that answers `/api/*` the way a Worker would). Re-run it with `node packages/htmx/spike/spike.mjs`; the output is the evidence quoted here.*

## The short answer

No, not through a plain morph, and for one reason. Every light-DOM Susegad piece enhances its own children and attributes when it connects, and a morph compares the live page with the server's plain markup, so it removes what the piece added. The host element is matched by its `id` and stays connected, so the piece never enhances itself again. What survives is whatever happens to be an attribute or a node the server also sends. The shadow-DOM piece (`<sg-scene>`) is the exception and survives untouched.

htmx 4's own tools fix this only by freezing: `hx-morph-skip-children` keeps a piece's chrome and its content stops updating, and `hx-morph-skip` has to be on the live element already. The adapter in `packages/htmx/` does what neither can: it leaves a piece alone when the server's markup for it did not change, writes only the difference when it did, and rebuilds it with the person's place carried over when its structure changed.

## What a piece does to its own DOM

From `spike.html` after the pieces upgrade (warm register; `dump.mjs`):

| Piece | What the server sent | What is in the page after the piece connects |
|---|---|---|
| `<sg-tabs>` | a `nav > ul > li > a` list and plain `section`s | `role="tablist"` on the `ul`, `role="tab"`, `aria-selected`, `tabindex`, `aria-controls` on each link, `role="tabpanel"`, `hidden`, `tabindex` and an inline `view-transition-name` on the panels, and a `span.sg-tabs-underline` added to the `ul` |
| `<sg-dialog>` | a `<dialog>` holding a heading, text and a form | the dialog's children moved into a new `div.sg-dialog-card`, a `div.sg-dialog-scrim` added, `aria-labelledby` set to a generated id |
| `<sg-field>` | a label and an input | `data-kind`, `data-filled`, an `svg.sg-field-ink` added, and in some fields a count and a live region |
| `<sg-progress>` | `<progress value max>` | a `span.sg-progress__head` (label and value) and an `svg.sg-progress__art` added before it, a class and `aria-labelledby` on the native `<progress>` |
| `<sg-data-table>` | a `<table>` | the table wrapped in `div.sg-table-wrap` (`role="region"`, `tabindex`), every sortable `<th>` text wrapped in a `<button>`, money cells rewritten from `data-money` (`1000` becomes `₹1,000`), an `svg.sg-table-ink` added |
| `<sg-scene>` | `name`, `progress`, and slotted words | nothing in the light DOM: the drawing lives in a shadow root |

## 1a items, one line each

**1. `innerMorph` and `outerMorph` on a page with tabs, a dialog, a field, a progress, a table row and a scene: what survives.** Identical results for both styles. The server re-sent every piece unchanged and only the neighbours changed (`Q1.*`). Element identity survives for every host (matched by `id`), and for the field's input and the dialog's textarea. Lost, in the same morph: the tabs' roles, `aria-selected`, `hidden` panels and underline (3 panels shown, none selected, no `tablist`); the dialog's card, scrim and `aria-labelledby`; the field's ruled line and `data-kind`; the progress's head, drawing and native class; the table's wrapper, its two sort buttons, its `₹` formatting, and the `<table>` element itself (a new one, identity `12` to `null`). The scene kept its identity, its drawing and its words.

**2. An open dialog.** It closes. With the dialog open and modal and a textarea holding "two rooms for four" with the caret at 4 to 9, one morph left `dialog.open: true -> false`, `focus: msg -> body`, `caret: [4,9] -> null`. The dialog's children were rearranged to match the server's flat markup, which removes the node that holds focus.

**3. Focus and caret in a field.** They survive on their own: the input is matched by `id` and is never moved (`focus: who`, caret `[2,4]` before and after). The field's ruled line did not survive. This is the one thing a morph gets right by accident.

**4. A running animation.** It stops. An indeterminate `<sg-progress>` breathes with 13 Web Animations on its dots (13 running). After a morph, 0: the drawing they ran on was removed.

**5. `<hx-partial hx-target hx-swap>` updating several pieces from one response.** It works as documented. Five partials in one response (a count, a progress value, panel words, a scene attribute, table rows) all applied, with the main swap set to `none` (`Q3`). Side effect: a partial that `outerMorph`s a native `<progress>` strips its class and `aria-labelledby` (`progress.nativeClass: "sg-progress__native" -> ""`), because the native element's added class is not in the server's markup.

**6. A POST that returns `text/event-stream`, with `<hx-partial>`s in each event.** It works, through the `hx-sse` extension (`dist/ext/hx-sse.js`), not in htmx's core: the core has no event-stream handling of its own. Three events produced three `htmx:after:swap`s and one `htmx:sse:close` (`Q4`). The extension adds `text/event-stream` to `Accept`, so the server can tell. An unnamed event is swapped; a named event is dispatched on the page as a DOM event instead.

**7. Attribute-only updates: the server changes `value` on the progress.** In place, with a plain `setAttribute`, the piece animates its own change: the drawn line's offset runs 60, 59.6, 57.9, 54.3, 51.3, 42.9, 32.9, 28.6, 21.8, 17.2, 15.6, 13.1 (the first twelve distinct values the script prints) over tens of frames (32 in the run quoted here; the count moves with the machine), with one Web Animation started by the skin (`Q2`, motion allowed). Under reduced motion the same change goes from 60 to 10 with 0 animations started. Through a morph the change arrives but nothing is drawn: the script prints `animationsStarted: 1` for the morph, because the piece called `animate()` once on the line it had captured, and the morph then removed that line, so the only offset it can read afterwards is `NaN` (`60 NaN` under reduced motion). The animation is started on a line that no longer exists. The value is an attribute of the native `<progress>` inside the piece, not of `<sg-progress>`, and the host's observed attributes are only `register` and `label` (from `custom-elements.json`). The charter's "swap an attribute and the piece responds" holds for `<sg-scene>` (`progress` 0.5 to 0.9 through a morph: same element, drawing intact), and for `<sg-progress>` it holds one level down.

**8. Explicit inheritance.** `implicitInheritance` is `false`; a parent's `hx-target` does not reach a child (`kidTargetAttrValue: null`). Nothing in a Susegad piece relies on inheritance, and the adapter adds no `:inherited` default.

**9. The 60 s default timeout.** `defaultTimeout: 60000`, applied as an abort at request start. With the timeout shortened to 300 ms (`Q5b`), a normal response that took 700 ms was aborted (`htmx:error` with `AbortError`, the target unchanged), and an event stream that ran for 800 ms was not: the `hx-sse` extension clears the timer, and all three events arrived. A server that streams without the extension, or answers slowly, meets the limit.

**10. The 4xx and 5xx swap default.** `noSwap` is `[204, 304]`, so everything else swaps. A 422 swapped its body, a 500 swapped its body, a 204 did not (`statusSwaps`). `hx-status:422="swap:none"` on the source element stopped a 422 swapping, and `hx-status:4xx="target:#strip"` retargeted it. This bites a form: a validation answer replaces its target, which is usually what is wanted, but an error page does too.

**11. The new event names.** One request's lifecycle, in order: `htmx:config:request`, `htmx:before:request`, `htmx:before:response`, `htmx:after:request`, `htmx:before:swap`, `htmx:before:settle`, `htmx:after:settle`, `htmx:after:swap`, `htmx:finally:request`. Errors are `htmx:response:error` and `htmx:error`. An extension's method name is the event name with every `:` as `_`, and returning `false` cancels (`htmx_before_morph_node`, `htmx_before_morph_attr`).

## The hooks the adapter uses

Read from the 4.0.1 source and confirmed in the page:

- `htmx:before:morph:node` (old node, `{ oldNode, newNode }`): returning `false` skips that node and its subtree. Called after the `hx-morph-skip` check and before attributes are copied.
- `htmx:before:morph:attr` (old node, `{ attrName, newValue }`): returning `false` leaves that attribute alone. `newValue` is `null` for a removal.
- `htmx:before:swap` (`{ ctx, tasks }`): `tasks` is the list of swaps about to run, each with its `fragment`, `target` and `swapSpec`. The fragments are in an inert document, so nothing in them has been upgraded yet.
- `htmx:after:swap`: after every task has run, once per swap and once per streamed event.
- There is no hook for a node the morph removes. A piece's added children cannot be protected one by one; the unit that can be decided is the piece.

## Other things that bite

- **Placeholders.** When a new piece contains an `id` that also exists in the page, htmx creates an empty element of the same tag, inserts it, and fills it afterwards (`#morphChildren`, the `idMap` branch). A custom element created that way connects empty. The adapter's decision for a matched pair avoids it; a piece added by an unmatched insert is inserted whole.
- **Classes.** htmx adds `htmx-added` to swapped content and `htmx-request` to the source, and removes them afterwards, leaving `class=""` on the element. Harmless to a piece.
- **`hx-morph-skip` timing.** It is checked on the old node before attributes are copied, so putting it in the server's markup does nothing the first time. `hx-morph-skip-children` is checked after attributes are copied, so it works from the same response. Measured: `hx-morph-skip-children` on all five pieces kept their chrome and froze their content (the table stayed at 3 rows, the progress at 0.4), but `data-kind` on the field was still removed because host attributes sync. `hx-preserve` froze them the same way.
- **Whitespace.** Layout whitespace between elements differs between a full page and a fragment, so the adapter leaves whitespace-only text out of what it compares.

## What the adapter does about it

Per matched piece, one decision from the difference between the markup the server last sent (recorded before the piece enhances itself) and the markup in this response: skip, patch, renew, or native for the shadow piece. Inside any morph, an attribute the server has not changed is not the morph's to touch. The measured result with the adapter on, and the same page with it off, is `packages/htmx/htmx.check.mjs` and `htmx.check.mjs --break`.

## Not measured

Firefox. Assistive technology. A real network (the stand-in `fetch` answers instantly, so ordering between overlapping requests is htmx's own, untested here). Pieces beyond tabs, dialog, field, progress, data-table and scene: the adapter's rules are general, but only these six have been run.
