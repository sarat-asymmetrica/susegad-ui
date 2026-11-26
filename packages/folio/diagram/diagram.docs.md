# Diagram

Compile plain-text connection definitions into boxes, directional arrows, animated flow edges, and step-through diagrams. Rendered at build time into static SVG so sealed Folio documents remain readable and printable without JavaScript, paired with a structured text alternative generated from the same model.

## Syntax

```
title: How a booking travels
Portal = Booking portal
group Casa Exemplo: Owner, Caretaker
Guest -> Portal: books a stay
> The guest picks the dates and pays a deposit on the booking portal.
Portal => Owner: asks to hold
Owner -> Caretaker: readies the house
Owner -> Guest: confirms
```

| Syntax | Meaning |
|---|---|
| `A -> B: label` | Directed arrow from A to B with optional label |
| `A => B: label` | Flow edge with animated dots along the path |
| `A <-> B: label` | Bidirectional arrow |
| `A -- B` | Undirected link |
| `> prose` | Step description attached to the preceding edge; consecutive `>` lines concatenate |
| `Name = Label` | Display label for a node ID |
| `group Name: A, B, C` | Named grouping frame around A, B, and C (each node belongs to at most one group) |
| `title: …` | Figure caption and accessible `<title>` |
| `direction: right` or `down` | Layout orientation (defaults to `right`, automatically switching to `down` on narrow viewports) |
| `# …` | Comment line |

Quotes around node names are optional (`"Night watch" -> Owner`). Syntax errors are returned with line numbers while valid lines still render.

## In Folio Markdown

```
:::diagram{title="How a booking travels" steps}
Guest -> Portal: chooses dates
…
:::
```

Directive attributes map to the options below; bare `steps` evaluates to `true`.

## Programmatic API

```js
import { renderDiagram } from './render.js';   // pure, synchronous, Node or browser
const { html, text, errors } = renderDiagram(src, { title, direction, register, steps, id, seed, lang });
```

| Option | Values | Default |
|---|---|---|
| `id` | Stable element ID prefix | Hash of source, title, and direction |
| `title` | Overrides `title:` in source | `""` |
| `direction` | `right` or `down`; locks orientation across viewport widths | From source, or `right` |
| `register` | `quiet`, `warm`, `playful` | `warm` |
| `steps` | Enables step-through controls and renders steps as `<ol>` | `false` |
| `seed` | Deterministic seed for hand-drawn ink jitter | Derived from `id` |
| `lang` | `lang` attribute on `<sg-diagram>` | omitted |

- `html`: `<sg-diagram>` containing `<figure>`, `<figcaption>`, static SVG, and the text alternative using classes and presentation attributes only (no inline `style=""`).
- `text`: Plain-text summary and connections.
- `errors`: `[{ line, message }]` using 1-based source line numbers. Malformed or chained arrows (`A ->`, `-> B`, `A -->`, `A -> B -> C`) report errors rather than parsing as node labels. `renderDiagram` never throws on invalid input.

Include `diagram.css` and `diagram.js` once per page.

## Client enhancement (`diagram.js`)

- **Draw-in animation:** Edges animate sequentially on first intersection using Web Animations (revealed via stroke-dash mask in `warm` and `playful`, direct dash in `quiet`) and cancel upon completion.
- **Animated flows:** Dots travel along `=>` edges (3 in `warm`, 5 in `playful`), pausing when off-screen. In `quiet` and under `prefers-reduced-motion`, static dots match print output.
- **Step-through (`steps`):** Adds **Previous step** and **Next step** buttons with Left/Right/Up/Down/Home/End keyboard navigation, highlighting the active edge and endpoints while muting inactive edges. A polite `role="status"` region announces `"Step 2 of 4."` alongside the step text, and `aria-current="step"` marks the active list item. Boundary buttons use `aria-disabled` to preserve focus. `element.step` reads or sets the current step (`0` resets to overview), dispatching `sg-diagram-step` (`{ step, of }`).
- **Register updates:** Redraws from `data-src` if the document register changes while preserving the active step.
- **Responsive orientation:** Automatically re-renders `direction: right` diagrams as `down` when container width drops below ~72% of natural width, unless direction was explicitly set.

## Registers

| Register | Geometry | Motion |
|---|---|---|
| `quiet` | Hairline boxes, straight lines/arrowheads, dashed group frames | Step highlight transitions only (180 ms) |
| `warm` | Four-stroke crossed ink boxes, wobbled ink paths, handwritten labels | Sequential edge draw-in and animated flows |
| `playful` | Same inked geometry with palette-tinted boxes/groups and accent flows | Faster, denser edge and flow motion |

## Accessibility

- SVG uses `role="img"`, `aria-labelledby` pointing to `<title>`, and `aria-describedby` linking the generated text description (ordered step list when `steps` is enabled, or expandable `"View diagram as text"` disclosure otherwise).
- All steps remain readable in static HTML without JavaScript.
- Diagram text uses design-token colours (`--sg-text` on `--sg-surface-raised`, `--sg-text-soft` with a surface halo for edge labels) and mutes inactive step elements by colour rather than opacity.
- Stepper controls are native `<button>` elements that retain focus at boundaries.

## Sealed documents

Uses zero inline `style` attributes, zero external requests, and zero `eval`. Verified inside sealed Folio files with all network requests blocked, including interactive stepping and live register switches with zero CSP runtime hashes.

## Known limits

- Layered layout is suited to small flowcharts (up to ~12 nodes); dense or deeply cyclic graphs may cross edges.
- Node text widths are estimated in Node rather than measured via DOM, so unusually wide custom fonts may fit slightly tighter or looser.
- Group frames bound member nodes across ranks; interleaving groups across overlapping ranks can overlap.
- Without JavaScript on small viewports, wide diagrams scroll horizontally inside `.sg-diagram-scroll` while the text alternative remains readable.
