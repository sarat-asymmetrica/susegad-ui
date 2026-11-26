---
name: susegad-ui
description: Compose pages, documents, and new components with Susegad UI, the register-aware front-end library of code-drawn scenes (<sg-scene>), OKLCH tokens, and self-hosted Indic fonts. Use it when a task mentions Susegad UI, sg-scene or any code-drawn scene, a register (quiet, warm or playful), the susegad CLI, a Folio document or the proposal recipe, UI sound, narration, the player or the storybook spread, or when you're building or reviewing a scene or component in this repo.
---

# Susegad UI

Susegad UI is a front-end library for interfaces and documents built for visual craft and everyday comfort. Its components are dependency-free ES modules and custom elements you copy into your project, and each one supports three registers (`quiet`, `warm`, and `playful`), so the same UI works for an enterprise audit or a festival site. Each component ships with its generation prompt and a words-to-code map, while accessibility and behaviour live in a strict headless core underneath the skin.

The durable specification is `docs/CHARTER.md`, and architectural updates live in `docs/decisions/`. When this file and the code disagree, the code wins: report the discrepancy and update whichever is out of sync.

This file stays short by design. It covers the three starting essentials: registers, installation, and reference lookup. The `references/` directory holds the rest.

## 1. Choose a register

The register is the first decision on any page. It controls motion, ornament, sound, and copy tone.

| | quiet | warm | playful |
|---|---|---|---|
| Who it's for | auditors, finance, ERP buyers, conservative enterprise teams | homestays, studios, restaurants, most small businesses | festivals, children, brands that want a lively tone |
| Motion | only what state needs, under 200ms; scenes show a still frame | slow ambient motion, one living element per screen | fully interactive scenes, spring and overshoot allowed |
| Ornament | none; hairline rules and generous space | hand-drawn detail visible up close | motifs, colour, expressive accents |
| Copy | plain and exact | plain and warm | plain and cheerful |

Use `warm` by default. Choose `quiet` for financial, compliance, or enterprise workflows, and choose `playful` only when the brief explicitly calls for a festive or joyful tone.

```html
<html lang="en" data-register="quiet" data-theme="light" data-palette="susegad">
  <!-- this one scene is warm, on an otherwise quiet page -->
  <sg-scene name="paus" register="warm"></sg-scene>
  <!-- data-register works on any element; its children inherit it -->
  <section data-register="playful">...</section>
</html>
```

`data-register` goes on `:root` or any element; the nearest ancestor wins, and an element's own `register` attribute overrides every ancestor. Reduced motion (`prefers-reduced-motion: reduce`) always overrides the register: every register displays its finished still. Save-Data, or 1 GB of memory or less, steps down one register automatically; don't override this. `data-theme="light|dark"` follows the system preference if omitted. `data-palette="susegad|casa"` (default `susegad`); a custom palette generated from client photographs adds its own value (`packages/tokens/README.md`).

## 2. Install components with the CLI

Components are copied into your project, shadcn-style. Once copied, you own the code and can modify anything.

```sh
# from your project's root; Node 22 or later
node <path-to-susegad-ui>/packages/cli/bin/susegad.mjs list
node <path-to-susegad-ui>/packages/cli/bin/susegad.mjs add scene-paus
node <path-to-susegad-ui>/packages/cli/bin/susegad.mjs add scene-kolam --dir app/vendor --dry-run
```

`susegad list` (or `list --json`) reads the live registry index: don't guess item names from this file, query the CLI. `add` copies an item and all its dependencies; `info <item>` shows its files, dependencies, registers, byte budget, stability label, and prompt path. Files land at `<dir>/susegad/<path>` (default `src/lib`), preserving the directory tree so relative imports between items continue to resolve. Re-running `add` updates untouched files while preserving local edits unless you pass `--overwrite`; `susegad diff <item> --patch` shows what changed. `--ref <commit>` installs from a commit, branch, or tag rather than the working tree. No bundler, no bare specifiers: library code uses relative imports only.

Already on shadcn? `npx shadcn@latest add <site>/r/<item>.json` installs the same files from the registry's shadcn view, with caveats (no fonts, no audio, no lockfile): see [`references/install-shadcn.md`](references/install-shadcn.md).

Next, load tokens, fonts, and core, and reference CSS custom properties rather than raw colour values: see [`references/tokens.md`](references/tokens.md).

## 3. How to choose a component

| You need | Reach for | Reference |
|---|---|---|
| a code-drawn background or animated illustration that frames your copy | a scene, mounted by `<sg-scene>` | [`references/scenes.md`](references/scenes.md) |
| a control or status region: a field, toast, badge, progress bar, or form control | a component | [`references/components.md`](references/components.md) |
| multiple components composed into a complete flow (a booking form, a file upload) | a recipe | [`references/recipes.md`](references/recipes.md) |
| a self-contained document that replaces a static PDF (proposal, report, signed agreement) | Folio | [`references/folio.md`](references/folio.md) |
| confirmation audio, spoken narration with captions, or a media player | the sound, narration, player, or export packages | [`references/av.md`](references/av.md) |
| something the library doesn't cover yet | a new component or scene following the existing contracts | [`references/building.md`](references/building.md) |

Each reference file covers one task type in detail; open only what the current task needs. [`references/style-and-gates.md`](references/style-and-gates.md) holds the copy standards, the pre-completion checklist, and the gates every component must pass: read it before starting any build and verify against it before marking work done.

## Stability

Every registry item carries a stability label (`experimental`, `beta`, or `stable`; `susegad info <item>` prints it). Most of the library is still `experimental`: expect breaking changes, and note that clearly if you're building something external users will depend on. `tokens` and `core` (the `<sg-scene>` contract) are `beta`.
