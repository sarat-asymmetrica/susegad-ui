# Unfold

Build `<sg-unfold>`, a carousel pop-up book component that hosts live Susegad scenes on its folding spreads.

## Lineage

The carousel-book kinematics and ink-to-wash paper reveal follow Dakshi Goel's `unfold` (MIT License) via `packages/paper/fold.core.js`, `packages/paper/paper-material.js`, and `packages/paper/scene-bridge.js`.

## Contract

1. Author each spread as a semantic light-DOM `<section data-spread>` with a real heading, caption paragraph, optional `data-scene` name, and optional `[data-spot-content]` block for the close-up dialog.
2. Provide native buttons for open/close, previous spread, next spread, and close-up notes, plus keyboard support on the book stage (`ArrowRight`, `ArrowLeft`, `Home`, `End`, `Enter`, `Space`, `Escape`).
3. In `warm` and `playful` (when WebGL is available and motion is allowed), render a 3D carousel book whose walls fan smoothly around a spine, whose diagonal floor folds flat as a spread opens to 90 degrees, and whose focused spread renders a live `<sg-scene>` canvas through the ink-to-wash paper shader.
4. Keep only the active spread's scene ticking; pause off-focus spreads and pause completely when scrolled off-screen.
5. In `quiet`, under `prefers-reduced-motion: reduce`, or without WebGL/JS, display a clean chapter-card layout with full text, native controls, and no 3D dependency.
6. Put close-up notes inside a native `<dialog>` that traps focus, closes on `Escape` or backdrop click, and returns focus to its trigger.

## Words to code

| Phrase | Implementation |
|---|---|
| "opens into a corner room" | `bookState` drives the focused spread to `Math.PI / 2` aperture and `floorApex` lowers the diagonal crease flat |
| "ink-to-wash reveal" | `makePaperMaterial` transitions from warm monochrome ink sketch to full colour as `uReveal` approaches 1 |
| "living spread" | `createSceneBridge` mounts one `<sg-scene>` per spread and ticks only the focused spread at 24-30 fps |
| "quiet or reduced motion" | `skins/quiet.js` and `ctx.motion === 'still'` bypass WebGL and show the authored `<section data-spread>` cards directly |
