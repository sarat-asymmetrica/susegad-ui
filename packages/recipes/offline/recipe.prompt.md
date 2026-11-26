# Offline

*After one visit, cached pages open offline, and uncached routes show a localised offline page.*

A lightweight service worker that caches same-origin pages and static assets while skipping APIs, forms, and personal data.

```js
import { writeSw } from './susegad/recipes/offline/build.mjs';
writeSw('sw.js', { version: '1', scope: '/', offlinePages: { '': 'offline.html', 'gom-deva': 'gom-deva/offline.html' }, precache: ['site.css'] });
```

```html
<script type="module">
  import { registerOffline } from './susegad/recipes/offline/offline.js';
  registerOffline({ url: 'sw.js', scope: '/' });
</script>
```

## The prompt

Write a lightweight service worker for a static event site and a client script to register it. Compile the worker into a single classic script (module service workers lack universal browser support) using a Node build helper that combines a pure, unit-tested rules module with site configuration (version, scope with leading and trailing slashes, locale-to-offline-page mapping with a default `''` key, and a precache list). Cache only same-origin `GET` requests inside the scope for HTML pages, stylesheets, scripts, fonts, and images, and only when the response succeeds, is `basic` (same-origin), and does not include `no-store` or `private` in `Cache-Control`. Bypass `POST` requests, cross-origin URLs, JSON/data files, and API routes untouched. Serve HTML pages network-first, falling back to the cached copy and then the localised offline page; serve static assets cache-first, populating the cache from the network. Strip query strings and hashes from cache keys, and normalise `/index.html` to `/`. On `install`, precache the offline pages and configured assets; on `activate`, delete older caches with the recipe prefix and claim open clients. Because a newly installed worker misses the initial document's requests, register the worker after `load` and idle, then post the deduplicated, capped list of same-origin resource timing URLs to the worker so a single visit suffices. Never throw from the registration script if service workers are unsupported or blocked. Keep personal data such as event tickets in `localStorage`, never in the cache. Verify the rules in Node, test the built worker in a simulated scope, and run a browser check offline after a first visit.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Cache only same-origin static files | Extension allowlist | `kindOf()` allows page, style, script, font, and image extensions; `isCacheable()` enforces `GET`, same origin, and scope. Tested against `POST`, cross-origin URLs, `.json`, and `/api/`. |
| Never cache private responses | Response filter | `cacheableResponse()` rejects failed, CORS, or opaque responses and any `Cache-Control` containing `no-store` or `private`. |
| Bypass non-cacheable requests | Pass-through | `strategy()` returns `'pass'`, and the `fetch` handler returns without calling `respondWith`. |
| Network-first for HTML pages | Strategy | `answerPage()` fetches, caches a clone, and falls back to the cache and then the localised offline page. |
| Localised offline fallback | Folder lookup | `offlinePageFor()` reads the first path segment after `scope` with `Object.hasOwn`, falling back to `pages['']`. |
| Single classic script output | Build assembly | `swSource()` strips `export` keywords from `offline.core.js`, injects `CONFIG`, and appends `sw.template.js`. |
| First visit populates cache | Client message | `registerOffline()` posts `{ type: 'keep', urls }` from resource timing after `load` and idle; the worker re-validates every URL. |
| Evict stale caches | Versioned cache name | `cacheName(version)` prefixes the version, and `activate` deletes older caches sharing the prefix. |
