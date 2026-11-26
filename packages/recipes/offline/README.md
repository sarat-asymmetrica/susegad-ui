# Offline (recipe)

A lightweight service worker and registration helper for static sites. After one visit, cached pages load offline in the visitor's language, and uncached routes show a localised offline fallback page instead of the browser's default error screen. It caches only the site's own HTML pages and static assets (stylesheets, scripts, fonts, images) and **nothing else**. Caching boundaries are specified in `docs/decisions/0028-offline-cache.md`: no form or API responses, no cross-origin files, and no personal data. Visitor tickets are generated on the device and rendered from `localStorage`, never cached.

## Building the worker

The worker is compiled into a single classic script from `offline.core.js` and your configuration, keeping the rules unit-tested in Node while running across browsers:

```js
// in your build script, in the site root directory
import { writeSw } from './susegad/recipes/offline/build.mjs';

writeSw('sw.js', {
  version: '1',                        // bump when cached files change to evict stale caches
  scope: '/',                          // scope path covered by the worker (starts and ends with a slash)
  offlinePages: {                      // locale folder -> offline fallback page; "" is the default
    '': 'offline.html',
    'gom-deva': 'gom-deva/offline.html',
    'gom-latn': 'gom-latn/offline.html',
  },
  precache: ['site.css', 'look.js'],   // precached on install alongside the offline pages
});
```

The event template calls this in `pages.mjs`; running `node pages.mjs` writes `sw.js` beside the generated pages.

## Registering the worker

```html
<script type="module">
  import { registerOffline } from './susegad/recipes/offline/offline.js';
  registerOffline({ url: 'sw.js', scope: '/' });
</script>
```

`registerOffline()` waits until the page has loaded and the browser is idle, registers the worker, and posts the list of assets loaded during that visit so a first visit is enough (a worker installed mid-visit misses the initial document and asset requests). It fails safely without breaking the page when service workers are unavailable, blocked, or fail to install, returning `{ registered, kept, why }` for pages that want to inspect status.

An offline fallback page is a standard static HTML page. The event template's three pages (`offline.html`, `gom-deva/offline.html`, `gom-latn/offline.html`) explain that the issue is a network interruption, list what works offline versus what requires a connection, and provide **Try again** and **Back** buttons.

## Request handling

| Request | Behaviour |
|---|---|
| Page, online | Fetched from network and cached |
| Page, offline | Served from cache if previously visited; otherwise the offline page for the requested locale |
| Static asset (CSS, JS, font, image) | Served cache-first; populated from network on first request |
| `POST`, cross-origin request, data file, `no-store`, or `private` response | Bypassed completely (`pass`), going straight to the network |

Keep the copy on your offline page aligned with what the worker actually caches.

## Testing

`node --test packages/recipes/offline/offline.test.js` runs the generated worker in a simulated scope with an in-memory cache and toggleable network: install, activate, cached page responses offline, localised offline fallbacks, cache-first asset serving, and bypassed requests. `node packages/recipes/offline/offline.check.mjs` verifies the same behaviour in real browsers (Chromium and WebKit).

## Serving requirements

Serve `sw.js` and cacheable static files with standard static caching headers (`Cache-Control: public, max-age=0, must-revalidate` or a short `max-age`). Responses marked `no-store` or `private` are never cached, so a server sending `no-store` on every file (such as the repo's dev server) leaves the cache empty; in Chromium, serving `sw.js` with `no-store` also stalled install-time fetches (found 8 October 2026). For that reason, `offline.check.mjs` runs its own static file server.

## Known issues

- **Cold cache after a version bump:** Bumping the worker version deletes older caches, leaving only `precache` entries and newly requested files. Lazy-loaded scripts triggered only on interaction (such as `ticket.png.js` and `export/png.js` for **Download PNG** in the event template) will not be cached until triggered online unless listed in `precache`, which the template does.
- **Stale version hash:** In the event template, `pages.mjs` computes the worker version as a content hash of all cached files. Editing a cached CSS, JS, or HTML file without rerunning `node pages.mjs` leaves returning visitors on stale assets; `node pages.mjs --check` fails if `sw.js` is out of date.
- **Chromium 20–30 s stall after version bump:** Reproduced during review of the event template on 8 October 2026 (2 of 2 bump-and-reload runs in the second review, 4 of 5 across both). The third reload hung for 30 s without firing `load`, with lazy `skins/quiet.js` imports (`qr`, `person-card`, `site-footer`) and occasionally `GET /` pending. WebKit showed no stall across 4 reloads, and the ticket remained intact. A small standalone test script (12 rounds, 60 navigations, slowest 1.1 s; 3 rounds with `no-store`, slowest 0.7 s) did not reproduce it, suggesting it requires the full template's burst of lazy imports during worker installation. **Before launching a live site, run `tools/until-fail.mjs` on the bump-and-reload sequence (first visit, edit a cached file, rebuild, reload three times) against a real host** and log whether `sw.js` carries `no-store` as well as the state of `navigator.serviceWorker.getRegistration()` (`installing`, `waiting`, or `active`).

## Ticket persistence

The event ticket (`sg-ticket`) is generated on the visitor's device, stored in `localStorage`, and rendered client-side. Offline, the cached event page loads from cache, reads `localStorage`, and renders the ticket without ever storing personal data in the service worker cache.

## Out of scope

Background sync, push notifications, periodic background sync, and cross-device ticket sync (decision 0028). Any service worker outside this recipe requires a separate architectural decision.
