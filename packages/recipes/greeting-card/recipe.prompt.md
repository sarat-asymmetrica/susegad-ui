# Greeting card

*Custom portrait greeting card with a deterministic marigold bloom seeded from the recipient's name.*

## Prompt

Build a greeting-card generator from Susegad UI packages. Place a name input and a message input beside a live 4:5 portrait canvas preview. Render warm paper with a marigold bloom in the upper half, the name below it in the display typeface, a short divider rule, and the message line in the body typeface, all centred. Generate the bloom via `<sg-bloom seed-from="...">` off-screen and rasterise it onto the canvas so every name produces a unique deterministic flower. Keep the card's paper and ink palette fixed regardless of light/dark page theme, and switch the bloom to plain dots in the `quiet` register. Load web fonts via `document.fonts.load` before drawing text, and scale the name down to fit on one line (wrapping only if needed).

Provide two actions: Download PNG (lossless) and Share JPG (via `navigator.share` where supported, falling back to download). Sniff the output magic bytes to verify the actual exported format, name the file accordingly (e.g., `greeting-card-maria-fernandes.png`), and report the filename, format, and size in a status region. Never download or share before a button is clicked. Debounce live redraws on input, set the canvas `aria-label` to the recipient and message, and render a `<noscript>` fallback when JavaScript is disabled. Verify deterministic pixels across runs, distinct outputs across names, valid PNG/JPG magic bytes, and accurate fallback format reporting.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Deterministic bloom per name | `<sg-bloom seed-from>` | Hashes the name with `hashSeed` to drive `vogel()` phyllotaxis and palette. |
| Off-screen SVG rasterisation | `svgToPng` in `export/png.js` | Renders hidden bloom, clones SVG, rasterises to bitmap, and draws onto canvas. |
| Theme-independent card palette | `PALETTE`, `paper()` | Fixed colour constants in `card.core.js` with seeded paper texture. |
| Preload web fonts | `document.fonts.load` | Awaits both faces before calling `fillText`. |
| Adaptive name sizing | `fitSize` | Finds largest font size from 104 down to 56 that fits on one line. |
| Byte-verified output format | `sniff(bytes)` | Reads PNG, JPEG, WebP, GIF, and AVIF magic bytes; compares `type` vs `asked`. |
| Extension from verified bytes | `fileName(name, type)` | `greeting-card-` + `slug(name)` + verified file extension. |
| Explicit export action | Button listeners | `make()` triggers only on `#save` or `#share` clicks. |
| Deterministic output check | `digest` | Compares SHA-256 of exported bytes and `getImageData` pixels. |
