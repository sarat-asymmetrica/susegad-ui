# Room details

A guest-facing room card for a homestay booking page. Displays a layout-preserving skeleton until data loads (animating outlines in `warm` and `playful`), then renders an illustrated room view, room name, capacity and bed count, rupee rate with Indian digit grouping, included amenities, and an availability badge. On network failure, it surfaces a clear alert with a **Try again** button.

It composes two library components:

| Component | Role |
|---|---|
| `<sg-skeleton>` | Layout placeholder visible from mount until the request resolves |
| `<sg-badge>` | Availability indicator (`"2 rooms left"` warning, `"Available"` success, `"Fully booked"` neutral) |

## Files

| File | Role |
|---|---|
| `source.js` | Pure, seeded mock data source with three rooms, simulated latency, and controllable failures (`failNext()`). Replace with any `load(id) → Promise<room>` adapter. |
| `room.core.js` | Pure copy (`STRINGS`), rupee formatter, availability helper, load state machine, and view selector. |
| `recipe.js` | DOM mounting (`mountRoomDetails(card, { source, room })`) and static state preview helper (`stillRoom`). |
| `recipe.css` | Card layout, illustrated SVG frame, and typography using design tokens. |
| `index.html` | Interactive demo with a live card, network simulation controls, and static state gallery. |
| `recipe.test.js` | Unit tests for the data source, formatting, state machine, and view output. |

## Adding to a page

```html
<link rel="stylesheet" href="susegad/tokens/fonts.css">
<link rel="stylesheet" href="susegad/tokens/tokens.css">
<link rel="stylesheet" href="susegad/components/skeleton/skeleton.css">
<link rel="stylesheet" href="susegad/components/badge/badge.css">
<link rel="stylesheet" href="susegad/recipes/room-details/recipe.css">

<article class="room" data-room="garden"></article>

<script type="module">
  import { mountRoomDetails } from './susegad/recipes/room-details/recipe.js';
  const source = { load: id => fetch(`/api/rooms/${id}`).then(r => (r.ok ? r.json() : Promise.reject(new Error(r.statusText)))) };
  mountRoomDetails(document.querySelector('.room'), { source });
</script>
```

Your adapter should resolve `{ name, summary, sleeps, beds: { double, single }, rate, per: 'night' | 'week', included: [...], left }`. Card styles live in `recipe.css` and can be customised or replaced.

## Behaviour & guarantees

- `<sg-skeleton>` renders as soon as loading begins and remains visible until the promise settles, with no artificial minimum delay.
- Stale responses are ignored via request IDs so rapid **Reload** clicks never overwrite newer requests with older data.
- On failure, the skeleton is hidden while keeping `busy` set so screen readers never receive a false `"loaded"` announcement; the error message renders in a `role="alert"` container alongside **Try again**.
- Clicking **Try again** returns focus to the card container (`tabindex="-1"`) before removing the retry button.
- Rates format with `Intl.NumberFormat('en-IN')`: `₹3,200` per night, `₹1,25,000` per week.
- Availability always leads with clear text (`"Fully booked"`), reinforced by badge tone and shape. Fully booked rooms replace **Select dates** with **Enquire about other dates**.

## Registers

Visual presentation comes from `<sg-skeleton>` and `<sg-badge>`: `quiet` shows flat blocks and cross-fades to details; `warm` sketches the card in pencil and inks outlines on load; `playful` adds colour and a subtle rhythmic wobble while loading. Under `prefers-reduced-motion`, details appear immediately.
