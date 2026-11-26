# Contributing

Susegad UI is an interface and document library for Indian makers, and it improves as more contributors build on it. Here is how to join in, whether or not you write code.

## Sketchbook and library

The repository has two contribution tracks, and both are open.

The **sketchbook** (`sketchbook/`) is open to non-code contributions. Anyone can contribute a scene without writing a line of code. Describe a place you know (a verandah, a bus window at dusk, a kitchen in the first rain), and an agent running the scene skill at `skills/susegad-scene/` renders it and files the entry under your name.

The **library** (`packages/`) holds production code: components, scenes used in real surfaces, and recipes. Maintainers promote sketches from the sketchbook into the library after they pass the full gate. Not every sketch needs promotion; the sketchbook stands on its own as a creative archive.

If you are unsure where to start, begin in the sketchbook. It takes no tooling setup, only a clear description of a place.

## How to contribute a scene without code

You do not need git, npm, or a local dev environment. You need an agent with the scene skill installed and a clear brief in mind.

1. Describe a place to the agent: location, time of day, lighting, what moves, what stays still, and ambient sound.
2. The agent builds the scene to the scene contract and renders previews in all three registers (`quiet`, `warm`, `playful`) at mobile and desktop widths.
3. Review the previews and point out what needs adjustment (for example, the river flowed the other way, or the background audio should be a temple bell rather than traffic). The agent regenerates.
4. Once the scene matches your brief, the agent saves it in `sketchbook/` with your name, location, and notes.

One rule is non-negotiable: if you use a reference photograph of someone, you need their explicit consent. The agent asks for confirmation and records it in the sketchbook metadata. Study existing artwork for technique; never trace or copy it.

## How to contribute code

Code contributions follow standard open-source workflow. Even if you are new to git, these four steps cover the complete process:

1. Fork the repository and create a branch for your component.
2. Run `npm test` (the pure-core suite, about a minute). Confirm it passes before you start and after you finish.
3. Run your component's check: `node packages/components/<name>/<name>.check.mjs`. This verifies all three registers, mobile widths, keyboard navigation, and `prefers-reduced-motion`.
4. Attach a contact sheet to your pull request:
   `node tools/contact-sheet.mjs --url /packages/components/<name>/demo.html --name <name>`.
   Reviewers inspect this sheet alongside your code.

Documentation and prompt files (`*.prompt.md` with the words-to-code map) follow the contract in `references/building.md`. Use `packages/components/event-card/` as the reference implementation for files, checks, and docs together.

## Which gate a change meets

Review depth scales with risk. The tier is determined by the files your diff touches; a change can raise its tier, never lower it.

| Tier | When | Gate | Target reviewer time |
|---|---|---|---|
| **Light** | Only `packages/engine` (with tests), `tools/`, `docs/`, tests, `*.prompt.md` / `*.docs.md` copy; nothing that renders | Automated gates + copy lints. No review agent; the Sutradhar reviews the diff. | 0 min |
| **Standard** | Rendering files (`render.js`, `skins/`, `*.css`, `demo.html`) in an existing component, or a new component in an existing family | Rasika *lean*: the evidence pack, one strip if it moves, and keyboard checks if interactive. | ≤ 15 min |
| **Full** | A shared primitive (`core`, `tokens`, a component other components import), a new tier or decision, focus-managing overlays and forms, a cultural motif at tier `regional`-new or `sacred`, the home page / front door, or anything marked `gate: full` | Full Rasika review on the evidence pack | ≤ 35 min |

A request or slice can raise its tier (`gate: full` in its header). A Standard review that finds a blocker may escalate to Full on the spot. The tier and its reasons are recorded at the top of every review. Table reproduced from `docs/requests/2026-10-02-lighter-gate.md`.

## Copy standards

Copy is part of the component contract across every surface: interface strings, documentation, prompts, and sample content. Follow the three-surface standard in `docs/CHARTER.md` under Copy standards:

- Use sentence case, plain numbers, active voice, Indian English spellings, zero em dashes, and zero filler phrases announcing candour or accuracy. Write errors that state what failed and how to recover without blaming the user.
- **Screen and UI microcopy:** Keep buttons, labels, errors, status messages, empty states, and ARIA labels short, scannable, and verb-led (5 to 12 words).
- **Website, Folio, and document prose:** Write in a warm, sharp, peer-to-peer Goan founder voice with active verbs and Indian commercial grounding (₹ lakhs and crores, GST, IST, WhatsApp).
- **Developer docs, CLI, and MCP:** Write direct technical prose with standard engineering nouns (`component`, `registry`, `dependencies`, `prefers-reduced-motion`, `user`) and natural contractions.

## Credit and licences

Code is under the MIT licence (see `LICENSE`). Documentation and drawings, including every scene and sketch, are under CC BY 4.0. Contributors are credited by their chosen name in the sketchbook metadata and in the file or recipe they contributed; specify the display name you want in your PR or sketchbook notes.
