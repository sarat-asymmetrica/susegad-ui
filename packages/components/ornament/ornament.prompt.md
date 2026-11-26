# Ornament

## The prompt

Build a web component for a decorative rule, border, or still mark that renders custom artwork. `<sg-ornament kind="rule|border|still">` accepts an `<svg>` or `<img>` in `slot="art"` or a `src` URL, falling back to a plain 1 px hairline in the strong rule colour with no bundled artwork. Mark it decorative (`aria-hidden="true"`), non-focusable, and role-free. `rule` centres a motif on a hairline. `border` tiles whole motifs flush across the baseline, distributing leftover space evenly and refitting on container or tile resize, drawing zero tiles if narrower than one tile. `still` reveals strokes once on first intersection (at most 1.2 s via Web Animations API, or a clip wipe for `<img>`), then cancels finished animations so the mark remains static without looping. Under `prefers-reduced-motion` and in `quiet`, show the complete mark immediately without animation. Secondary still instances within the same view (document or nearest `[data-sg-view]`) remain static unless the owning instance disconnects. Without JavaScript, slotted `rule` and `still` marks render statically in place. Keep kind normalization, hairline fallback, repeat count math, reveal timings, and single-still view gating pure and tested in Node.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| a rule, a border or a still | pure core | `kindOf()` in `ornament.core.js` reads `kind`; anything else is a rule. |
| takes the page's own drawing | slot and `src` | `artOf()` prefers an `svg` or `img` child, then a safe `src`; the element clones the drawing into one tile. |
| a plain hairline by default | the fallback | With no drawing, or a `src` that fails to load (the `error` event), `artOf()` says `hairline`; the host itself is a 1 px block painted with `--sg-rule-strong`. |
| a short motif centred on a hairline | flex | The track is a flex row with `align-items: center`; two `::before` and `::after` lines take the space on either side. |
| repeated along a baseline | `repeatPlan()` | The count is `floor((width + gap) / (tile + gap))`, capped at 120; the element measures one tile, clones it that many times and sets the computed gap so the edges are flush. |
| whole tiles, never clipped | the plan | A width under one tile gives a count of 0; one tile is centred. |
| refits when the width changes | `ResizeObserver` | The element observes itself and its first tile (so 200% text refits too). |
| draws once and stops | Web Animations | `Element.animate()` on each stroke, `fill: 'both'`; when every `finished` promise resolves the element calls `cancel()` on all of them. |
| a stroke reveal | dash offset | Each stroked shape gets `strokeDasharray` of its `getTotalLength()` twice and `strokeDashoffset` from the length plus a stroke width down to 0 (the extra width keeps a round cap from leaving a dot at the start). |
| at most 1.2 seconds | `revealPlan()` | Strokes start in order, overlapping by 35 percent, and the last one ends at the total, which is clamped to 1200 ms. |
| the first time it is seen | `IntersectionObserver` | A one-shot observer; it disconnects once the mark is seen. Until then the mark is hidden (`data-state="waiting"`). |
| never loops | the cancel | After the reveal there is no running animation; the check counts 0 two seconds later. |
| shown complete under reduced motion | `stillMode()` | `motion === 'still'` returns `complete` before anything is hidden or animated; quiet has no reveal profile, so it is complete too. |
| a second still is plain | `createViewGate()` | The first claim of a view wins; later ones get `data-state="static"` and never animate. A claim also wins when the owner is no longer connected. |
| hidden from assistive technology | `aria-hidden` | The element sets it, strips `title` and `desc` from the drawing and removes `tabindex`. The words for a loading state belong in a `role="status"` element beside it. |

## Registers

| | Hairline | Still |
|---|---|---|
| quiet | one pixel, strong rule colour | complete, no reveal |
| warm | tapers at its free ends | drawn once over 1.1 s, ink easing |
| playful | a border's baseline is dashes; the drawing takes the accent | drawn once over 0.9 s, then settles up with a small overshoot |
