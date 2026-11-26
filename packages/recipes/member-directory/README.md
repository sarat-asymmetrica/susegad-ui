# Member directory (recipe)

A filterable list of `<sg-person-card>` components supporting live text search and track checkboxes, with URL query sync for shareable views and a clear empty state.

## Usage

```html
<link rel="stylesheet" href="susegad/components/field/field.css">
<link rel="stylesheet" href="susegad/components/check/check.css">
<link rel="stylesheet" href="susegad/components/person-card/person-card.css">
<link rel="stylesheet" href="susegad/recipes/member-directory/recipe.css">

<div class="sg-directory" id="directory">
  <form class="sg-directory-filters" action="./">
    <sg-field>
      <label for="q">Search members</label>
      <input id="q" name="q" type="search" autocomplete="off">
    </sg-field>
    <fieldset class="sg-directory-tracks">
      <legend>Track</legend>
      <!-- one sg-check per track; value must match the card's data-track attribute -->
      <sg-check><label><input type="checkbox" name="track" value="AI for Kids"> AI for Kids</label></sg-check>
    </fieldset>
  </form>
  <p class="sg-directory-count" role="status">Showing 7 members</p>
  <ul class="sg-directory-list">
    <li><sg-person-card data-track="AI for Kids">…</sg-person-card></li>
  </ul>
  <div class="sg-directory-empty" hidden>
    <p>No matching members found. Try a shorter query or choose another track.</p>
  </div>
  <p class="sg-directory-share" hidden>This filtered view is saved in the URL. Copy the address to share these results.</p>
</div>

<script type="module">
  import { mountDirectory } from 'susegad/recipes/member-directory/recipe.js';
  await Promise.all(['sg-field', 'sg-check', 'sg-person-card'].map(t => customElements.whenDefined(t)));
  mountDirectory(document.getElementById('directory'));
</script>
```

## Behaviour

- **Text search:** Matches all query words against each member's name, role, and project description. Accents are normalised so `"fernandés"` matches `"Fernandes"`.
- **Track checkboxes:** Filters to checked tracks (`data-track` on `<sg-person-card>`); when none are checked, all tracks appear.
- **Combined filters:** Search queries and track checkboxes narrow results together live as the user types.
- **Shareable URL state:** `?q=aldona&track=AI%20for%20Kids` updates via `history.replaceState` (preserving Back navigation) and hydrates the controls on initial load.
- **Empty state:** Replaces empty lists with `"No matching members found. Try a shorter query or choose another track."`
- **Live result count:** Updates a `role="status"` element so screen readers hear count updates politely.

## Without JavaScript

All member cards render unfiltered with name, role, project, and profile link intact. A `<noscript>` note clarifies that interactive filters require JavaScript.

## Customising copy

Edit `STRINGS` in `recipe.js` to adjust the result count (`"Showing 7 members"`), empty-state message, and URL sharing hint.
