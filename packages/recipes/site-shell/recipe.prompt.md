# Site shell

*A header with tabs and an account menu, a dialog, a drawer, a scroll-driven scene, and a transition between two booking steps composed cleanly on a single page.*

## The prompt

Build a homestay site shell demonstrating how navigation, overlay, scroll, and transition components compose together without conflicts. Place tabbed navigation and an account action menu in the header, connecting the tabs to three `<main>` sections (Overview, Rooms, Book) by `id` rather than nesting panels inside the tablist so the header remains independent. From Overview, open an enquiry dialog; from Rooms, open a drawer listing all rooms. Keep both triggers as real links to a fallback page so all content stays reachable without JavaScript. Place a `<sg-scene name="paus">` inside `<sg-scroll-section>` under "Come for the rain" so real scroll progress drives the scene directly. Add a two-step booking confirmation flow (dates to held) bridged by a Kantar transition tied to an async work promise rather than a fixed timer. Import standard components directly with no custom animation wrappers, and verify the full interaction flow (tabs, keyboard menu, focus-trapped dialog and drawer, scroll progress, and booking transition) in browser checks.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Panels linked by `id` outside the tablist | Reuse | `tabs.js` checks inside itself first and falls back to `document.getElementById`, verified here in a realistic header layout. |
| Real links to a fallback page | Progressive enhancement | `data-sg-dialog` and `data-sg-drawer` links preserve `href="./no-js.html"`; without JavaScript, clicking navigates directly to the fallback page. |
| Async-driven transition between booking steps | Promise-bound timing | `mountSiteShell()` calls `runKantar(stage, { work: new Promise(...), swap: () => showStep2(stage), ... })`, keeping screen state bound to transport completion. |
| Standard component composition | Minimal glue | `recipe.js` imports each self-registering custom element and only wires the Kantar booking step swap; Tabs, Action Menu, Dialog, Drawer, and Scroll Section operate autonomously. |
| End-to-end interaction verification | Browser check | `recipe.check.mjs` tests tab switching, keyboard menu navigation, dialog/drawer focus trapping and focus return, scroll progress forwarding, and the Kantar booking transition across registers and with JS disabled. |

## Accessibility

Verifies that composed components maintain their individual accessibility contracts when mounted together: live regions do not collide, focus traps stay contained away from hidden tab panels, and keyboard bindings do not conflict. Passes with 0 axe violations across `quiet`, `warm`, and `playful` in both light and dark themes.

## Credit

Casa Aldona is a fictional Goan homestay used across library examples and documentation.
