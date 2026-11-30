# Unfold

`<sg-unfold>` is a carousel pop-up book whose folding walls hold live Susegad scenes. As a spread opens to a 90 degree corner, its diagonal creased floor settles flat, a standing title plaque lifts into place, and its painted scene blooms from monochrome ink into full wash colour.

Lineage: the carousel kinematics and ink-to-wash paper reveal are adapted from Dakshi Goel's `unfold` (MIT License) through Susegad UI's shared `packages/paper` substrate.

## Markup

Author each spread as a real `<section data-spread>` inside `<sg-unfold>`:

```html
<sg-unfold open register="warm" label="Monsoon sketchbook">
  <section data-spread data-scene="taverna" data-spot="Bar notes">
    <h3>The Taverna</h3>
    <p>Rain sweeps down the alley while bottles catch the hanging bulb.</p>
    <div data-spot-content hidden>
      <p>Feni bottles on the teak sill, dry-cloth slate behind the counter.</p>
    </div>
  </section>
</sg-unfold>
```

| Attribute | On | Meaning |
|---|---|---|
| `open` | `<sg-unfold>` | Opens the book on load; omit to start on the front cover |
| `spread` | `<sg-unfold>` | Zero-based active spread index (`0` by default) |
| `layout` | `<sg-unfold>` | `corner` (default, splits the scene across left and right walls) or `spread` |
| `register` | `<sg-unfold>` | `quiet`, `warm`, or `playful` |
| `label` | `<sg-unfold>` | Accessible region name and cover title |
| `data-scene` | `<section data-spread>` | Name of a Susegad scene mounted live onto the spread |
| `data-spot` | `<section data-spread>` | Label for the close-up notes button |

## Registers

| Register | Behaviour |
|---|---|
| `quiet` | Crisp chapter-card deck with authored text and native controls, no WebGL |
| `warm` | 3D carousel pop-up book at 24 fps with paper tooth, ink-to-wash reveal, and drag-to-turn |
| `playful` | 3D carousel pop-up book at 30 fps with livelier scene motion and tactile close-up notes |

Under `prefers-reduced-motion: reduce` or when WebGL is unavailable, `warm` and `playful` fall back cleanly to the static chapter-card deck.

## Keyboard and pointer

- `ArrowRight` / `ArrowLeft` steps between spreads (and `ArrowLeft` on spread 1 closes the book).
- `Home` / `End` jumps to the first or last spread.
- `Enter` or `Space` opens a closed book.
- `Escape` closes the close-up dialog first, or closes the open book.
- Drag horizontally on the 3D stage to turn spreads, or tap the open spread to open its close-up notes.

## Accessibility

- Every spread's heading, caption, and close-up notes remain real light-DOM markup.
- Native `<button>` controls operate open/close, previous, next, and close-up notes without requiring 3D pointer gestures.
- Close-up notes open in a native `<dialog>` via `showModal()`, trapping focus and closing on `Escape`.
- Spread changes announce cleanly through the shared polite live region (`packages/core/announce.js`).

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets with author's part | `packages/components/unfold/unfold.js` keeps authored `<section data-spread>` headings and captions in light DOM while `packages/components/unfold/skins/stage.js` renders the visual 3D book. |
| 1.3.1 Info and relationships | Meets | `packages/components/unfold/unfold.js` sets `role="region"`, preserves semantic `<section>` spreads, and uses native `<button>` controls and a native `<dialog>`. |
| 1.4.1 Use of color | Meets | `packages/components/unfold/unfold.js` exposes spread position in text (`Title (n / total)`) and native button `disabled` attributes, never colour alone. |
| 1.4.3 Contrast (minimum) | Meets | `packages/components/unfold/unfold.css` uses `--sg-text`, `--sg-text-soft`, `--sg-surface`, and `--sg-surface-raised` tokens verified at 4.5:1+ in `packages/tokens/tokens.test.js`. |
| 1.4.4 Resize text | Meets | `packages/components/unfold/unfold.css` wraps controls via `flex-wrap` and uses fluid heights on cards and dialogs. |
| 1.4.10 Reflow | Meets | Manual test, 2026-11-27: contact sheet at 390 px across all 3 registers and both themes renders cleanly with zero sideways scroll (`packages/components/unfold/unfold.css`). |
| 1.4.11 Non-text contrast | Meets | Focus rings (`--sg-focus`) and control borders (`--sg-rule-strong`) are verified at 3:1+ in `packages/tokens/tokens.test.js` and applied in `packages/components/unfold/unfold.css`. |
| 1.4.12 Text spacing | Meets | `packages/components/unfold/unfold.css` uses fluid line heights and unclipped padding on buttons, headings, and captions. |
| 1.4.13 Content on hover or focus | Not applicable | No content appears on hover or focus; close-up notes open only on explicit click or key press. |
| 2.1.1 Keyboard | Meets | Pure navigation core verified in `packages/components/unfold/unfold.test.js` (`ArrowRight`, `ArrowLeft`, `Home`, `End`, `Enter`, `Space`, `Escape`), wired alongside native buttons in `packages/components/unfold/unfold.js`. |
| 2.1.2 No keyboard trap | Meets | `packages/components/unfold/unfold.js` opens close-up notes in a native `<dialog>` via `showModal()` with `Escape` and a visible Close button. |
| 2.2.2 Pause, stop, hide | Meets | `packages/components/unfold/skins/stage.js` pauses off-focus spreads via `packages/paper/scene-bridge.js`, pauses off-screen via `watchVisible`, and disables WebGL when `ctx.motion === 'still'`. |
| 2.3.1 Three flashes or below threshold | Meets | `packages/components/unfold/unfold.core.js` (`stepBook`) uses exponential damping with zero flashing transitions. |
| 2.4.3 Focus order | Meets | `packages/components/unfold/unfold.js` orders DOM sequentially: stage, controls bar, and modal dialog. |
| 2.4.7 Focus visible | Meets | Verified by `tools/touch.check.mjs` (`--static`) against `:focus-visible` rules in `packages/components/unfold/unfold.css`. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | `packages/components/unfold/unfold.css` uses no `fixed` or `sticky` bars; page authors ensure external sticky headers do not obscure controls. |
| 2.5.3 Label in name | Meets | `packages/components/unfold/unfold.js` names every `<button>` from its visible label text. |
| 2.5.7 Dragging movements | Meets | `packages/components/unfold/unfold.js` pairs drag-to-turn with single-click Open/Close/Previous/Next buttons and keyboard arrows. |
| 2.5.8 Target size (minimum) | Meets | `packages/components/unfold/unfold.css` enforces `min-block-size: 40px` with `0.9rem` inline padding, exceeding 24 by 24 CSS px. |
| 4.1.2 Name, role, value | Meets | `packages/components/unfold/unfold.js` uses `role="region"`, native `<button>` with `disabled`, `aria-live="polite"` status, and native `<dialog>`. |
| 4.1.3 Status messages | Meets | `packages/components/unfold/unfold.js` announces spread changes via `aria-live="polite"` and `packages/core/announce.js` without moving focus. |

**The page author owns:**

- Meaningful spread headings, captions, and close-up copy in the language of the page.
- Any external sticky headers that might overlap focused controls (2.4.11).

## With JavaScript disabled

Each authored `<section data-spread>` renders in normal document flow with its heading and caption readable on the page.
