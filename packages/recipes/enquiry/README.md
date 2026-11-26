# Contact & enquiry form

The Casa Exemplo enquiry form built with Susegad UI components. Runs in demo mode without sending or storing form data.

It composes:

| Component | Purpose |
|---|---|
| `<sg-form>` | Native form wrapper handling validation, error summaries, focus management, and submission state ("Sending", "Sent") |
| `<sg-field>` | Ruled single-line inputs and notebook-ruled textarea |
| `<sg-field-note>` | Host-voiced validation errors and the group-size helper note |
| `<sg-select>` | Guest count selector (1–6, or "More than 6" which triggers an advisory note) |
| `<sg-combobox>` | Origin city autocomplete matching aliases and regional scripts ("Bombay", "मुंबई", "Bangalore", "ಬೆಂಗಳೂರು") |
| `<sg-stamp>` | "Not sent · Demo" stamp rendered in warm and playful registers |
| `<sg-loader>`, `<sg-toast-region>` | Loading indicator and error notifications for live endpoints |

## Files

| File | Purpose |
|---|---|
| `index.html` | Demo page defaulting to the `casa` palette; supports `?register`, `?theme`, and `?palette`. |
| `recipe.js` | Side-effect-free module exporting `mountEnquiry(sgForm, send)`, `mountGroupHint(select, note)`, `answer()`, and `STRINGS`. |
| `demo.js` | Demo wiring mounting the demo handler and group-size hint on `index.html`. |
| `recipe.css` | Page layout, two-column row, and demo banner styles. |
| `facade.svg` | Static front-elevation line drawing (16 KB), displayed in warm and playful registers. |
| `facade.scene.mjs`, `facade.bake.mjs` | Elevation stroke generator and bake script (`node packages/recipes/enquiry/facade.bake.mjs`). |
| `sent.html` | Static POST fallback target when JavaScript is disabled. |
| `enquiry.check.mjs` | Playwright browser checks for keyboard flow, validation copy, zero network leaks, and no-JS submission. |

## House facade artwork

In warm and playful registers, the heading column renders the front elevation of Casa Exemplo (gable, oculus, teak door, arched windows, and potted plants) as static linework derived from the villa elevation (`elevation.js`).

`facade.svg` is applied as a CSS `mask` using `--sg-ink` in warm and `--sg-accent-text` in playful across light and dark themes with zero JavaScript. It carries `aria-hidden="true"` and is hidden in `quiet` and `forced-colors`. Update `facade.scene.mjs` and re-run `facade.bake.mjs` to customise the elevation.

## Without JavaScript

The underlying `<form action="./sent.html" method="post">` uses native HTML constraints:

- `required` on name and contact;
- a contact `pattern` accepting email addresses or phone numbers with spaces/hyphens in ASCII or Indian numerals (`\p{Nd}`); with JavaScript active, `toAsciiDigits` normalises digits to ASCII on input;
- a `<select>` for guest count (1–6 or "More than 6", avoiding invalid-state errors for larger enquiries);
- a native `<input list>` backed by `<datalist>` for origin cities.

When JavaScript is off, the browser validates fields natively (using `title` as the pattern hint) and submits via `POST` to `sent.html`, keeping personal details out of URLs and server logs.

## Production integration

Import `recipe.js` directly without `demo.js` and supply your own `send` handler:

```js
import { mountEnquiry, mountGroupHint } from './susegad/recipes/enquiry/recipe.js';

mountGroupHint(document.getElementById('f-group'), document.getElementById('f-group-note'));

mountEnquiry(document.querySelector('sg-form.enquiry__form'), async data => {
  const r = await fetch('/enquire', { method: 'POST', body: data });
  if (!r.ok) throw new Error(`Server responded with ${r.status}`);
  return { message: 'Sent. The host will reply within a day.', stamp: 'Sent' };
});
```

Point the form `action` at the same endpoint for the no-JS path, then remove the demo notice and `sent.html`. While your promise is pending, `<sg-form>` shows "Sending" and then updates to "Sent" or displays the error while preserving all entered values.
