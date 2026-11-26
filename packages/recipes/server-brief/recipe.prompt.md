# Server brief

*Server-rendered weekly operations brief kept in sync by htmx 4 without resetting component state.*

## Prompt

Build a server-rendered weekly brief page using Susegad UI components and htmx 4 with zero client frameworks. Implement the server as a pure `Request -> Response` fetch handler using only Web Standard APIs (`Request`, `Response`, `ReadableStream`, `URL`, `TextEncoder`) and `htmx.server.js`, with no `node:` imports and no side effects on module evaluation (no clocks, random values, or generated IDs). Inject a `store` (`get()`/`set()`, sync or async) and a `delay(ms)` helper for fast deterministic tests.

Render a summary strip (`<dl>`) of five figures: open items, done this week, to pay, to receive, and next deadline. Track each item's direction (`pay`, `receive`, or `task`), keep payables and receivables separate, and format amounts in Indian lakh grouping. Below the strip, render cards with a heading, status badge, summary lines, an optional `<sg-accordion>` for expandable details, and a "Mark done" button whose `aria-label` includes the card title. Escape all user-supplied text and attributes, and validate item IDs against lowercase alphanumeric slugs so they remain safe CSS selectors.

"Mark done" posts via `hx-swap="none"` and returns three `<hx-partial>` elements: the updated card (`outerMorph`), the summary strip (`outerMorph`), and a confirmation `<sg-toast>` appended to `<sg-toast-region>`. Put `tabindex="-1" autofocus` on the updated card's heading so htmx moves focus there after the action button disappears. "Check for updates" posts with `hx-sync="this:drop"` (never `disabled`, preserving focus) and streams `text/event-stream` updates: a determinate `<sg-progress>` updated only by server events (`0.25`, `0.6`, `0.85`, `1`), a `role="status"` status line, a morphed card list inserting the new item, updated summary figures, and a closing summary. Make repeated checks idempotent.

Load htmx 4 and `hx-sse`, install the Susegad adapter before defining custom elements, and keep server markup free of component-managed state so morphing leaves open accordions intact. Support quiet, warm, and playful registers plus `prefers-reduced-motion`. Return 404 with an error toast for missing item IDs, 405 with `Allow` for invalid HTTP methods, and 404 HTML for unknown subpaths.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Pure `Request -> Response` handler | Web Standards | `createBriefHandler({ store })` returns `fetch(request)`, portable across Cloudflare Workers and Node `http`. |
| Zero import-time side effects | Pure factory helpers | Data helpers (`initialBrief()`, `newItem()`) are functions; unit tests spy on globals at import time. |
| Pluggable persistence | Store injection | Sync/async `store.get()` and `store.set()`, backed by `memoryStore()` in demos. |
| Deterministic SSE timing | Delay injection | Awaits `delay(ms)` between stream frames; `?hold=1` pauses on `window.__release()`. |
| Multi-target update in one response | `<hx-partial>` | `renderHandled()` bundles card, summary strip, and toast partials in one HTML response. |
| Server-directed focus | `autofocus` | htmx focuses the first `[autofocus]` element in swapped markup with zero client scripts. |
| Server-driven progress | SSE frames | Progress values update solely when SSE events arrive. |
| State-preserving list updates | `innerMorph` | Adapter skips unchanged `<sg-accordion>` nodes so expanded details remain open. |
| Safe HTML escaping | Template helpers | `html` escapes all `${value}` interpolations; `raw()` is reserved for static server attributes. |
