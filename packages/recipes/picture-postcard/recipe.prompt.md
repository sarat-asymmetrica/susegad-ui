# Picture postcard

*Goan postcard generator with a custom name, rendered locally on canvas and exported as a PNG or looping GIF.*

## Prompt

Build a Goan postcard generator using Susegad UI packages. Place a name input and scene picker beside a live 3:2 landscape postcard preview rendered on a 1800×1200 canvas. Use warm paper colours regardless of light/dark page theme. On the left, render the selected Goan scene cropped into a 3:2 mat with the entered name centred underneath in the display typeface. On the right, draw a perforated stamp with event copy, an overlapping circular postmark with place and dates plus cancellation waves, three ruled lines for an optional message, and a small attribution URL in the corner. Load the event copy (`stamp`, `place`, `dates`, `line`) from a dedicated config file.

Never alter or autocorrect the user's name: scale it to fit on one line (down to 84 px), wrap to two or three lines at a smaller size if needed, and break inside words only as a last resort so 1-character and 60-character names both fit cleanly. Support Latin, Devanagari, Kannada, Malayalam, Tamil, Bengali, and RTL Urdu using `fontReady` (4-second timeout) before drawing, and truncate input at 60 grapheme clusters without splitting conjuncts.

Seed paper texture, stamp rotation, postmark, and scene selection deterministically from the name. Provide action buttons to download PNG, download a 3-second 10 fps 900×600 looping GIF under 5 MB (redrawing only the artwork rectangle after frame 1 and stepping down colour counts if needed), and share via `navigator.share` with download fallback. Yield between GIF encoding steps, update a progress bar and status region, focus the Cancel button during export, and support `AbortSignal` cancellation. Sniff output magic bytes to set the actual file extension. Respect `prefers-reduced-motion: reduce` by offering GIF download without auto-playing on the page. Keep all generation client-side with zero outbound network requests, provide descriptive canvas `alt`/`aria-label` text, and include a clear `<noscript>` fallback.

Verify in Chromium and WebKit: deterministic pixel output per name, multi-script and extreme-length layout bounds, valid PNG/GIF89a byte headers and frame counts, non-blocking GIF encoding and cancellation, keyboard navigation, axe compliance mid-export, zero horizontal overflow at 390 px, and zero outbound requests after load.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| 3:2 postcard layout | `CARD`, `layout()` in `postcard.core.js` | 1800×1200 pure layout calculator returning coordinates in Node. |
| Scene artwork inside mat | `SCENES` in `scenes.js`, `openPicture` | Renders scene into an off-screen canvas and crops via `coverRect`. |
| Config-driven event copy | `events/goa-oct-2026.js` | `{ stamp, place, dates, line }` passed to `mountPostcard(root, { event })`. |
| Adaptive name sizing and wrapping | `fitName`, `fitLines`, `breakLines` | Single line down to 84 px, 2–3 lines down to 56 px, word break fallback within 1056 px. |
| Multi-script and RTL support | `scriptOf`, `STACKS` | Detects script and RTL direction; cascades through font stacks per glyph. |
| Grapheme-safe 60-char cap | `normaliseName`, `graphemes` | Strips controls/bidi overrides and slices with `Intl.Segmenter`. |
| Deterministic per-name output | `seedFor`, `rng` | Hashes the normalised name to seed paper, stamp tilt, postmark, and scene. |
| Perforated stamp and postmark | `stampImage`, `postmarkInk` | Punches stamp perforations on an off-screen canvas and curves text with `arcText`. |
| 3-second looping GIF under 5 MB | `makeGif`, `GIF`, `gifTimes` | Draws base once, renders 30 frames, builds a shared palette, and steps down colours if over budget. |
| Artwork-only frame updates | `createGifEncoder().addFrame(indices, delay, rect)` | Encodes only the artwork bounding box after frame 1. |
| Non-blocking export | `breathe`, `addFrameSliced`, `indexSliced` | Yields via `MessageChannel` between sliced encoding steps. |
| Progress and cancellation | `onProgress`, `AbortSignal` | Reports `{ stage, done, total }` and aborts cleanly with `AbortError`. |
| Byte-verified filenames | `sniff`, `fileName` | Inspects magic bytes for PNG/GIF89a and sets extension accordingly. |
| Web Share with fallback | `deliver(out, { share: true })` | Uses `navigator.share({ files })` when supported, else triggers download. |
| Client-side privacy | Zero network calls | Loads static assets only; verified by network listener in checks. |
