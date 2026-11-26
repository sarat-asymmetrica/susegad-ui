# Server-driven pages with htmx 4

An adapter that lets a server render a Susegad page and htmx 4 update it incrementally without stripping component enhancements or state. Status: experimental.

Susegad components enhance their own light DOM on connect: `<sg-tabs>` adds ARIA roles and hides inactive panels, `<sg-dialog>` wraps its content in a scrim and card, and `<sg-progress>` adds a cap and canvas drawing. Because the server only sends plain markup, an unassisted htmx 4 morph compares the live DOM against that plain markup and strips the enhancements while the element remains connected and does not re-upgrade. The adapter bridges this gap without modifying components or duplicating their logic.

## What you load

htmx is a peer dependency. Load htmx 4 (published under npm's `next` tag as `htmx.org@4`), the `hx-sse` extension if using SSE streams, and the adapter before any component is defined:

```html
<script src="/vendor/htmx.min.js"></script>
<script src="/vendor/hx-sse.min.js"></script>
<script type="module">
  import { install } from './susegad/htmx/htmx.client.js';
  const manifest = await fetch('/custom-elements.json').then(r => r.json());
  install(window.htmx, { manifest });
  await import('./susegad/components/tabs/tabs.js'); // pieces only after install()
</script>
```

Calling `install()` a second time on the same `htmx` instance (for example, during hot reload) returns the first installation without registering duplicate hooks. Load order matters: `install()` wraps `customElements.define` so it can snapshot the server's markup for each component before enhancement runs. Any component defined before `install()` is rebuilt from the server's markup on its first morph and logs a single console warning; this works correctly, though it resets element state on that first swap.

`manifest` is `custom-elements.json`, generated from the library registry and sources. It tells the adapter which components use shadow DOM. Without it, every component receives the `patch` treatment, which works for all components except `<sg-scene>`.

## How components are morphed

For every component matched during an htmx morph, the adapter compares the last server-sent markup (the baseline) against the incoming response and selects one of four strategies. Each selection dispatches an `sg-htmx-decision` event on the element with `detail.action` and `detail.reason`.

| Treatment | When | What happens |
|---|---|---|
| skip | the server markup for the component did not change | the component is untouched: focus, open dialogs, running animations, and the active tab stay intact |
| patch | the DOM structure matches, with updated text or attributes | only changed text or attributes are written to their target nodes; component-added nodes remain intact |
| renew | the structure changed, a target node was rebuilt by the component, or the server requested it (`renew` or `reset`) | the component is replaced with the incoming markup and re-enhances; focus, caret position, user input, open dialogs, and the active tab are preserved unless `reset` is set |
| native | the component has a shadow root (`<sg-scene>`) | htmx morphs slotted light DOM normally, while host attributes are guarded with the same baseline diff |

During any morph, attributes unchanged by the server since the previous response remain as currently set on the live element. This preserves component-managed `role`, `aria-selected`, `hidden`, `class`, and `style` attributes while allowing updated server values (such as `value` on a native `<progress>`) to arrive and trigger component animations.

Two swap styles are intercepted because native htmx swaps would strip enhancements: `innerMorph` or `innerHTML` targeting a component directly (`hx-target="#tabs"`) is treated as updating that component's inner markup (patched if the structure matches, rebuilt otherwise).

The server can control strategy per component using `data-sg-morph`:

- `data-sg-morph="keep"` leaves the component untouched regardless of other changes.
- `data-sg-morph="renew"` always rebuilds the component. Use this when changing attributes or markup that a component reads only on connect, such as `href` values in a tab list.
- `data-sg-morph="reset"` always rebuilds the component without preserving state: user input, focus, caret position, open dialogs, and the active tab are all cleared, matching plain htmx behaviour. Use this when returning a fresh form after a successful submission: `<sg-field data-sg-morph="reset" label="Your name">…</sg-field>`.

By default, element state and user input are preserved so a refresh re-sending the same field does not discard unsaved typing. Set `reset` when the server intends to clear the form.

### Preserved state during renewal

Focus (matched by `id`, then by position) and caret or selection range; user input in text fields (unless the server updated that field's `value` in the same response); checkboxes and `<select>` values; open dialogs, drawers, or popovers (any component exposing `open` and `show()` or `showPopover()`); and the active tab (any component exposing `activeIndex` and `select()`). Password and file inputs are never carried over. Set `data-sg-morph="reset"` to opt out and rebuild cleanly from server markup.

### Targeting swaps

Target component boundaries: aim swaps at the component itself or at a container holding whole components. Swaps aimed inside a component (`hx-target="#ledger tbody"`) use standard htmx behaviour: existing roles and classes stay intact, but newly inserted rows are not enhanced by the component because the adapter does not intercept internal sub-swaps.

### Choosing a swap

Choose a swap style based on what the response updates, following the spike benchmarks (`docs/research/2026-11-htmx4-spike.md`) and `packages/recipes/server-brief/handler.js`.

| The response changes | Use | Why |
|---|---|---|
| A container holding whole components (a list of cards) | `innerMorph` on the container | Each component is matched by `id`: unchanged cards are skipped (keeping any expanded `<sg-accordion>` open), and new cards insert cleanly. `checkEvent` updates `#cards` this way. |
| A single component (a card, stat strip, or progress bar) | `outerMorph` on the component | The adapter selects `skip`, `patch`, or `renew` from the baseline markup. `renderHandled` targets `#item-…` and `#stats`, and `checkEvent` targets `<sg-progress>` directly. Always target the component wrapper: an `outerMorph` aimed at the inner `<progress>` strips component classes. |
| A plain text status line | `innerHTML` | The target contains only text and no components, so no state needs preservation. `checkEvent` updates `#check-status` (`role="status"`) this way so screen readers announce updates. |
| Appending to a list or toast region | `beforeend` | Existing items remain untouched. `renderHandled` appends confirmations to `sg-toast-region` this way. |
| Multiple regions from one response | `<hx-partial>` elements with `hx-swap="none"` on the trigger | Each partial specifies its own target and swap style. The spike verified five partials in one response (a count, a progress value, panel text, a scene attribute, and table rows). The "Mark handled" button sends `hx-swap="none"` and returns three partials. |
| Incremental updates over time | `POST` returning an SSE stream with `<hx-partial>` events | Each event swaps immediately on arrival, and determinate progress bars animate only when an event sends a new `value`. Requires the `hx-sse` extension. |

### When to avoid `innerHTML` over components

Replacing a region with `innerHTML` constructs fresh elements from raw server markup, which closes open details or dialogs and discards focus, caret position, and user input. Use `innerMorph` instead so the adapter can match and preserve existing components. When `innerHTML` targets a single component directly, the adapter intercepts it and treats it as an inner morph or rebuild.

## Request lifecycle

- While a request is in flight, the target region receives `aria-busy="true"`, and the triggering element plus any `hx-indicator` elements receive `data-sg-pending`. Both clear when the swap completes, or as soon as an SSE response stream begins, preventing a live stream from leaving a region marked busy.
- The adapter never synthesizes progress values for measured indicators. A determinate `<sg-progress>` updates only when the server sends a new `value`. If used as an `hx-indicator`, it stays at its last value while waiting, so the adapter logs a single console warning suggesting `<sg-loader>` for indeterminate wait states.
- Under `prefers-reduced-motion: reduce`, each component's reduced-motion rules apply: progress bars jump directly to new values, and rebuilt or re-morphed scenes render their settled still frame once fonts load.

## Server helpers

`htmx.server.js` is pure: strings in, strings out. It touches no DOM, no network, no clock and no randomness, and does nothing when it is imported, so it loads in Node and in a Cloudflare Worker alike.

```js
import { sg, html, partial, fragments, sseEvent, sseHeaders, sseStream } from './susegad/htmx/htmx.server.js';

const card = sg('sg-progress', { label: 'Syncing the ledger' },
  html`<progress value="${0.8}" max="1">80%</progress>`);

// a normal response: several pieces, one body
fragments(
  partial({ target: '#sync progress', swap: 'outerMorph' }, html`<progress value="0.8" max="1">80%</progress>`),
  partial({ target: '#count' }, `${n} changes today`),
);

// a streamed response (POST with Accept: text/event-stream): one event per update
new Response(sseStream(events()), { headers: sseHeaders() });
async function* events() { yield sseEvent({ data: partial({ target: '#count' }, 'Reading the bank file') }); }
```

| Function | What it does |
|---|---|
| `sg(tag, attrs, ...children)` | one `sg-*` element as markup. A tag that is not `sg-*`, or an attribute name that could change the markup, throws |
| `html` | a tagged template: the literal parts are yours, every `${value}` is data and is escaped (also each plain item of an array); a `Safe` value is placed as it is |
| `raw(string)` | marks your own markup as safe. Never use it on user data |
| `partial({ target, swap }, ...children)` | an `<hx-partial>` envelope. `swap` is checked against htmx 4's swap styles |
| `fragments(...parts)` | several parts, one body |
| `sseEvent({ data, event, id, retry })` | one event frame. `data` is markup: a plain string is escaped like any text (`'a & b'` is written `a &amp; b`), so a named event that carries plain text to a DOM listener should pass it as `raw(text)` (and be sure it is not user data). A line break in `data` becomes more `data:` lines and can never end the event; in `event` or `id` it throws |
| `sseHeaders()`, `sseStream(iterable)`, `sseKeepAlive()` | the response headers, a lazy `ReadableStream`, and a comment line to keep a quiet connection open |
| `escapeText`, `escapeAttr`, `attrs`, `content` | lower-level primitives that the other helpers compose |

Markup built with these helpers is a `Safe` value, so it is never escaped twice, and plain strings are always treated as text data. Escaping covers text nodes and attribute values written by `attrs()`, `sg()`, or `${…}` interpolations at any array depth. It does not sanitize URLs: validate any `href` or `style` passed as data. Attribute names and values that htmx 4.0.1 would execute as script throw a `TypeError`, because Susegad pages do not require server-injected scripts and attributes may come from generated layouts. Refused patterns include names starting with `on`; every `hx-on` spelling (`hx-on:click`, `hx-on-click`, `hx-on::after-request`, with or without `data-`); values starting with `js:` or `javascript:` on any `hx-*` attribute (`hx-get`, `hx-post`, `hx-put`, `hx-patch`, `hx-delete`, `hx-action`, `hx-confirm`, `hx-vals`, `hx-headers`); `href`, `action`, or `formaction` values starting with `js:`, `javascript:`, `vbscript:`, or `data:text/html` (with or without `hx-boost`); and `hx-trigger` values containing a `[filter]`. This check intentionally errs on the safe side (for example, rejecting `hx-once` because it begins with `hx-on`). Literal template parts in `html` are developer-authored and are not checked.

Two caveats apply to this check. First, htmx re-creates every `<script>` element in swapped content so it executes (`#processScripts`, `htmx.js:1232`, with no config option to disable it). The helpers never emit `<script>` from data, but avoid writing `<script>` tags inside `raw()` or literal `html` template parts. Second, the name checks assume htmx's default `hx-` and `data-hx-` prefixes; extend them if changing `htmx.config.prefix`. `false`, `null`, and `undefined` render nothing, so `${cond && html`<li>…</li>`}` is safe.

Two worked examples demonstrate these helpers. `demo.handler.js` renders the minimal demo page and handles three routes, including a stream. `packages/recipes/server-brief/handler.js` implements the full example walked through below. Both run in the browser behind a stubbed `fetch` while following the structure of a Cloudflare Worker handler.

## A whole page, end to end

`packages/recipes/server-brief/` demonstrates a week's brief for a small business using a single server module, `handler.js`. Open `packages/recipes/server-brief/index.html` to test it. Append `?adapter=off` to see the same page without the adapter: expanded details close and components lose their enhanced state. `packages/htmx/demo.html?adapter=off` demonstrates the same effect on the smaller demo.

### Initial load (`GET`)

`GET /brief` returns the complete region markup: the heading, five summary figures, the check control with its status line, and the card list. Subsequent updates swap directly into this structure.

### Mark handled (three partials)

A single `POST` returns updated markup for the card, the summary figures, and a confirmation toast:

```js
// packages/recipes/server-brief/handler.js, lines 178-184
export function renderHandled(state, item, { base = '/brief', already = false } = {}) {
  return fragments(
    partial({ target: `#item-${slug(item.id)}`, swap: 'outerMorph' }, renderCard({ ...item, status: 'handled' }, { base, focus: true })),
    partial({ target: '#stats', swap: 'outerMorph' }, renderStats(state)),
    already ? toast('info', 'Already handled', item.title) : toast('success', 'Marked handled', item.title),
  );
}
```

The button is `hx-swap="none"`, so only the partials land. Focus has somewhere to go because of one line in the card, which the handler marks for the new card only:

```js
// packages/recipes/server-brief/handler.js, line 136
    <h3 id="item-${id}-h" class="brief-card__title"${focus ? raw(' tabindex="-1" autofocus') : ''}>${item.title}</h3>
