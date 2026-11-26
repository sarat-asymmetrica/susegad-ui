# Speakers (recipe)

Build a speakers grid recipe for an event page using `<sg-person-card>`, adapted from `member-directory`. Each card renders a heading for the speaker's name, `.sg-person-role` for role and organisation, `.sg-person-building` for a one-line talk summary, and `.sg-person-link` linking the talk title directly to its session `id` in the agenda (`#storybook-reader`). Speakers without a photo receive a decorative `<sg-bloom kind="zendu" seed-from="<name>">` (`2.75rem` inside the `3rem` `aria-hidden` disc) via the `avatar(card, { name, seed })` option on `mountSpeakers` (default `bloomAvatar`; pass `avatar: null` to keep initials). Photos (`img.sg-person-photo`) are added only when consent is recorded, overriding the bloom disc automatically. Sync track checkboxes to `?track` via `history.replaceState` without disturbing other query params or `#hash`, update a `role="status"` count (`"Showing 7 speakers"`), and display `"No speakers match the selected track. Choose another track or clear filters."` when zero speakers match. Without JavaScript, display all speakers, keep talk links working, and show a `<noscript>` note explaining that track filters require JavaScript. Ensure talk links meet a 44 px tap target height.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Responsive speaker grid | CSS grid (`repeat(auto-fill, minmax(min(100%, 19rem), 1fr))`) | Single column on mobile, wrapping to multi-column on wider screens. |
| Speaker card structure | `<sg-person-card data-track="…">` | Reuses `.sg-person-role`, `.sg-person-building`, and `.sg-person-link` inside semantic `<article>` elements. |
| Deep-link to agenda slot | Fragment `href` | Links to `#storybook-reader` on single-page sites or `../agenda/index.html#storybook-reader` across pages. |
| URL-synced track filter | `tracksOf()`, `tracksToQuery()`, `visibleFor()` | Delegates matching to `filterPeople()` and persists comma-joined `?track` state. |
| Deterministic fallback avatar | `bloomAvatar(card, { name })` | Mounts a zendu `<sg-bloom>` in the `aria-hidden` disc when no `img.sg-person-photo` exists; customisable via `avatar`. |
| No-JS resilience | Progressive enhancement | All cards render visible, links work natively, and `<noscript>` clarifies that filtering requires JS. |

## Accessibility

- Cards are semantic `<article>` elements labelled by their headings; the avatar disc is `aria-hidden`.
- Track checkboxes are native inputs grouped in a `<fieldset>` with a `<legend>`.
- Result counts announce once per filter update via `role="status"`.
- Talk links support keyboard focus rings and meet the 44 px minimum height.
