## Start here

Instructions for AI agents building pages with Susegad UI. Assets below are served from https://susegad.asymmetrica.ai with CORS headers for prototyping. For production deployments, copy the referenced files into the project directory (step 6 or manual download) so the site has zero runtime dependency on this host.

1. **Visual register:** Set `data-register` on the root element, for example `<html lang="en" data-register="warm">`. `warm` is the default for hospitality, cafes, and studios. Use `quiet` for financial, compliance, or enterprise workflows; use `playful` for festivals, events, or children's content.
2. **Fonts and design tokens:** Load both stylesheets in `<head>` and reference CSS custom properties rather than hardcoding colours or typography:
   `<link rel="stylesheet" href="https://susegad.asymmetrica.ai/packages/tokens/fonts.css">`
   `<link rel="stylesheet" href="https://susegad.asymmetrica.ai/packages/tokens/tokens.css">`
   For production sites, copy these stylesheets and `packages/tokens/fonts/` alongside your HTML.
3. **Interactive scenes:** Add `<sg-scene>` where bespoke procedural artwork fits: `<script type="module" src="https://susegad.asymmetrica.ai/packages/scenes/<name>/index.js"></script>` and `<sg-scene name="<name>" label="<concise visual description>"></sg-scene>`. Available scenes are listed under "Scenes" below, and each scene page provides the exact embed snippet. Scenes automatically pause off screen and render a static frame when `prefers-reduced-motion` is active.
4. **Full-page recipes:** Start from a recipe for complete workflows (bookings, enquiries, WhatsApp food orders, event programmes, speaker lists, venues, or client proposals). Check each recipe's documentation below for its files and markup, or preview them live at https://susegad.asymmetrica.ai/showcase.
5. **Individual components:** Read the component documentation below for form fields, dialogs, badges, tickets, or consent notices. Each component wraps native HTML elements first so core functionality works without JavaScript (the tooltip Escape handler is the one known exception).
6. **CLI installation:** Run `npx @susegad/cli add <name>` to copy a component and its dependencies into your project, or `npx @susegad/cli create my-site` to scaffold a starter site from a template (`create` ships to npm in CLI 0.2.0; until then, run it from a repository clone). See `SKILL.md` (https://github.com/sarat-asymmetrica/susegad-ui/blob/main/SKILL.md) for the complete developer and agent reference.

Write clear, specific copy in sentence case. Provide descriptive `label` attributes on every `<sg-scene>` element. Preserve keyboard navigation, ARIA attributes, and native semantics on all components. Confirm missing business details (names, photos, pricing, GST or contact info) with the user rather than fabricating placeholders, and explain deployment steps clearly once the page is ready.
