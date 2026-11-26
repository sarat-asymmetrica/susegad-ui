# Site shell

Demonstrates navigation, overlay, scroll, and transition components composed together on one page for Casa Aldona, a sample homestay.

```sh
node tools/serve.mjs
# open /packages/recipes/site-shell/index.html
```

## Components composed

| Component | Role |
|---|---|
| `<sg-tabs>` | Primary navigation in the header (Overview, Rooms, Book), controlling which `<section>` of `<main>` is active |
| `<sg-action-menu>` | Account menu in the header, wrapping an `<sg-button>` trigger |
| `<sg-dialog>` | "Contact & enquiry form", opened from a link in Overview |
| `<sg-drawer>` | Full room list, opened from a link in Rooms |
| `<sg-scroll-section>` | Wraps `<sg-scene name="paus">` in Overview; clears window condensation in step with scroll progress |
| Kantar transition | Plays between the two steps of the booking flow |

Every component is imported and used according to its standard API; `recipe.js` adds no custom animation logic. The only imperative glue is `mountSiteShell(root)`, which triggers the Kantar transition between the two booking steps, while `site-shell.core.js` keeps the two-step state (`nextStep`, `isFirstStep`) pure and unit-tested.

Tab panels are **not** nested inside `<sg-tabs>`: the `<nav>` sits inside the header while the three `<section>` elements live in `<main>`, linked by `id` and `href`. `tabs.js` supports this directly by searching inside itself first and falling back to `document.getElementById`, matching real-world site headers.

## Registers

- **Quiet**: Plain status line instead of the Kantar curtain transition; hairline tab underline; standard dimmed backdrop for Dialog and Drawer; static scene inside the scroll section.
- **Warm**: Travelling ink underline; Carepa surface behind Dialog and Drawer; Kantar curtain with pool and no singer silhouette; subtle scroll parallax.
- **Playful**: Brighter accents with Menu's stamped list, the underline bead, Kantar's singer silhouette, and Drawer's slide timed to one Teental beat (`talaDelay(1)`).

## Without JavaScript

All `<section>` blocks remain visible in document order, and `data-sg-dialog` / `data-sg-drawer` triggers are standard links pointing to `no-js.html` so no content becomes unreachable.

## Verification

```sh
node --test packages/recipes/site-shell/site-shell.test.js
node packages/recipes/site-shell/recipe.check.mjs
node tools/matrix.mjs --url /packages/recipes/site-shell/index.html
node tools/axe.mjs --url /packages/recipes/site-shell/index.html
node tools/perf.mjs --url /packages/recipes/site-shell/index.html --register warm
```
