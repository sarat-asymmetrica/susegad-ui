# Leporello

Build `<sg-leporello>`, a concertina Z-fold pleated brochure and panoramic map.

## Contract

1. Author panels as light-DOM `<section data-panel>` elements with real headings, prose, or embedded imagery.
2. Drive alternating mountain/valley facet angles, horizontal span compression, and crease shading from `packages/paper/pleat.core.js` (`leporelloState`).
3. Support drag-to-unfold on pointer devices alongside keyboard stepping (`ArrowLeft`, `ArrowRight`, `Home`, `End`, `Enter`, `Space`) and a native range slider + toggle button.
4. Render flat without 3D tilt in `quiet` and under `prefers-reduced-motion: reduce`, and stack cleanly on narrow screens.

## Words to code

| Phrase | Implementation |
|---|---|
| "alternating mountain and valley folds" | `leporelloState` assigns alternating `+/- angleDeg` and opposing directional crease gradients |
| "pulls flat to a panorama" | `--sg-leporello-squeeze` expands cleanly to 100% as `open -> 1` |
| "quiet or reduced motion" | Sets effective openness to 1 with zero crease shadows or tilt |
