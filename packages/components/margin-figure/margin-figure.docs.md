# Margin figure

One small drawing beside one line of text, standing in the page's margin. On a wide screen it stands beside the block you name, out of the flow, so it never moves the text. On a phone, or anywhere the margin has no room, it becomes a strip in the flow and never covers anything. When a moment is grave you can mark it `absent`, and then nothing is drawn and no space is kept.

## Use

```html
<link rel="stylesheet" href="susegad/components/margin-figure/margin-figure.css">
<script type="module" src="susegad/components/margin-figure/margin-figure.js"></script>

<p id="opening">Two rooms above the orchard, and a kettle that stays on until the last guest has gone up.</p>
<sg-margin-figure for="opening" src="teapot.svg" alt="">
  <span slot="line">Tea is always on.</span>
</sg-margin-figure>
```

Put the element where the strip should sit on a phone, usually just after the block it names.

## Attributes

| Attribute | Meaning |
|---|---|
| `src` | The drawing. A PNG, WebP, AVIF or SVG with a real alpha channel. An address that could run script (`javascript:`, and `data:` other than an image) draws nothing. |
| `alt` | Empty or missing: the drawing is decoration and is hidden from assistive technology. Given: it is an image with that name. |
| `for` | The id of the block it stands beside. With no `for`, or an id that matches nothing, it stays a strip. |
| `absent` | Boolean. Renders nothing at all: no box and no reserved space. The element builds no image, and an absent instance does not count as the page's one. |
| `register` | `quiet`, `warm`, or `playful` register styling. |

The line is the child with `slot="line"`. The property `placement` reads `left`, `right`, `strip`, `absent` or `refused`.

## Where it stands

The element measures the block with the figure still in the flow. When a whole column (144 px), a gap (24 px) and a page edge (16 px) fit between the block and the edge of the page, it stands in the margin on the start side, or the end side when only that has room, with its top level with the top of the block. Otherwise it stays a strip. It decides again whenever the page resizes or its fonts arrive.

In the margin it is taken out of the flow, so the text below it does not move when it comes or goes. Print has no margin, so it prints as a strip.

## One to a page

A page holds one. A second instance renders nothing (`data-state="refused"`, `display: none`) and logs one console warning, once; the first stays. Without script, a rule in the stylesheet hides a later sibling of an instance that shows, which covers the usual page where the figures share a parent.

## Registers

| | Line | Drawing |
|---|---|---|
| quiet | a hairline rule beside it (above it in the margin) | level |
| warm | display face in italic, a double rule above | level |
| playful | a dashed rule under it | hung 3 degrees off true, still |

Nothing moves in any register, so reduced motion changes nothing.

## Artwork and blend modes

Provide artwork with a real alpha channel. `position: sticky` on an ancestor creates a stacking context that isolates `mix-blend-mode`, causing drawings relying on `multiply` to show an opaque white box. This component applies no blend modes, and automated checks verify that transparent image corners match the underlying paper colour even inside sticky ancestors.

Choose colours that read on both light and dark paper. The demo's teapot is terracotta with a cream outline, so it holds on both.

## Accessibility

- Decorative by default: `alt=""` and `aria-hidden="true"`. The line is ordinary text and always in the accessibility tree.
- Text is `--sg-text` on the page's paper, 4.5:1 or more (AA) in four palettes, both themes and all three registers, read from computed styles.
- Nothing inside is focusable, so there is no focus order to disturb. Nothing moves.
- At 390 px and at 200% text nothing scrolls sideways, and the strip clears the blocks above and below.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | Decoration is `alt=""` and `aria-hidden`; a named image has its `alt`; `margin-figure.check.mjs` reads the accessibility tree for both. |
| 1.3.1 Info and relationships | Meets | The line is plain text in the document, beside the block it describes (`margin-figure.js`); `margin-figure.check.mjs` finds it in the accessibility tree. |
| 1.4.1 Use of color | Not applicable | The figure says nothing by colour; it is a drawing and a line of text. |
| 1.4.3 Contrast (minimum) | Meets | The lowest ratio across 4 palettes x 2 themes x 3 registers is asserted at 4.5:1 or more in `margin-figure.check.mjs`. |
| 1.4.4 Resize text | Meets | The strip wraps; at 200% text and 390 px nothing scrolls sideways (`margin-figure.check.mjs`). |
| 1.4.10 Reflow | Meets | A strip below the margin threshold; no sideways scroll at 390 px (`margin-figure.check.mjs`). |
| 1.4.11 Non-text contrast | Not applicable | The drawing is decoration unless `alt` names it, and the rules around the line carry no meaning; the line itself is text and is measured under 1.4.3. |
| 1.4.12 Text spacing | Meets | The line has no fixed height and wraps (`margin-figure.css`); the 200% text check in `margin-figure.check.mjs` finds nothing clipped or overlapping. |
| 2.2.2 Pause, stop, hide | Meets | Nothing moves; `margin-figure.check.mjs` asserts no animation or transition in any register. |
| 4.1.2 Name, role, value | Meets | No controls; an image only when `alt` names it; axe: 0 violations at 1440, at 390, at 200% text and without script (`margin-figure.check.mjs`). |

**The page author owns:**

- Supplying artwork with a real alpha channel so the page background shows through.
- Providing descriptive `alt` text whenever the illustration conveys meaning.
- Setting `absent` when an illustration is inappropriate for the context.

## Budget

| File | Bytes |
|---|---|
| `margin-figure.js` | about 4 KB |
| `margin-figure.core.js` | about 3.5 KB |
| `skins/*.js` | 0.3 KB each |
| `margin-figure.css` | about 4 KB |

Nothing runs per frame; the element measures when the page resizes.

## Known limits

- The drawing and the margin placement need script. Without it the line shows as a strip.
- A refused second instance does not take over if the first is removed later; change an attribute on it, or reload.
- The margin column is 144 px. A page whose margin beside the block is narrower than 184 px gets the strip.
- Placement is decided by measuring, so a layout that moves the block without resizing the page (a late-loading image above it) is picked up on the next resize or font load.
