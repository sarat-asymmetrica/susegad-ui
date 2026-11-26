# Susegad UI: the charter

*Version 1.0, 24 September 2026. The durable description of what this library is. The run that builds it lives in `GOAL.md`; the agents that build it live in `.claude/agents/`.*

## What we are making

Susegad UI is a front-end library for interfaces and documents that balance visual craft with everyday comfort. Craft earns attention; comfort holds it.

The library grew out of the Susegad sketchbook (nineteen code-drawn studies of Goa and India) and a villa redesign where drawings did practical work: a facade elevation registered over its photograph, an interactive site plan, and a booking calendar stamped like a block print. Susegad UI turns that craft into reusable components and document patterns.

Three architectural choices distinguish it from a conventional component library:

- **One component, three registers:** Every component supports `quiet`, `warm`, and `playful` registers, set globally like colour mode. The same progress bar renders as a hairline rule for an ERP buyer, a closing kolam for a homestay, or rising chai steam for a festival brand.
- **Bundled prompt and code map:** Each component ships alongside the AI prompt that generates it and a map linking prompt phrases to code techniques.
- **Separated behaviour and skin:** Accessibility and interaction live in a strict headless core. Visual craft sits in the skin layer, and the `quiet` skin passes enterprise audits without ornament.

**Status:** internal. We build a critical mass of components, compose recipes from them, find what polish remains, and only then take it outside. MIT licensed from the first commit so the door is open.

## Decisions already made

| Decision | Choice |
|---|---|
| Name | Susegad UI |
| License | MIT (code). Documentation, stories and sample copy: CC BY 4.0. Fonts: their own licences, usually OFL. |
| Distribution | shadcn-style. A registry and a small CLI copy component source into the builder's project, where they own it and can change anything. No black-box package for components. Tokens and the engine may also ship as plain packages. |
| Core | Framework-agnostic: plain ES modules plus custom elements (`<sg-*>`), attribute-driven so a server can drive them. |
| Adapters | Svelte (apps), Astro (sites), htmx 4.0 (server-driven pages). Thin wrappers only; behaviour never forks per framework. |
| First document genre | The proposal. |
| Narration | Open to several providers; Sarvam (Bulbul text-to-speech, voices, dubbing) is the first-class choice. |

## The layers

| Layer | Holds | Notes |
|---|---|---|
| **Tokens** | colour in OKLCH, type (including Indic scripts), spacing, radii, motion (named durations and easings), sound, the register | Plain CSS custom properties plus a JS mirror. A palette-from-photo tool derives colour tokens from a client's photographs. |
| **Engine** | stage, loop, pointer, seeded rng, noise and fBm, ink, pencil, hatch, wash, paper, fields, shader helpers, the quality governor | Grown from `lib/sketch.js`. Pure functions tested in Node. |
| **Scenes** | the refactored visual scenes: Paus, Kolam, Tollem, and others | Each scene is a pure model plus a renderer, with parameters. See the scene contract. |
| **Components** | Button, TextField, Select, Toggle, Progress, Toast, Dialog, Tabs, Table, Chart and so on | Headless behaviour plus one skin per register. |
| **Moments** | small interactive accents: the kolam loader, the firefly sync indicator, the HELD stamp, the ink underline, rain on glass for empty states | Extracted from live products and recipes. |
| **Folio** | the document layer: single-file build, sealing, print, Markdown with directives, the diagram grammar | HTML as a better PDF. |
| **Sound and AV** | synthesised UI sounds and soundscapes, narration with timing tracks, video treatments, a Susegad player | Off until the user opts in. |
| **Recipes** | a booking flow, an enquiry form, a proposal, a storybook spread, an ERP dashboard header | Compositions for real business types. |

## The register

`register` is `quiet`, `warm` or `playful`. It is set on `:root` (`data-register`), can be overridden on any element, and is read by every component and scene.

| | quiet | warm | playful |
|---|---|---|---|
| Motion | only what state requires; transitions under 200ms; scenes show a still frame | slow ambient motion, one living thing per screen | fully interactive scenes, overshoot and spring allowed |
| Ornament | none; hairline pencil rules, generous space | hand-drawn detail visible up close | motifs, colour, delight |
| Sound (when enabled) | none except confirmations | soft confirmations, optional ambience | full vocabulary |
| Copy tone | plain and exact | plain and warm | plain and cheerful |
| Who it is for | auditors, finance teams, ERP buyers, conservative enterprise UI | homestays, studios, restaurants, most small businesses | festivals, children, brands that want joy |

Reduced motion (`prefers-reduced-motion`) always wins over the register: every register has a finished still. Save-Data and low-power devices step down one register automatically.

## The scene contract (v2)

The original Volume I and II scenes are standalone compositions. In the library, a scene serves as a surface, a state display, a responder, or all three.

- **Surface:** Hosts slotted content with automatic contrast scrims and calm reading zones where motion slows near text.
- **State display:** Reflects real application state, such as upload progress, a project phase, or local time, used sparingly.
- **Interactive response:** Answers user input directly: typing brings fireflies into sync, and form submission prints a stamp.

Every scene is split into:

1. a **model**: a pure function of `{ time, seed, register, params }` that returns plain data. Runs in Node. Deterministic for a seed.
2. a **renderer**: draws the model with canvas, SVG or WebGL, and owns side effects.
3. an **element**: `<sg-scene name="paus" register="warm" progress="0.4">…slotted content…</sg-scene>`. Observed attributes map to params. A server can swap an attribute (htmx) and the scene responds with no glue code.

