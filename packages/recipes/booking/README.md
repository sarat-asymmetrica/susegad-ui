# Booking

The Casa Exemplo booking flow rebuilt with Susegad UI components: four steps (dates, guests and room, contact details, confirm and hold), transparent nightly pricing, OTP phone verification, and a signed date hold. Runs in demo mode without transmitting or storing personal data.

| Step | Components | Inputs |
|---|---|---|
| Stepper shell | `<sg-stepper>` inside `<sg-form>` | Step-by-step navigation with Back/Next and per-step validation; renders all fieldsets stacked when JavaScript is disabled |
| Dates | `<sg-date-range prices>` | Arrival and departure on a calendar aware of booked nights, turnover mornings, and seasonal rate bands |
| Guests and room | `<sg-select>`, `<sg-combobox>`, `<sg-radio-group>` | Guests (1–6), optional origin city, and room selection (Whole house, Sotão, Balcão, or Quintal; individual room names pending host confirmation) |
| Your details | `<sg-field>`, `<sg-otp>` | Full name, mobile number, and 6-digit verification code |
| Confirm and hold | `<sg-check>`, `<sg-toggle>`, `<sg-signature>` | House rules agreement (required), optional daily breakfast, and typed signature |
| Summary card | Quote sidebar | Nightly breakdown by rate band, rooms subtotal, GST line item, total, and refundable deposit |

Submitting resolves `<sg-form>` with a "Held" stamp (and "Demo" sub-label in warm/playful registers). Remove `STRINGS.heldDetail` in production.

## Files

| File | Purpose |
|---|---|
| `booking.core.js` | Pure quote formatting (grouped nights, rooms, GST, total, deposit, provisional flags), hold copy, and seeded 6-digit OTP verification supporting multi-script digits. |
| `recipe.js` | DOM wiring: `mountBooking(root, { rates, blocks, seed })`, `renderQuote(card, view, reasons)`, and phone verification handler. |
| `recipe.css` | Layout, quote sidebar, and step styles. |
| `held.html` | Static POST fallback target when JavaScript is disabled. |
| `index.html` | Demo page reading `?register`, `?theme`, and `?palette`. |
| `recipe.test.js` | Node unit tests verifying hand-calculated quotes and OTP logic. |
| `recipe.check.mjs` | Playwright browser checks covering no-JS submission, validation, OTP flow, and signed holds. |
| `form-check.json` | Valid sample inputs for `tools/form-check.mjs` (excluded from CLI copies). |

## Integration

Copy the form and quote sidebar markup from `index.html`, then mount:

```js
import { mountBooking } from './susegad/recipes/booking/recipe.js';
const tags = ['sg-form', 'sg-stepper', 'sg-date-range', 'sg-select', 'sg-combobox', 'sg-radio-group', 'sg-check', 'sg-field', 'sg-otp', 'sg-toggle', 'sg-signature'];
await Promise.all(tags.map(t => customElements.whenDefined(t)));
mountBooking(document.getElementById('booking'), {
  blocks: [{ arrival: '2026-11-13', departure: '2026-11-16', kind: 'booking' }],
});
```

For production deployment, replace the two demo hooks:

- **OTP delivery:** Replace the inline demo code display in `mountBooking` with a server-side SMS dispatch and verification endpoint.
- **Hold submission:** Replace the immediate `sg-submit` resolution with a `fetch` call to your backend, resolving with `{ message, stamp: 'Held' }` or rejecting with an error message.

## Pricing rules

- Calculations come directly from the booking kernels: grouped nightly rates, rooms subtotal, 18% GST (or "None below ₹7,500/night"), total, and deposit in Indian lakh grouping.
- Provisional flags propagate from the rate card to the UI whenever rates or deposits are marked provisional, and GST mode (inclusive vs exclusive) is stated explicitly.
- Unavailable date ranges display "Unavailable for selected dates" and the specific rule violation without rendering a total or deposit.
- Without JavaScript, the sidebar notes that the host confirms pricing by reply, and minimum stay rules (3 nights, 4 over Christmas week) appear under the dates.
- Selecting a single room rather than the whole house omits total figures and notes that the host will confirm room pricing by reply.
- Phone verification blocks advancing past step 3 until the entered 6-digit code matches the generated demo code.

## Without JavaScript

All four fieldsets render sequentially with native HTML constraints (`min`/`max` dates, `<select>`, `<datalist>`, radio buttons, checkboxes, and required signature). Submitting posts via `POST` (never `GET`, keeping PII out of URLs and logs) to `held.html`; update `action` to your backend route in production. The Send code control and OTP input remain hidden because SMS verification requires scripts.

## Accessibility

- `<sg-stepper>` moves focus to each step's `<legend>` and announces step progress ("Step 2 of 4"); Next focuses the first invalid field with native error messaging.
- A polite live region announces only quote total changes rather than repeating the entire card on unrelated field edits. Refusal reasons are announced once by the calendar widget.
- The quote card is an `aside` with `<dl>` line items.
- Each component provides full keyboard and screen-reader support (calendar grid, combobox listbox, radio group, OTP inputs, and signature path).

## Verify

```sh
node --test packages/recipes/booking/recipe.test.js
node packages/recipes/booking/recipe.check.mjs
MSYS_NO_PATHCONV=1 node tools/form-check.mjs --url /packages/recipes/booking/index.html
MSYS_NO_PATHCONV=1 node tools/form-check.mjs --url /packages/recipes/booking/index.html --no-js
MSYS_NO_PATHCONV=1 node tools/matrix.mjs --url /packages/recipes/booking/index.html --jobs 1
MSYS_NO_PATHCONV=1 node tools/matrix.mjs --url /packages/recipes/booking/index.html --jobs 1 --no-js
MSYS_NO_PATHCONV=1 node tools/axe.mjs --url /packages/recipes/booking/index.html
MSYS_NO_PATHCONV=1 node tools/axe.mjs --url /packages/recipes/booking/index.html --no-js
```
