# Room details

## The prompt

Build a guest-facing room details card composed from `<sg-skeleton>` and `<sg-badge>`. Fetch room data via `load(id) → Promise<room>`, backed in the demo by a pure, seeded mock source (`source.js`) with three rooms (Garden room, Balcão suite, and The whole house) plus controllable failure injection (`failNext()`). Manage loading via a pure state machine (`idle`, `loading`, `loaded`, `failed`) that tracks request IDs so stale responses never overwrite newer loads. Display `<sg-skeleton busy shape="card" label="room details">` while loading; once resolved, append the room markup beside the skeleton internals and clear `busy` so screen readers hear completion while `warm`/`playful` ink the outlines in. Render a token-coloured inline SVG view, room title, `<sg-badge>` availability status (`"2 rooms left"` warning, `"Available"` success, `"Fully booked"` neutral), capacity and bed counts, Indian-grouped rupee pricing (`₹1,25,000`), and included amenities. On failure, hide `<sg-skeleton>` without clearing `busy` (preventing false arrival announcements) and show `"Unable to load room details. Check your connection and try again."` in a `role="alert"` container with a **Try again** button that focuses the card (`tabindex="-1"`) before retrying. Never hold the skeleton on an artificial timer. Delegate visual register differences (`quiet`, `warm`, `playful`) and `prefers-reduced-motion` behaviour directly to the child components. Replace **Select dates** with **Enquire about other dates** when fully booked, label the card via `aria-labelledby`, and use native `<button>` elements for actions.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Seeded simulated latency | Dependency-injected `wait(ms)` | Production uses `setTimeout`; unit tests pass an instant promise while keeping deterministic seeded delays. |
| Ignore stale network responses | Monotonic request IDs | Each load increments `request`; `reduce()` discards `loaded`/`failed` events with mismatched IDs. |
| Compose inside skeleton | Non-destructive append | Appends `.room__body` inside `<sg-skeleton>` alongside its status line and drawing layer instead of wiping children. |
| Prevent false arrival on failure | Hide without clearing `busy` | Hiding `<sg-skeleton>` while `busy` stays true stops `"loaded"` screen-reader announcements on error. |
| Indian rupee digit grouping | `Intl.NumberFormat('en-IN')` | Formats `125000` as `₹1,25,000` and `12500000` as `₹1,25,00,000` natively. |
| Register-driven styling | Skin delegation | `<sg-skeleton>` and `<sg-badge>` read `data-register` and load their active skin automatically. |
| Preserve focus on retry | Focus card container | Clicking **Try again** removes the button on reload, so `card.focus()` moves focus cleanly to the `tabindex="-1"` card. |
