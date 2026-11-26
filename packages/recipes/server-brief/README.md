# Server brief

A server-rendered weekly business brief updated via htmx 4 and the Susegad adapter (`packages/htmx`). Reference architecture for server-driven products running on Cloudflare Workers, Node HTTP servers, or any runtime that handles Web Standard `Request` and `Response`.

The page displays five summary figures (open items, done this week, to pay, to receive, next deadline, keeping payables and receivables separate), a card list, and two server actions:

- **Mark done:** Posts to the server and returns three `<hx-partial>` fragments in one response: the updated card, the summary strip, and a confirmation toast.
- **Check for updates:** Posts to an SSE endpoint (`text/event-stream`). Each server event advances the progress bar, appends a new card, updates the summary strip, and announces completion.

Expanding "What the invoice covers" before triggering either action keeps the accordion open across both responses because the adapter skips unchanged component subtrees.

| Component | Purpose |
|---|---|
| `<sg-badge>` | Card state indicator: Due, New, Done |
| `<sg-accordion>` | Expandable card detail backed by native `<details>` |
| `<sg-progress>` | Determinate check progress driven by server events |
| `<sg-tile-band>` | Divider below the summary strip |
| `<sg-toast-region>`, `<sg-toast>` | Non-focus-stealing confirmation notifications |

The summary strip uses a semantic `<dl>` and standard HTML cards.

## Files

| File | Purpose |
|---|---|
| `handler.js` | Fetch handler (`createBriefHandler({ store })`) plus pure markup (`renderBrief`, `renderCard`, `renderStats`, `renderHandled`, `checkEvent`) and pure state helpers (`figures`, `markHandled`, `applyCheck`). |
| `index.html` | Demo page shell hosting the `GET /brief` region. |
| `demo.js` | Demo wiring: intercepts `fetch` with the local handler, installs the htmx adapter, and defines components. |
| `recipe.css` | Layout, cards, and action button styles across registers. |
| `recipe.test.js` | Node unit tests covering routes, partials, SSE frames, HTML escaping, and import purity. |
| `recipe.check.mjs` | Playwright browser checks across all three registers with planted faults (`--break=<mode>`). |

## Handler API

```js
import { createBriefHandler, memoryStore, initialBrief } from './handler.js';

const fetch = createBriefHandler({ store: memoryStore(initialBrief()) });
```

| Route | Response |
|---|---|
| `GET /brief` | Full brief region HTML |
| `POST /brief/items/{id}/handled` | `<hx-partial>` fragments for `#item-{id}` (`outerMorph`), `#stats` (`outerMorph`), and `sg-toast-region` (`beforeend`). Returns 404 with an error toast for unknown IDs. |
| `POST /brief/check` | `text/event-stream` emitting four events: progress at 0.25, 0.6, 0.85 (with card list and stats), and 1.0 (with final status). |

Unsupported HTTP methods return 405 with an `Allow` header. Pass `base` (default `/brief`) to change the mount prefix, and `delay(ms)` or `stepMs` to control SSE timing. `handler.js` uses only Web Standard APIs with zero `node:` imports and zero side effects at module evaluation.

Update the `../../htmx/htmx.server.js` import path when copying into an application.

### Cloudflare Worker

```js
import { createBriefHandler, initialBrief } from './handler.js';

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

### Node 18+

```js
import http from 'node:http';
import { createBriefHandler, memoryStore, initialBrief } from './handler.js';

const handle = createBriefHandler({ store: memoryStore(initialBrief()) });
http.createServer(async (req, res) => {
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : req;
  const reply = await handle(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers, body, duplex: 'half' }));
  res.writeHead(reply.status, Object.fromEntries(reply.headers));
  if (!reply.body) return res.end();
  for await (const chunk of reply.body) res.write(chunk);
  res.end();
}).listen(8787);
```

### State persistence

`memoryStore` is for demos and tests only. In production (e.g., Cloudflare Workers), back `get()` and `set()` with D1, KV, or a Durable Object.

## Adapter behaviour

- Load htmx 4 and `hx-sse`, then call `install(htmx, { manifest })` before defining custom elements (`packages/htmx/htmx.docs.md`). `demo.js` demonstrates the order.
- The server returns clean semantic HTML without component-generated attributes, allowing morphing to preserve open accordions, badges, and progress indicators when markup is unchanged.
- Event 3 sends the full list via `innerMorph`; unchanged cards are skipped, keeping expanded `<sg-accordion>` elements open while inserting the new card. Pass `?adapter=off` to see state lost without the adapter.
- Progress values (`0.25`, `0.6`, `0.85`, `1`) are strictly server-driven.
- **Duplicate click protection:** The check button uses `hx-sync="this:drop"` rather than `disabled`, dropping concurrent clicks while keeping keyboard focus intact.

## Focus management

- **After Mark done:** Focus moves to the updated card's heading (`tabindex="-1" autofocus`) via htmx 4 because the action button has been removed. Screen readers announce the card title followed by the toast.
- **After Check for updates:** Focus stays on the user's active element because matching IDs preserve existing buttons and controls across morphs.

## Accessibility

- Toasts use polite/alert live regions without stealing focus; `#check-status` uses `role="status"` to announce SSE steps.
- Summary metrics use `<dl>` pairs (`<dt>` label, `<dd>` value).
- Each Mark done button has a unique accessible name (`aria-label="Mark done: Pay Rodrigues Textiles"`).
- Under `prefers-reduced-motion: reduce`, all states settle immediately with zero running animations.

## Verify

```sh
node --test packages/recipes/server-brief/recipe.test.js
node packages/recipes/server-brief/recipe.check.mjs
node packages/recipes/server-brief/recipe.check.mjs --break=adapter-off
```

Other `--break` modes: `no-strip`, `no-focus`, `no-new-card`, `unescaped`, `invents-progress`, `no-sync`.

## Try it

Serve the repo (`node tools/serve.mjs`) and open `/packages/recipes/server-brief/index.html` with `?register=quiet`, `warm`, or `playful`, and `&theme=dark`. Use `?step=<ms>` to adjust SSE intervals and `?hold=1` to gate events via `window.__release()`.
