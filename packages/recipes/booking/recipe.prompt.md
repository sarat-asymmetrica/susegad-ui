# Booking

*Four-step homestay booking flow with deterministic rate-card pricing, OTP phone confirmation, and signed date holds.*

## Prompt

Build a four-step homestay booking form using Susegad UI components. Wrap a native `<form>` in `<sg-form>` and `<sg-stepper>` with four fieldsets: dates (`<sg-date-range>` with season ribbon), guests and room (`<sg-select>`, `<sg-combobox>`, and required `<sg-radio-group>` for Whole house, Sotão, Balcão, or Quintal), your details (`<sg-field>` for name and mobile number plus `<sg-otp>` for a 6-digit verification code), and confirm and hold (required `<sg-check>` for house rules, `<sg-toggle>` for breakfast, and `<sg-signature>`). Since the rate card prices only the whole house, omit totals for individual rooms and state that the host will confirm pricing by reply. Without JavaScript, display all four steps stacked and validate/submit via `POST` to a static confirmation page (never `GET`, keeping PII out of URLs), hiding script-only OTP controls and providing clear `<noscript>` guidance.

Pair the form with a live quote sidebar calculated solely by the booking kernels: nightly breakdown by rate band, rooms subtotal, 18% GST as a separate line item, total, and refundable deposit in rupees with Indian lakh grouping. Show GST inclusivity and provisional status explicitly. Block advancing past dates when the kernels refuse a stay, displaying the reason in plain user-facing language. Verify the phone number with a seeded demo OTP displayed on the page so nothing leaves the browser, blocking step 3 until the entered code matches. On valid submission, resolve immediately with the stay summary and a demo-mode notice, stamping "Held" in warm and playful registers. Announce only quote total or refusal changes via a single polite live region, respect `prefers-reduced-motion`, and style every component from the active register.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Guided multi-step navigation | Four-step `<sg-stepper>` | Validates each `<fieldset>` via native constraint validation, focuses the next `<legend>`, and routes submit errors back to their step. |
| `<sg-stepper>` inside `<sg-form>` | Component composition | Stepper controls step visibility and per-step checks; `<sg-form>` handles submission, error summaries, and stamp feedback. |
| Full no-JS fallback | Progressive enhancement | All fieldsets remain in the form; JS injects "Send code" and reveals `<sg-otp>` only when scripts run. |
| Kernel-driven pricing | Single source of truth | `quote()` computes nightly rates; `quoteView()` groups and formats them in sync with `<sg-date-range>`. |
| User-friendly refusal errors | Custom validity | `<sg-date-range>` maps kernel refusal codes to human sentences on the departure input so Next halts with browser messaging. |
| Whole-house-only pricing | Room state guard | `quoteView()` returns `state: 'room'` with no totals for single-room selections while preserving stay-rule checks. |
| Client-side demo OTP | Seeded code helper | `codeFor(seed, phone, attempt)` generates a deterministic 6-digit code displayed in a status note. |
| Phone confirmation gate | Constraint validation | Blocks step 3 until a code is sent and the typed digits (supporting Devanagari, Kannada, and full-width numerals) match. |
| Immediate demo response | Synchronous resolution | `sg-submit` resolves immediately with no artificial delay timers. |
