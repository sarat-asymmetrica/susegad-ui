# Tile band

`<sg-tile-band>` renders a hand-painted tile band for borders or section dividers. As a layout-sized decoration rather than an animated scene, it paints once onto canvas and stops.

## Markup

```html
<sg-tile-band></sg-tile-band>
<sg-tile-band tones="majolica" seed="church"><hr></sg-tile-band>
<sg-tile-band orientation="vertical" style="height: 20rem"></sg-tile-band>
```

Placing an `<hr>` inside turns it into a semantic separator for assistive technology and provides a cobalt-hairline fallback; without an `<hr>`, the band is `aria-hidden`.

## Attributes and sizing

| Attribute | Values | Default |
|---|---|---|
| `tones` | `azulejo` (blue and white), `majolica` (cobalt, lemon, leaf green) | `azulejo` |
| `seed` | any text or number: the same seed lays the same tiles | `azulejo` |
| `orientation` | `horizontal`, `vertical` | `horizontal` |
| `register` | `quiet`, `warm`, `playful` | inherited |

`--sg-tile-size` is the tile you would like (default 4rem, 3.25rem on a phone). The band fits whole square tiles to its length and sets `--sg-tile-fit` to the size that makes them fit, which is also its thickness. A vertical band needs a height: give it one, or let a grid or flex parent stretch it (it has a minimum of 12rem).

## The motifs

Four, geometric and floral only: a **rosette** (petals and corner fans), a **quatrefoil** (four lobes and a diamond), **corners** (quarter-circle rings) and a **vine** (a stem that runs edge to edge so neighbouring vines join). Two alternate along the band, an accent of another turns up every six to nine, and no two neighbours are alike. No figures and no religious symbols.

## Registers

| | Look |
|---|---|
| quiet | a cobalt hairline on the page, flat: line art only, no fills, following the theme (lighter cobalt at night) |
| warm | a hand-painted glaze: white tiles that keep their colours by day and night, brushwork with a bleed under each stroke, glaze pooled at the edges, a sheen, a bevel, a fine crackle, and each tile a hair off true |
| playful | warm, and a tile turns a quarter when a pointer passes over it or a finger taps it, swings a little past and settles |

Under reduced motion nothing turns. The colours come from `--sg-cobalt`, `--sg-wash`, `--sg-lemon`, `--sg-leaf` and `--sg-glaze` (the `azulejo` palette defines them) and fall back to the same values on any other palette.

## No idle frames

The band repaints only when something that changes the picture changes: its length, the wanted size, the pixel ratio, the register's look, the colours, the seed, the tones or the direction. A turn runs a `requestAnimationFrame` for about half a second and stops. An idle band records zero frames.

## Registry

`motif: { origin: "goa", tier: "everyday", gloss: "Azulejo: the painted tiles of Goa's Portuguese-era houses and churches; majolica is its Mediterranean cousin." }`

## Accessibility

- Decoration is hidden from assistive technology; a divider is a real `<hr>`.
- Turning a tile is a pointer/touch flourish with no control semantics, so it stays out of the tab order.
- High-contrast mode replaces the canvas with a plain line.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | A band is decoration and is hidden from assistive technology: `packages/components/tile-band/tile-band.check.mjs`, "<register>: a decoration is aria-hidden; the divider keeps its <hr>". `packages/components/tile-band/tile-band.js` sets `aria-hidden="true"` on the element when it has no native `<hr>`, and the canvas is `aria-hidden` (`skins/band.js`). |
| 1.3.1 Info and relationships | Meets | Divider bands keep the native `<hr>` separator for assistive technology (collapsed visually once the canvas paints, or rendered as a cobalt hairline with JS off: `tile-band.check.mjs`). |
| 1.4.1 Use of color | Not applicable | The band carries no meaning, in colour or otherwise. |
| 1.4.3 Contrast (minimum) | Not applicable | Contains no text; `tile-band.check.mjs` verifies 0 axe violations across all registers, themes, palettes, and static HTML. |
| 1.4.4 Resize text | Meets | Manual test, 2026-10-07: demo with the root font size at 200 percent at 1280 px, three registers, nothing wider than the screen (throwaway Playwright script). The band is painted to whole square tiles at the size of its box and repainted when it changes (`tile-band.check.mjs`, "every band is painted with whole square tiles"). |
| 1.4.10 Reflow | Meets | `tile-band.check.mjs`: "at 390 px the page does not scroll sideways". Manual test, 2026-10-07: the demo at 320 CSS px, three registers, page width 320 (throwaway Playwright script). |
| 1.4.11 Non-text contrast | Not applicable | The band is pure decoration, hidden from assistive technology, and nothing in the page depends on seeing it. |
| 1.4.12 Text spacing | Not applicable | The band holds no text. Manual test, 2026-10-07: the WCAG text-spacing values injected on the demo, three registers, page width 320, no change (throwaway Playwright script). |
| 4.1.2 Name, role, value | Meets | The band exposes no name, role, or state: decorations are `aria-hidden` and dividers use an `<hr>` (`tile-band.check.mjs`, "a decoration is aria-hidden; the divider keeps its <hr>"). Playful tile turns are pointer/touch flourishes with no control semantics or tab stop. axe: 0 violations in every register, light and dark, in each palette and with JavaScript off. |

**The page author owns:**

- Whether a band is a divider (an `<hr>` inside it) or pure decoration, and keeping meaning out of it: nothing a reader needs may live only in a tile pattern.
- Not relying on the playful tile turn to show anything; it answers a pointer or a touch and nothing else.
