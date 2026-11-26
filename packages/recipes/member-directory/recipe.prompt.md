# Member directory (recipe)

Build a member-directory recipe that filters `<sg-person-card>` components live by search query and track using Susegad UI components: `<sg-field>` for search input, `<sg-check>` for track checkboxes, and `<sg-person-card>` for each member. Match all query words across name, role, and project description with accent folding (`"fernandés"` matches `"Fernandes"`). Filter by checked tracks (`data-track`), defaulting to all tracks when none are checked (`AI for Senior Citizens`, `AI for Kids`, `Tech for Good`, `Builders Moving to Goa`, `Workshops for Founders`). Persist filter state in URL query parameters (`?q=aldona&track=AI%20for%20Kids`) via `history.replaceState`, hydrate controls from the URL on load, and display a sharing hint when filters are active. Update a `role="status"` count (`"Showing 7 members"`) and show `"No matching members found. Try a shorter query or choose another track."` when zero results match. Without JavaScript, display all cards unfiltered with a `<noscript>` note explaining that filters require JavaScript.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Extract searchable text from card DOM | Pure core | `personOf(card)` reads the heading, `.sg-person-role`, `.sg-person-building`, and `data-track`. |
| Accent-insensitive search | Unicode normalisation | `fold(t)` lowercases and strips combining diacritics via `normalize('NFD')`. |
| Multi-word AND matching | Pure filter | `filterPeople(people, { q, tracks })` verifies every query token appears in the card text; tested in Node. |
| Empty track selection shows all | Pure filter | `tracks: []` matches all cards; selected checkboxes filter to matching tracks. |
| Shareable URL query state | Query serialisation | `stateOf(params)` and `stateToQuery(state)` parse and write `?q` and comma-joined `?track` via `history.replaceState`. |
| Live filtering | Event wiring | Listens for `input` on the search box and `change` on checkboxes, preventing form submission. |
| Accessible result count | `role="status"` | `.sg-directory-count` updates live text without per-keystroke focus interruption. |
| Informative empty state | Conditional block | `.sg-directory-empty` reveals actionable suggestions when zero cards match. |
| No-JS fallback | `<noscript>` disclosure | All cards render visible; `<noscript>` explains that filters require JavaScript. |
| Sample data | Placeholder profiles | Seven sample community profiles around Aldona across all five tracks. |

## Accessibility

- Search input uses an explicit `<label for>`; track checkboxes are native `<input type="checkbox">` controls inside a `<fieldset>` with `<legend>`.
- Result counts announce via `role="status"`.
- Non-matching cards receive `hidden` so they leave the tab order cleanly.
- The sharing hint renders as standard text whenever a filter is active.
- Without JavaScript, all content stays visible and the `<noscript>` note clarifies filter behaviour.
