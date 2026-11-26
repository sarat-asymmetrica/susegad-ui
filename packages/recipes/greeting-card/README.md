# Greeting card

A portrait greeting-card generator for guests, speakers, and volunteers. Enter a name to seed a unique deterministic marigold bloom rendered alongside the recipient's name and a message line on a canvas exported as PNG or JPG.

It composes:

| Dependency | Used for |
|---|---|
| `<sg-bloom>` | Seeded marigold artwork (`seed-from`), rendered off-screen |
| `packages/export/png.js` | Rasterising the bloom SVG to bitmap and exporting the canvas to PNG |
| `engine/paper.js` | Seeded paper background texture |

## Prompt

Build a greeting-card generator for an event: a name input and message input beside a live 4:5 portrait card preview. Render warm paper with a marigold in the upper half, the name in the display typeface below it, a short divider rule, and the message line in the body typeface, all centred. Generate the marigold via `<sg-bloom seed-from="...">` off-screen and rasterise it onto the canvas so every name produces a consistent unique bloom. Keep card colours fixed (`PALETTE`) regardless of page theme, and switch to dots in the `quiet` register. Provide two actions: Download PNG (lossless) and Share JPG (uses `navigator.share` where supported, with download fallback). Inspect exported magic bytes to detect the actual image format and name the file accordingly (`greeting-card-maria-fernandes.png`), reporting the filename, format, and size in a status region. Never download or share until a button is clicked. Debounce live redraws, update the canvas `aria-label` with the recipient and message, and display a `<noscript>` notice when JavaScript is disabled.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Deterministic bloom per name | `seed-from` | `<sg-bloom seed-from="Asha">` hashes the case-sensitive name with `hashSeed` for `vogel()` phyllotaxis. |
| Off-screen SVG rasterisation | `svgToPng` | Renders hidden `<sg-bloom>`, clones SVG with `color`, rasterises via `export/png.js`, and draws onto canvas. |
| Theme-independent card colours | `PALETTE` | Fixed hex palette in `card.core.js` rather than page theme tokens. |
| Lossless PNG vs shareable JPG | `exportCard(canvas, 'save' \| 'share')` | Requests `image/png` for download and `image/jpeg` for share (decision 0023). |
| Byte-verified file type | `sniff(bytes)` | Reads magic bytes to determine actual `type` and derive `filename` extension. |
| Deterministic output per name | Seeded inputs | Paper and bloom depend solely on the seeded name, yielding identical pixels and per-engine bytes. |
| Explicit export trigger | User action | `make()` executes only on button click. |

## Files

| File | Purpose |
|---|---|
| `index.html` | Demo page reading `?register`, `?theme`, and `?palette`. |
| `recipe.js` | `drawCard`, `exportCard`, `digest`, and `mountCard`. |
| `card.core.js` | Pure core: dimensions, palette, `sniff`, `slug`, `fileName`, `wrap`, `fitSize`, `layout`. |
| `recipe.css` | Layout around the card generator. |
| `recipe.test.js` | Node unit tests for `card.core.js`. |
| `recipe.check.mjs` | Playwright checks: distinct cards across names, deterministic output per name, byte-verified PNG/JPG export, fallback reporting, keyboard navigation, and axe. `--cards` saves samples to `.shots/cards/`. |

## Notes

- Byte-identical exports hold within a single browser version; pixel comparisons (`getImageData`) hold across encoders.
- The marigold motif is purely botanical: do not pair it with deity imagery or label it as a puja element (see bloom docs).
- Fonts (`Castoro` and `Mukta`) are explicitly loaded via `document.fonts.load` before drawing because canvas text does not trigger web-font downloads.
