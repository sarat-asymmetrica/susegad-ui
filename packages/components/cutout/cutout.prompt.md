# Cutout

Build `<sg-cutout>`, a die-cut paper pop-up wrapper for transparent PNG, WebP, or inline SVG silhouettes.

## Contract

1. Wrap an authored transparent `<img>` or `<svg>` without changing its `alt` text or accessible name.
2. Apply a multi-angle CSS `drop-shadow` stack that produces an even handmade-paper die-cut border (`margin`), cardstock thickness bevel (`edge`), and grounded hinge shadow underneath.
3. Support optional `foldable` state with a native `<button>` that folds the cutout backward along its bottom paper hinge (`rotateX(76deg)`) and pops it upright again.
4. Keep `quiet` and `prefers-reduced-motion: reduce` flat, clear, and still; let `playful` respond with gentle bounded pointer parallax.

## Words to code

| Phrase | Implementation |
|---|---|
| "die-cut paper border" | `cutoutFilter()` stacks 8-direction zero-blur `drop-shadow` passes in `#faf5eb` / `#e8dfd0` |
| "cardstock edge" | Offset warm-ochre bevel pass + soft cast shadow scaled by `lift` |
| "bottom paper hinge" | `transform-origin: 50% 96%` with `hingeTransform({ lift, tiltX, tiltY })` |
| "quiet or reduced motion" | Drops margins/tilt and renders the silhouette flat with no transitions |
