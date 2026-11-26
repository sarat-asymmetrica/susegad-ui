# Picture postcard

A customisable Goan postcard generator rendered client-side on an HTML canvas. Enter a name and select a scene to draw a 3:2 card with the framed artwork, the name set below in any script, a perforated stamp and postmark for an event, and a referral URL. Export as a PNG, a 3-second looping GIF, or share via the Web Share API. Everything runs locally on the device, and outputs are deterministic for a given name and scene.

`events/goa-oct-2026.js` supplies the default event configuration used on the `/postcard` page.

It composes:

| Dependency | Used for |
|---|---|
| Scenes (`posta`, `ferry`, `mithagar`, `tinto`, `saanj`, `dar`, `rampon`) | Artwork rendered via each scene's `model()` and `createRenderer()` |
| `packages/engine` | Seeded paper texture (`paper`) and deterministic PRNG (`rng`, `hashSeed`) |
| `packages/type` | `fontReady`, which waits for web fonts with a 4-second timeout |
| `packages/export` | `canvasToPng` and `gif.stream.js` for incremental GIF encoding |

## Prompt

See `recipe.prompt.md` for the agent build prompt and its words-to-code mapping.

## Usage

```js
import { preparePostcard, exportPng, makeGif, deliver, mountPostcard, CONCLAVE_2026 } from './recipe.js';

// Mount to DOM (#name, #scene, #card, action buttons, and #status)
mountPostcard(document, { event: CONCLAVE_2026 });

// Or use the programmatic API directly
const pc = await preparePostcard({ name: 'Asha Naik', scene: 'ferry', event: CONCLAVE_2026 });
const canvas = document.createElement('canvas'); await pc.paint(canvas);
const png = await exportPng(canvas, 'Asha Naik');                  // { blob, bytes, type, filename }
const gif = await makeGif(pc, { onProgress, signal });             // { blob, bytes, frames: 30, width: 900, ms, withinBudget }
await deliver(gif, { share: true });                               // Web Share sheet when supported, else download
pc.destroy();
```

## Customising

- **Event configuration:** Copy `events/goa-oct-2026.js`, update the four fields (`stamp`, `place`, `dates`, `line`), and pass it to `mountPostcard`. The drawn stamp serves in place of an organiser logo so no external brand assets are required.
- **Scene list:** `scenes.js` exports one array in picker order. Each scene must render cleanly at 3:2 without relying on `ctx.filter` blur (which WebKit ignores and draws sharp). `blurb` completes `"A postcard of ..."` for alt text. Set `gif: { from }` when a scene's ideal animation start differs from its still frame (e.g., `posta` starts at 1 s when the clerk is at the window); set `still: true` for static scenes (`dar`) or scenes whose GIF exceeds the runtime budget (`saanj`); set `gif.warm` for scenes requiring warmup frames (`shet`).

## Files

| File | Purpose |
|---|---|
| `index.html`, `recipe.css` | Demo page reading `?register`, `?theme`, and `?palette`. |
| `recipe.js` | `exportPng`, `makeGif`, `deliver`, `digest`, `mountPostcard`. |
| `postcard.core.js` | Pure Node-compatible layout, text fitting, script detection, `normaliseName`, `seedFor`, `sniff`, `slug`, `fileName`, `gifTimes`. |
| `postcard.draw.js` | Canvas rendering: `preparePostcard`, `drawPostcard`, stamp, postmark, `breathe`. |
| `scenes.js` | Scene registry list. |
| `events/conclave-2026.js` | Sample event configuration for Mandovi Conclave. |
| `postcard.test.js` | Node unit tests for core layout and text fitting. |
| `recipe.check.mjs` | Playwright check across Chromium and WebKit. `--sheet` writes sample PNGs and GIF first frames to `.shots/postcard/<engine>/`. `--break=<mode>` injects planted faults. |
| `gif-read.mjs` | Independent GIF89a decoder used by `recipe.check.mjs`. |

## GIF encoding

GIFs export at 30 frames, 10 fps, 900×600 px, looping. The static base (paper, name, stamp, postmark) is drawn once, and only the artwork rectangle updates across frames 2–30 using a shared palette. If the first pass exceeds 4.8 MB, the encoder retries with 128, 64, and 32 colours (typical output is 1.9–3.3 MB). Encoding yields between steps via `MessageChannel`, emits progress events, and supports cancellation via `AbortSignal`.

## Notes

- Deterministic output holds within a browser engine; font rasterisation and encoders differ across engines, so cross-frame checks compare within one engine using pixel tolerances.
- Scenes that already rendered their still frame can stall if reused for live playback (`shet`), so warmed GIFs open a dedicated scene instance.
- Under `prefers-reduced-motion: reduce`, PNG is the default and GIFs can be downloaded without auto-playing on the page.
- This recipe offers seven scenes (`posta`, `ferry`, `mithagar`, `tinto`, `saanj`, `dar`, `rampon`). `shet` is omitted because its GIF encoding takes ~5 s on desktop and ~12 s in WebKit.