Every scene exposes `play`, `pause`, `replay`, `reseed`, `set(params)`, `still()` (the reduced-motion frame) and `destroy`. It pauses when off screen and runs the quality governor.

## The component contract

A component ships as one folder:

```
components/progress/
  progress.js        headless behaviour and the custom element
  skins/quiet.js     one skin per register
  skins/warm.js
  skins/playful.js
  progress.css
  progress.prompt.md the prompt and the words-to-code map
  progress.test.js   pure-core tests
  progress.docs.md   usage, props, accessibility notes, examples
  registry.json      what the CLI copies
```

It is not done until:

- keyboard and screen reader work (native elements first: `<button>`, `<dialog>`, the popover API, form validation);
- it passes axe with no violations in all three registers;
- it holds its budget: JS size, and milliseconds per frame when animated;
- it pauses off screen and has a reduced-motion still;
- screenshots exist for every register, at desktop and phone width, light and dark;
- it has been used in at least one recipe.

## Folio: HTML as the document format

A Folio document is one self-contained `.html` file.

- **Portable packaging:** Everything is inlined, with fonts subsetted and embedded, images compressed as AVIF data URIs, and a size budget (3 MB default; proposals target under 1.5 MB).
- **Sealed output:** Zero network requests, a strict Content-Security-Policy meta tag, and an integrity hash in the footer let recipients verify the file has not been altered, with zero analytics or outbound calls.
- **Print-ready CSS:** Print styles produce a clean PDF as a by-product, and scenes render a high-resolution still for print.
- **Markdown authoring:** Writers author in Markdown with directives (`::scene{name=paus register=warm}`, `::diagram{…}`, `::price-table{…}`) without touching JavaScript.
- **Selective interactivity:** Live calculators (such as the Casa pricing kernels), step-through SVG diagrams, and scrubbable numbers run client-side. Heavy runtimes (WebAssembly, SQLite, Pyodide) load lazily, and every document remains readable without them.

Genres, in order: the proposal, the storybook (bilingual, narrated, word-by-word highlighting), the lesson (explorable explanations), the essay (scroll-driven, margin notes). Later: menus, invitations, certificates, brochures.

## Sound and AV

- **UI audio:** Synthesised with Web Audio (no external audio files) across a small vocabulary of tick, confirm, complete, and gentle-error, paired with haptics on phones. Off by default behind one global switch, and never triggered on page load.
- **Procedural soundscapes:** Tied directly to visuals (each visible raindrop triggers an audible tick) and seeded deterministically.
- **Narration:** Recorded or synthesised speech paired with a WebVTT timing track for captions and word highlighting, with captions always available.
- **Video treatment:** Footage runs through a shader pipeline (ink, halftone, duotone, risograph), ink annotations registered on moving frames, a drawn scrubber, captions in library typography, and a drawn poster frame.
- **Grading tokens:** Shared colour grade, grain, and mount tokens keep photographs and video visually consistent with code-drawn scenes.
- **Media export:** Scenes render to PNG, GIF, or video for social posts and decks.

## The non-negotiables

- **Accessibility first:** WCAG 2.2 AA compliance, full keyboard navigation, and screen reader support. Decorative visuals never carry meaning on their own.
- **Truthful state:** Motion reflects real system state. A determinate loader advances only when work advances, with zero fake progress.
- **Measured performance budgets:** Byte budgets and frame times are measured directly against baselines rather than assumed. Scenes pause off screen, provide reduced-motion stills, run a quality governor, and drop to a lite tier on budget phones or Save-Data.
- **Graceful fallbacks:** Without JavaScript, WebGL, custom fonts, or audio, every page stays usable and readable.
- **Cultural attribution:** Motifs sit in four tiers: pan-Indian, shared practice with local forms, local, and sacred. Sacred motifs appear only when the client leads, and documentation credits traditions and artisans.
- **Proven in production:** Components and moments enter the library only after shipping in a real surface or recipe.
- **Indian scripts and formatting:** Devanagari, Kannada, and Konkani (in Romi and Devanagari) are tested alongside English. Currency and numeric formatting support ₹, lakhs, and crores.
- **Zero tracking:** Components and generated documents never include analytics or phone home.
- **Bundled teaching artifacts:** Every component ships with its generation prompt and a words-to-code map.

## Copy standards

Use sentence case, plain numbers, and active voice across every surface, with zero em dashes (U+2014, U+2015, U+2012) and zero filler phrases announcing candour or accuracy. Write errors that state what failed and how to recover without blaming the user. Match tone and structure to the three surfaces:

- **Screen and UI microcopy:** Keep buttons, labels, errors, status messages, empty states, and ARIA labels short, scannable, and verb-led (5 to 12 words), using crisp everyday adult wording with zero repetitive disclaimers.
- **Website, Folio, and document prose:** Write in a warm, sharp, peer-to-peer Goan founder voice with active verbs, unhurried rhythm, and Indian commercial grounding (Rs/₹ lakhs and crores, GST, IST, WhatsApp). Avoid storybook passivity, contrast clichés, inline bold sentence-headers, and telegraphic fragments.
- **Developer docs, CLI, and MCP:** Write direct technical prose using standard engineering nouns (`component`, `registry`, `dependencies`, `prefers-reduced-motion`, `user`) and natural contractions, with zero first-person CLI anthropomorphism.

The Humane Register Doctrine (`C:\Projects\kernel-eval\docs\HUMANE_REGISTER_DOCTRINE.md`) informs reader-facing copy, while children's narrative inside `story/` keeps its storytelling register.
