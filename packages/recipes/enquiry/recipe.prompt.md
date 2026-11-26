# Contact & enquiry form

*Accessible guesthouse enquiry form with full no-JS fallback and clear demo-mode behaviour.*

## Prompt

Rebuild the Casa Exemplo contact & enquiry form using Susegad UI components. Place the heading ("Questions or custom dates?") and intro copy beside a native `<form>` wrapped in `<sg-form>` with `<sg-field>` inputs: name (required), phone or email (required, validated by pattern with a WhatsApp reply hint), travelling from (`<sg-combobox>` matching older city names and regional scripts such as Bombay, मुंबई, Bangalore), preferred dates, guests (`<sg-select>` for 1–6 or "More than 6"), occasion, and additional notes (ruled textarea).

Provide custom `<sg-field-note>` validation messages. When "More than 6" is selected, display a non-blocking hint ("The house sleeps 6. Add your details below and we will see what is possible.") without marking the field invalid. Clearly label demo mode above the submit button, and on submission resolve immediately with a demo-mode message and a "Not sent" stamp in warm/playful registers without making network requests.

With JavaScript disabled, validate natively and submit via `POST` (never `GET`) to a static demo confirmation page. Adapt styling to the active register (`quiet`, `warm`, `playful`) using the `casa` palette tokens, verify full keyboard and screen-reader navigation, and render the static house front-elevation SVG mask under the intro column in warm and playful registers (`aria-hidden="true"`, hidden in `quiet`).

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Susegad UI composition | Component imports | Imports `field.js`, `field-note.js`, and `form.js`; `recipe.js` exports side-effect-free helpers while `demo.js` mounts demo behaviour. |
| Phone or email validation | Native pattern | `pattern="[^@\s]+@[^@\s]+\.[^@\s]+|\+?\p{Nd}[\p{Nd} \-]{7,15}"` works with and without JS; `<sg-field-note>` and `title` display hints. |
| Non-blocking group hint | Advisory `<sg-field-note>` | `mountGroupHint()` updates a `tone="hint"` note for `7+` without setting invalid state. |
| Alias & script search | Combobox datalist | `<option data-aliases="Bombay, मुंबई">` works in `<sg-combobox>` and native `<datalist>`. |
| Clear demo-mode notice | Pre- and post-submit copy | Notice above Submit and status response both state no data is transmitted; checks assert zero POST requests. |
| Immediate demo resolution | Synchronous promise | `answer()` resolves directly to `sent` with no artificial loading delay. |
| Safe no-JS submission | `POST` form fallback | Posts to `sent.html` via `method="post"`, keeping PII out of URLs. |
| Register-driven appearance | Token styling | Components read `data-register` automatically. |
| Static house elevation | Baked SVG CSS mask | `facade.bake.mjs` compiles `facade.scene.mjs` into `facade.svg` (< 20 KB), styled via CSS mask over `--sg-ink` / `--sg-accent-text`. |
| Default Casa palette | Theme tokens | `data-palette="casa"` on `<html>`, overridable via `?palette=`. |
