# Where these files come from

htmx 4.0.1 (Zero-Clause BSD, see LICENSE), copied unchanged from the npm package `htmx.org@4.0.1` (dist-tag `next`, published 1 November 2026) by `node packages/htmx/vendor/sync.mjs`.

- `htmx.min.js`: 37448 bytes, sha256 `a0abb04f2f45a1f89d1d4844023245537e5e6014c87b144553e0607b4cc32130`
- `hx-sse.min.js`: 6532 bytes, sha256 `18ef2761356ec1fe0bb6d92612315b37517a7c1e9856b661c5ae81fef239d103`

They exist so the demo page and the adapter's checks run with no server and no `node_modules`. The adapter does not import or bundle them: htmx is a peer of `@susegad/htmx`, and a project loads its own copy.
