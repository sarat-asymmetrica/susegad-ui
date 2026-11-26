# Venue (recipe)

Venue location, landmark directions, transit notes, accessibility details, and device-appropriate map links without third-party map embeds or external scripts.

The venue name, address, directions, and transit notes in `index.html` are **sample content** using central Panjim coordinates. Replace them with your real venue details.

## Usage

```html
<link rel="stylesheet" href="susegad/recipes/venue/recipe.css">

<section class="sg-venue" id="venue" aria-labelledby="venue-h"
         data-lat="15.4989" data-lng="73.8278" data-name="Mandovi Riverside Hall">
  <h2 id="venue-h">Venue</h2>

  <p class="sg-venue-name">Mandovi Riverside Hall</p>
  <address class="sg-venue-address">Riverfront Road, Panjim (Panaji), Goa 403001</address>

  <h3>Directions</h3>
  <p class="sg-venue-landmarks">Behind the Old Secretariat, facing the river. …</p>

  <p class="sg-venue-maps">
    <a class="sg-venue-link" data-map="app" href="geo:15.4989,73.8278?q=15.4989,73.8278(Mandovi%20Riverside%20Hall)">Open in maps app</a>
    <a class="sg-venue-link sg-venue-link-web" data-map="web" href="https://www.google.com/maps/search/?api=1&amp;query=15.4989,73.8278">Open in web map</a>
  </p>

  <section class="sg-venue-ways" aria-labelledby="ways-h">
    <h3 id="ways-h">Getting there</h3>
    <ul>
      <li><strong>Bus:</strong> …</li>
      <li><strong>Ferry:</strong> …</li>
      <li><strong>Car:</strong> …</li>
    </ul>
  </section>

  <section class="sg-venue-access" aria-labelledby="access-h">
    <h3 id="access-h">Access</h3>
    <dl>
      <div><dt>Step-free entrance</dt><dd>Yes, through the side gate. No steps.</dd></div>
      <div><dt>Lift</dt><dd></dd></div>  <!-- empty: hidden automatically -->
    </dl>
  </section>
</section>

<script type="module">
  import { mountVenue } from 'susegad/recipes/venue/recipe.js';
  mountVenue(document.getElementById('venue'));
</script>
```

The demo includes an inline SVG locator illustration showing the river, road, landmark, bus stop (`sg-loc-stop`), and walking path (`sg-loc-walk` over a surface-coloured `sg-loc-walk-halo` maintaining 3:1 contrast). It is decorative (`aria-hidden="true"`), optional, and duplicates information already stated in text. Removing `<figure class="sg-venue-locator">` collapses the header to a single column. Every SVG class in the locator has a matching CSS rule in `recipe.css`; custom shapes must also define fill or stroke rules to avoid black user-agent defaults.

## Writing directions & transit copy

- **Landmark directions:** Write clear conversational cues people use on a phone call (such as `"Behind the Old Secretariat, facing the river. Enter through the yellow gate with blue tiles."`) rather than terse gate numbers.
- **Getting there:** List bus, ferry, and car options with nearby transit landmarks and approximate walking times.

## Map links

Specify coordinates once via `data-lat`, `data-lng`, and `data-name`. `mountVenue()` populates both links:

| Link | Target | Behaviour |
|---|---|---|
| **Open in maps app** (`data-map="app"`) | `geo:` URI on Android, Apple Maps on iOS/iPadOS; hidden elsewhere | Launches the device's native maps app with a labelled pin where supported |
| **Open in web map** (`data-map="web"`) | Standard Google Maps URL | Works everywhere, and appears alone on desktop browsers where `geo:` may have no handler |

Static `href` attributes in HTML remain intact as the no-JS baseline, or you can precompute links at build time with `venueLinks({ lat, lng, name }, { ua })`. Both links meet the 44 px minimum tap target height and retain clear underlines.

Device routing (`isApple`, `venueLinks`) is unit-tested against user-agent strings; live handoffs to native iOS/Android maps apps require on-device verification.

## Access rows

Populate only confirmed accessibility features and leave unconfirmed rows blank. Empty rows hide automatically, and if every row is empty the entire **Access** section hides. With JavaScript, whitespace-only `<dd>` elements are treated as empty; without JavaScript, CSS `:has(> dd:empty)` hides strictly empty `<dd></dd>` tags.

## Registers

| Register | Presentation |
|---|---|
| `quiet` | Outlined square-cornered links, hairline locator without fills, hairline dashed walking route |
| `warm` | Softly filled rounded links, tinted river and hall blocks |
| `playful` | Pill links, bolder strokes, dotted walking route, handwritten locator labels |

## Touch & focus states

Links respond immediately on press with no enter transition (`quiet`: 1 px settle and background wash; `warm`: darker ink shade; `playful`: `scale(0.97)` with wash). Under `prefers-reduced-motion`, colour feedback remains without movement. Focus rings appear consistently on keyboard navigation.

## Without JavaScript

All address, directions, transit, access, and map link markup renders cleanly and remains functional without client scripts.
