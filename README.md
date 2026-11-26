# Susegad UI

<a href="https://susegad.asymmetrica.ai"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero.dark.webp">
  <img src="docs/readme/hero.light.webp" alt="The Susegad UI home page: the title on the left, and on the right a tiatr stage drawn in code, its red curtain rising on a Goan church square." width="100%" height="375">
</picture></a>

> *For Rafe, who lent two stranded strangers his Activa and went fishing.* ([DEDICATION.md](DEDICATION.md))

New here? Start with [`docs/HANDOFF.md`](docs/HANDOFF.md).

A front-end library for interfaces and documents built for visual craft and everyday comfort.

*Susegad* is Konkani, from the Portuguese *sossegado*: the unhurried contentment of a Goan afternoon.

Every component ships in three registers, from a hairline-quiet version for an auditor to a playful one for a festival. Each component includes the AI prompt that generates it, and the CLI copies source files directly into your project (shadcn-style) so you own the code. Components are dependency-free custom elements, so they work in static HTML, Svelte, Astro, or behind htmx. Folio, the document layer, builds a single self-contained HTML file that serves as a portable, print-ready replacement for static PDFs.

<a href="https://susegad.asymmetrica.ai/components"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/registers.dark.jpg">
  <img src="docs/readme/registers.light.jpg" alt="Three components, an event card, a postcard and a stamp, each shown in the quiet, warm and playful registers: hairline and plain, then paper and ink, then tilted and festive." width="100%">
</picture></a>

<sub>The same three components across all three registers. Copy and keyboard behaviour stay identical; only the visual treatment changes.</sub>

Early-stage and MIT-licensed. Browse the live components, install what you need, and open an issue if something is missing.

- Live gallery: **[susegad.asymmetrica.ai](https://susegad.asymmetrica.ai)**, and every component on [the components page](https://susegad.asymmetrica.ai/components)
- What it is: [`docs/CHARTER.md`](docs/CHARTER.md)
- Why things are the way they are: [`docs/decisions/`](docs/decisions/)
- What changed, and what's next to release: [`CHANGELOG.md`](CHANGELOG.md), [`docs/RELEASING.md`](docs/RELEASING.md)
- Using it with an AI agent: [`SKILL.md`](SKILL.md), or the site's [`/llms.txt` and `/llms-full.txt`](https://susegad.asymmetrica.ai/llms.txt) (llmstxt.org)
- The elements themselves, machine-readable: [`custom-elements.json`](custom-elements.json)
- For agents working on the library: [`AGENTS.md`](AGENTS.md)

## Scenes

Code-drawn illustrations of Goa and India that frame your copy: a stage for a hero section, a doorway for an empty state, a monsoon window for a loading page. Each scene animates to completion, rests, and respects `prefers-reduced-motion`.

<a href="https://susegad.asymmetrica.ai/scenes"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/scenes.dark.jpg">
  <img src="docs/readme/scenes.light.jpg" alt="Twelve scenes drawn in code: a tiatr stage, a banyan with its aerial roots grown into pillars, a village square, a doorway hung with marigolds, a green Goan door, palms at dusk, paddy fields, a blue tiled pool with a frangipani, a window over the sea, salt pans at sunset, a river ferry, and a raindrop on a lotus leaf." width="100%">
</picture></a>

<sub>kantar, vad, tinto, toran, dar, saanj, shet, tollem, pahat, mithagar, ferry, themb. All 32 are on <a href="https://susegad.asymmetrica.ai/scenes">the scenes page</a>, each with its prompt.</sub>

## Add components

Clone the repository, then copy the components you need into your project via the CLI (Node 22 or later, zero dependencies):

```sh
git clone https://github.com/sarat-asymmetrica/susegad-ui
node susegad-ui/packages/cli/bin/susegad.mjs list
node susegad-ui/packages/cli/bin/susegad.mjs add stamp date-range --dir src/lib
```

You own the copied files and can edit them directly. `susegad diff` shows what changed between your copy and upstream. See [`packages/cli/README.md`](packages/cli/README.md).

## Run it here

```sh
npm ci
npm run serve        # then open http://127.0.0.1:5173/apps/docs/
npm test             # the pure cores
npm run check        # the browser checks (Playwright, Chromium by default; see docs/BROWSERS.md for WebKit and Firefox)
```
