# Speakers (recipe)

A responsive grid of `<sg-person-card>` components for event speakers, adapted from `member-directory`. Each card displays a speaker's name, role and organisation, a one-line talk summary, and the **talk title linked to its slot in the `agenda` recipe**. An optional row of track checkboxes filters the grid and syncs the selection to the URL query string.

The speakers, organisations, and talks in `index.html` are **sample content**. Replace them with confirmed speakers before publishing.

## Usage

```html
<link rel="stylesheet" href="susegad/components/check/check.css">
<link rel="stylesheet" href="susegad/components/person-card/person-card.css">
<link rel="stylesheet" href="susegad/components/bloom/bloom.css">
<link rel="stylesheet" href="susegad/recipes/speakers/recipe.css">

<section class="sg-speakers" id="speakers" aria-labelledby="speakers-h">
  <h2 id="speakers-h">Speakers</h2>

  <!-- optional: omit this form for an unfiltered speaker grid -->
  <form class="sg-speakers-tracks-form">
    <fieldset class="sg-speakers-tracks">
      <legend>Track</legend>
      <div class="sg-speakers-tracks-row">
        <sg-check><label><input type="checkbox" name="track" value="AI for Kids"> AI for Kids</label></sg-check>
      </div>
    </fieldset>
  </form>
  <p class="sg-speakers-count" role="status">Showing 7 speakers</p>

  <ul class="sg-speakers-list">
    <li><sg-person-card data-track="AI for Kids">
      <article aria-labelledby="sp1">
        <h3 id="sp1">Priyanka Naik</h3>
        <p class="sg-person-role">Teacher, Aldona Learning Circle</p>
        <p class="sg-person-building">Reads Konkani picture books aloud and pauses for children to respond.</p>
        <!-- talk title linked to its <li class="sg-session"> id in the agenda -->
        <p class="sg-person-link"><a href="#storybook-reader">Konkani voice-interactive storybook reader</a></p>
      </article>
    </sg-person-card></li>
  </ul>

  <div class="sg-speakers-empty" hidden><p></p></div>
</section>

<script type="module">
  import { mountSpeakers } from 'susegad/recipes/speakers/recipe.js';
  await Promise.all(['sg-check', 'sg-person-card', 'sg-bloom'].map(t => customElements.whenDefined(t)));
  mountSpeakers(document.getElementById('speakers'));
</script>
```

On a single-page event site, talk links point directly to `#storybook-reader`. The demo separates speakers and agenda across two pages (`../agenda/index.html#storybook-reader`), which is why `registry.json` lists `agenda` as a dependency.

## Behaviour

- **Track filtering:** Checkboxes narrow the grid to matching `data-track` cards; when none are checked, all speakers appear.
- **Shareable URL state:** `?track=AI%20for%20Kids,Tech%20for%20Good` updates via `history.replaceState` and hydrates on load without touching `?register`, `?lang`, `?utm_*`, or `#hash` (`urlWithTracks()`).
- **Live count & empty state:** `.sg-speakers-count` uses `role="status"` to announce updated totals once per filter change, while `.sg-speakers-empty` displays the fallback message when zero speakers match.
- **Without JavaScript:** All speakers remain visible, talk links work normally, and a `<noscript>` note explains that track filtering requires JavaScript.

## Default bloom avatars

Speakers without a photo receive a deterministic zendu marigold (`<sg-bloom kind="zendu" seed-from="Priyanka Naik">`) inside the card's `aria-hidden` avatar disc. Because it is seeded by the speaker's name, each name renders a consistent, distinct flower. The bloom carries no label or accessible text because the speaker's name is already in the heading. In `quiet` it renders as monochrome stipple dots; `warm` uses marigold colours; `playful` animates growth on scroll into view (disabled under `prefers-reduced-motion`).

Only add an `img.sg-person-photo` element (see `person-card` docs) when you have recorded photo consent; the bloom disc steps aside automatically when a real photo is present.

Without JavaScript, no avatar disc is generated, leaving the speaker's name, role, talk summary, and session link cleanly readable.

To customise or disable the avatar hook:

```js
mountSpeakers(root, { avatar: (card, { name, seed }) => customNode }) // custom avatar node
mountSpeakers(root, { avatar: null })                                 // keep initials everywhere
```

Returning `null` from `avatar()` preserves initials for that specific card.

## Registers

Visual styling comes from `<sg-person-card>` (`quiet`: hairline border and plain disc; `warm`: elevated card with handwritten initials; `playful`: tinted disc and subtle seeded tilt). The recipe adds only the responsive grid layout and ensures talk links meet the 44 px minimum tap target height.

## Localisation

The speaker count and empty-state strings live in `recipe.strings.js` (`BY_LANG`, covering `en`, `gom-Deva`, and `gom-Latn`, per decision 0025). Strings follow the nearest `lang` attribute; if a key is missing for a locale, it falls back to English tagged with `lang="en"` for screen-reader pronunciation. Leave `.sg-speakers-empty > p` empty in HTML so `mountSpeakers()` populates it in the active language. Speaker names, roles, talk titles, and tracks remain authored directly in your HTML (`?lang=gom-Deva` previews the Konkani UI strings on the demo page).
