# Kaavad

Build `<sg-kaavad>`, a hinged storytelling cabinet whose layered wooden doors swing open sequentially to reveal inner wings and a central sanctum.

## Contract

1. Author panels in light DOM using `[data-door="outer-left"]`, `[data-door="outer-right"]`, optional `[data-door="inner-left"]` / `[data-door="inner-right"]`, and `[data-sanctum]`.
2. Drive door swing angles and shadow intensity from `packages/paper/hinge.core.js` (`kaavadState`).
3. Provide keyboard stepping (`ArrowRight`, `ArrowLeft`, `Home`, `End`, `Enter`, `Space`, `Escape`), native buttons, and an accessible range slider.
4. Collapse cleanly to a flat readable deck in `quiet` and stop motion under `prefers-reduced-motion: reduce`.

## Words to code

| Phrase | Implementation |
|---|---|
| "layered shutters swing open" | `kaavadState({ layers, progress })` maps `[0..layers]` sequentially to `rotateY(-deg)` / `rotateY(+deg)` |
| "central sanctum" | `[data-sanctum]` sits behind the door pairs and wakes as `sanctum.reveal -> 1` |
| "quiet or reduced motion" | Flat static panel grid with outer decorative shutters hidden |