```

A handled card has no action button, so the clicked button is removed and focus would otherwise fall back to `<body>`. htmx 4 focuses the first `autofocus` element in swapped content, landing focus on the card heading without client-side scripts. Screen readers announce the card title alongside the confirmation toast.

### Check for changes (SSE stream)

This `POST` route emits four SSE events, each carrying partials for the progress bar and status line. When new items appear, the third event also includes the updated card list and summary figures:

```js
// packages/recipes/server-brief/handler.js, lines 190-193
      partial({ target: '#check-progress', swap: 'outerMorph' }, renderProgress(value)),
      partial({ target: '#check-status', swap: 'innerHTML' }, renderStatus(say)),
      added ? partial({ target: '#cards', swap: 'innerMorph' }, renderCards(state, { base })) : '',
      added ? partial({ target: '#stats', swap: 'outerMorph' }, renderStats(state)) : '',
```

The response is a stream built from the helpers:

```js
// packages/recipes/server-brief/handler.js, line 254
      return new Response(sseStream(events()), { status: 200, headers: sseHeaders() });
```

The bar is a native `<progress>` updated by the server (`0.25`, `0.6`, `0.85`, `1`). It advances when events arrive and holds its last value in between, because the adapter never writes synthetic values to a measured indicator.

### Preserving expanded state

Expand "What the invoice covers" on a card, then trigger either action. The third SSE event sends the full card list with `innerMorph`. htmx matches cards by `id`, and the adapter skips unchanged `<sg-accordion>` elements so expanded `<details>` remain open while new cards insert at the end. Appending `?adapter=off` reproduces the unassisted swap that collapses it.

### Portable Worker and Node handler

`handler.js` uses Web Standard APIs only (`Request`, `Response`, `ReadableStream`, `URL`) with no import-time side effects. `createBriefHandler({ store })` returns a `fetch(request)` handler ready for a Cloudflare Worker (from the recipe `README.md`):

```js
// packages/recipes/server-brief/README.md, lines 54-65
import { createBriefHandler } from './handler.js';
import { initialBrief } from './handler.js';

