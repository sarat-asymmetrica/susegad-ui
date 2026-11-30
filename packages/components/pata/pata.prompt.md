# Pata

Build `<sg-pata>`, an unrolling painted narrative scroll held between two turned wooden rollers whose diameters transfer physically with scroll progress.

## Contract

1. Author chapters as light-DOM `<section data-stop>` children with headings and prose.
2. Drive scroll offset, left/right roller radii, and curl shadow intensity from `packages/paper/roller.core.js` (`pataState`).
3. Support pointer dragging on the parchment viewport, keyboard stepping (`ArrowLeft`, `ArrowRight`, `PageUp`, `PageDown`, `Home`, `End`), native roll buttons, and a range slider.
4. Fall back to a linear chapter list in `quiet` and disable transitions under `prefers-reduced-motion: reduce`.

## Words to code

| Phrase | Implementation |
|---|---|
| "rollers trade thickness as it unrolls" | `pataState` computes area-conserving `leftRoller.radius` and `rightRoller.radius` bound to `--sg-roller-w` |
| "shaded parchment curl" | Directional curl shadow overlays scale opacity with `curlShade` |
| "quiet register" | Hides wooden rollers and displays every chapter stacked vertically |
