# Studio home

An independent software studio's home page composed from seven components: `site-nav`, `now-note` (with `badge`), `postcard` (with status `badge`), `quote`, `chat-thread` containing a `voice-note`, and `reach`. A single sample banner at the top notes that names, figures, and copy are placeholders to replace.

Open it with `?register=quiet`, `warm`, or `playful` (via the banner links), and `&theme=dark`.

## How it works

`index.html` is static HTML, matching what an Astro build outputs. The conversation thread is pre-rendered with `renderThread()` (redacting the contact name and phone number at build time), and the contact links use `waLink()` and `mailtoLink()`. All content is readable without JavaScript; with JavaScript disabled, it renders in the quiet register.

## Checks

`recipe.check.mjs`: runs axe across all three registers, light and dark themes, and with JavaScript disabled; verifies every component receives its skin, zero console/page errors, no `play()` calls before user interaction, no redacted text in the DOM, and no horizontal overflow at 390 px.