export default {
  async fetch(request, env) {
    const store = {
      get: async () => (await env.BRIEF.get('week', 'json')) ?? initialBrief(),
      set: async state => env.BRIEF.put('week', JSON.stringify(state)),
    };
    return createBriefHandler({ store })(request);
  },
};
```

The README's "Under Node 18 or later" section wraps the same `createBriefHandler` in `node:http`, and the demo page calls it from a stubbed `fetch`. The store is the one place state lives: `memoryStore` suits a demo, and a deployment puts its own (D1, KV or a Durable Object) behind `get()` and `set()`.

## Implementation caveats

These are measured in `docs/research/2026-11-htmx4-spike.md`:

- A plain `innerMorph` or `outerMorph` over a Susegad page strips component roles, classes, and added DOM nodes: tabs lose their tablist, dialogs lose their card and close if open, fields lose their ruled line, progress bars lose their cap and drawing, and tables lose their wrapper and sort buttons. Open `demo.html?adapter=off` to observe this behaviour.
- `hx-morph-skip-children` keeps a component's wrapper intact while freezing its content, and host attributes still sync. `hx-morph-skip` only applies when the attribute is already present on the live element. `hx-preserve` freezes a component as well.
- htmx 4 swaps 4xx and 5xx responses by default. A form returning 422 with form markup swaps it in; set `hx-status:422="swap:none"` to opt out.
- The 60-second default timeout aborts normal responses that run longer. SSE streams handled by the `hx-sse` extension are exempt from this timeout.
- Inheritance is explicit in htmx 4: a parent's `hx-target` does not propagate to children unless written as `hx-target:inherited`. The adapter never adds inherited defaults automatically.

## Accessibility and conformance

Because the adapter renders no UI itself, it does not carry a component-level criteria table. Instead, it maintains these invariants for users:

| Concern | How the adapter meets it | Checked by |
|---|---|---|
| Focus is not lost (2.4.3, 3.2.2) | the focused element and caret survive swaps affecting neighbouring nodes, and rebuilt components restore focus and caret position | `packages/htmx/htmx.check.mjs`, morph clauses, all three registers |
| Name, role and value stay available (4.1.2) | component-managed `role`, `aria-selected`, `aria-labelledby`, and related attributes are preserved | the same clauses (`?adapter=off` shows them stripped without the adapter) |
| Busy state is announced (4.1.3) | the target carries `aria-busy="true"` while a request waits, and clears immediately when an SSE stream opens | the check's waiting-request and stream clauses |
| Motion respects user preferences (2.2.2, 2.3.3) | components animate only their own updates, jump immediately under `prefers-reduced-motion: reduce`, and the request lifecycle adds no motion | the progress clauses, with and without reduced motion |
| Open dialogs stay modal (2.1.2) | rebuilt dialogs reopen with `show()`, so Escape continues to close them | the dialog clauses |

### Page author responsibilities

- Target swaps at component boundaries (see "Targeting swaps").
- Decide whether long waits display an `<sg-loader>` and status text.
- Author response copy and per-region `lang` attributes.
- Announce background updates that arrive without direct user action (SSE updates to a count remain silent unless the target is a live region).

Not yet verified: assistive technology on real devices and Firefox. Both are required before promotion.

## Lineage

Built directly for the charter's "htmx 4.0 (server-driven pages)" requirement. The adapter is a thin wrapper selecting htmx's built-in morphing strategies per component. htmx is by Big Sky Software and contributors (Zero-Clause BSD); its morphing follows the idiomorph algorithm.
