# Diagram

*Plain-text flowcharts compiled to build-time SVG with inked geometry, animated flows, step-through navigation, and an accessible text alternative.*

```
:::diagram{title="How a booking travels" steps}
Guest -> Portal: books a stay
Portal => Owner: asks to hold
Owner -> Guest: confirms
:::
```

## The prompt

Build a text-to-SVG diagram system for Folio documents. Parse a compact line grammar (`A -> B: label`, `A => B` flow, `A <-> B` bidirectional, `A -- B` undirected, `Name = Label`, `group Name: A, B`, `title:`, `direction: right|down`, `#` comments, and `>` prose step lines), reporting syntax errors by line number without discarding valid lines. Lay out nodes in topological ranks (longest path from sources after breaking cycles), run barycentre ordering sweeps across ranks while keeping group members together, connect facing sides with cubic curves, route back-edges around the clear perimeter, and arc skip-rank edges clear of intermediate boxes. Compute layout in `(u, v)` rank/cross coordinates so the same engine handles both `right` and `down`. Render pure SVG strings with zero DOM dependencies and zero inline `style` attributes so strict Content-Security-Policy sealing works cleanly. Generate a structured text alternative from the same model (`<ol>` for stepped diagrams, `<details>` `"View diagram as text"` otherwise). Support `quiet` (hairlines and plain arrows), `warm` (four-stroke crossed ink boxes and wobbled ink paths), and `playful` (palette-tinted boxes and accent flows). On the client (`<sg-diagram>`), animate edge draw-in once on intersection, move flow dots along `=>` paths (pausing off-screen, static in `quiet` and `prefers-reduced-motion`), provide keyboard-accessible step-through with a `role="status"` announcement, re-render on register changes, and switch `right` diagrams to `down` on narrow viewports unless direction was explicitly specified.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Line-by-line grammar | Pattern matching | `parse(src)` matches arrows before `Name = Label` (since `=>` contains `=`) and attaches `>` lines to the preceding edge. |
| Topological ranking with cycles | DFS cycle breaking | Depth-first traversal marks back-edges, then assigns each node to `max(predecessor rank) + 1`. |
| Grouped node ordering | Barycentre sweeps | Six sweeps order nodes within ranks by neighbour averages while sorting group members around their group centroid. |
| Non-overlapping back & skip edges | Perimeter & arc routing | Back-edges route outside node and label bounds; skip-rank edges arc clear of intermediate ranks. |
| Dual orientation | `(u, v)` coordinate transform | Layout computes in `(rank, cross)` coordinates and projects to `(x, y)` or `(y, x)` at output time. |
| CSP-safe static SVG | String template + escaping | `renderDiagram` outputs escaped markup with classes and attributes only, requiring zero runtime CSP hashes. |
| Accessible text alternative | `describe(model)` | Outputs summary, grouped node list, and connection sentences linked via `aria-labelledby` and `aria-describedby`. |
| Hand-inked geometry | `inkBox` + `inkPath` | `inkBox` jitters and extends four box strokes past corners; `inkPath` builds wobbled, tapered ink ribbons. |
| Masked draw-in animation | SVG `<mask>` + Web Animations | Animates `strokeDashoffset` on a white mask stroke to reveal inked ribbons, cancelling animations on finish. |
| Off-screen-aware flow dots | `getPointAtLength` + `IntersectionObserver` | Samples 25 `translate()` keyframes per dot and pauses animations when out of view. |
| Keyboard step-through | `role="status"` + `aria-current="step"` | Announces `"Step 2 of 4."` with prose text and dims inactive edges via muted tokens. |
| Responsive orientation | `ResizeObserver` | Switches `right` to `down` below ~72% width unless direction was explicitly pinned. |

## Credit

Inspired by Susegad's hand-inked line engine and architectural whiteboard sketches. Tier: pan-Indian.
