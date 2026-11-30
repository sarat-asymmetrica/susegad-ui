# Plate

Build `<sg-plate>`, a living photo and artwork plate that bridges photography with Susegad UI's hand-painted aesthetic.

## Contract

1. Wrap an authored `<img>` (standalone or inside `<figure>` with `<figcaption>`) without altering its `alt` text or caption semantics.
2. Provide paper grading presets (`paper`, `dusk`, `raw`) and an optional deterministic deckled edge (`deckle`) seeded from `seed` or the image's `alt`.
3. Support `reveal="ink"`, which starts the photograph as a monochrome ink study and transitions to full wash colour on scroll intersection or via a native toggle button.
4. Support scene-over-photo hybridization via `atmosphere="rain" | "steam" | "sunbeam"`, rendering a lightweight `aria-hidden` transparent Canvas2D overlay that pauses off-screen and stays off under `prefers-reduced-motion: reduce` and `register="quiet"`.
5. Keep zero readable text on the canvas.

## Words to code

| Phrase | Implementation |
|---|---|
| "ink-to-wash reveal" | `plateFilter(0 -> 1, grade)` transitions CSS `filter` smoothly on intersection or button toggle |
| "deckled mount" | `decklePolygon(seed, 16)` builds a seeded CSS `clip-path` polygon with subtle 1% edge tooth |
| "scene over photograph" | `skins/atmosphere.js` draws transparent diagonal rain, rising steam, or a drifting sunbeam + dust motes over the `<img>` |
| "quiet or reduced motion" | `skins/quiet.js` and `ctx.motion === 'still'` render the ungraded photograph immediately with no canvas |
