# Venue (recipe)

Build a venue recipe for an event page without third-party map embeds, iframes, or external scripts. Display the venue name, address, and conversational landmark directions (`"Behind the Old Secretariat, facing the river. Enter through the yellow gate with blue tiles; the hall entrance is the second door on the left."`), paired with two map links: **Open in maps app** (`geo:` URI on Android with URL-encoded parentheses in the pin label, Apple Maps on iOS/iPadOS, and hidden on desktop) and **Open in web map** (standard Google Maps URL everywhere). Style both links with underlines, a 44 px minimum tap target height, immediate `:active` press feedback across registers, and visible focus rings. Include a **Getting there** transit list (bus, ferry, car) and an **Access** definition list (`<dl>`) where empty or whitespace-only rows hide automatically, hiding the whole section via CSS `:has()` if all rows are empty. Optionally pair with an `aria-hidden` inline SVG locator illustration whose text labels and routes match the prose. Support `quiet`, `warm`, and `playful` registers via design tokens, keeping static HTML `href` values intact for no-JS users.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Native maps app deep-link | `geoUri({ lat, lng, name })` | Formats `geo:15.4989,73.8278?q=15.4989,73.8278(Name)` with escaped brackets for Android pin labels. |
| Universal web fallback | `mapsUrl({ lat, lng })` | Generates `https://www.google.com/maps/search/?api=1&query=…`. |
| iOS / iPadOS detection | `isApple(ua, touchPoints)`, `appleMapsUrl(...)` | Routes Safari on iPhone and iPad (including desktop-UA iPads with touch points) to Apple Maps. |
| Desktop link cleanup | `venueLinks(...)` returning `app: null` | Hides the `geo:` link on desktop browsers so only the web map link remains visible. |
| Single source of coordinates | `mountVenue(root)` | Reads `data-lat`, `data-lng`, and `data-name` to update `[data-map="app"]` and `[data-map="web"]`, leaving static fallbacks intact if invalid. |
| Build-time link generation | `venueLinks(venue, { ua })` | Pure helper usable in Node build scripts as well as client hydration. |
| Hide empty access rows | CSS `:has()` + JS trim | `dl > div:has(> dd:empty)` and `.sg-venue-access:not(:has(dd:not(:empty)))` hide empty entries cleanly. |
| Token-themed locator graphic | Inline SVG + CSS classes | Styled exclusively via tokens with `aria-hidden="true"`. |
| Accessible 44 px links | `min-height: 44px`, `display: inline-flex` | Immediate `:active` feedback with zero entry transition and visible focus outlines. |

## Accessibility

- All directions, address, transit, and access details live in semantic text; the SVG locator is `aria-hidden="true"`.
- Map links are standard `<a href>` elements with clear labels, 44 px minimum height, and keyboard focus rings.
- Empty access rows are omitted from rendering so screen readers never announce blank definitions.
- Zero third-party iframes or external scripts prevents embedded focus traps.
