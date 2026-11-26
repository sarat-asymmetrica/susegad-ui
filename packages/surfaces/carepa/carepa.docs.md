# Carepa: the surface

A surface is a scene-like backdrop with a pure model, a renderer, and a still frame, without a slotted reading zone (compare `docs/CHARTER.md`'s scene contract). Carepa serves as the warm and playful register backdrop for Dialog and Drawer, and any container that needs underlying content present while remaining illegible as text.

## Origin and design

Inspired by the carepa windows of old Goan houses, where rooms were glazed with small, flat panes cut from windowpane oyster shells. Light and movement pass through as soft colour while outside detail stays obscured.

The component applies that same principle on screen: a backdrop that keeps underlying content present without letting text bleed through legibly, pane by pane. The window is drawn procedurally on canvas rather than photographed or sampled from the DOM.
Ported by copying from the sketchbook's Carepa plate
(`C:\Projects\asymmetrica-web\explorations\susegad\pieces\carepa.js`, read
only, commit `06ec47e` on `explore/susegad`), per
the Volume III harvest. The plate's second round
fixed a fault it called "too see-through"; this port keeps that fix by
painting the room opaque first (`room()` in `render.js`), so nothing of the
real page ever shows through the surface, only the drawn, blurred world
outside the window does, and only as colour.

## Usage

```js
import { mount } from './surfaces/carepa/index.js';

const host = document.querySelector('.scrim'); // sized by CSS to fill its container
const carepa = mount(host, { seed: 1, register: 'warm', reducedMotion: false });

// later
carepa.setRegister('playful'); // brighter, more of the shells catch light
carepa.reseed(2);
carepa.still();                // the finished reduced-motion frame
carepa.destroy();
```

`host` should have `.sg-carepa-css` (from `carepa.css`) for the no-JavaScript
and no-canvas fallback: a plain, dimmed, tokens-only wash. `mount()` appends
a `canvas[aria-hidden="true"]` inside `host` and the CSS steps its own
background aside once the canvas is there (`:has(canvas)`), so nothing is
painted twice.

## Registers

- **Quiet** never mounts carepa (per Wave 5's brief): Dialog and Drawer use a
  plain dimmed CSS backdrop instead. Carepa is warm and playful only.
- **Warm**: the shells catch pink, green and blue at their own angle from the
  pointer (or from `driftSun(time)` when nothing points at it).
- **Playful**: `register: 'playful'` raises `model()`'s `brighten` to 1.35,
  so every shell catches more light, not only the ones nearest the pointer
  ("the same, brighter and more of them").

## Accessibility and honesty

The surface is `aria-hidden`: it carries no semantic content and acts purely as visual atmosphere (A2). Screen-reader and no-JavaScript users interact directly with the dialog or drawer content; carepa never replaces it. Reduced motion renders a single finished still once, treating the pointer as outside the window so the light settles at `driftSun(4.2)` (matching the plate's still time). Unlike `<sg-scene>`, the surface has no independent `play()` or `pause()` loop: Dialog and Drawer call `mount()` on open and `destroy()` on close so nothing runs behind a closed overlay.

## Performance

Cover-fit scaling means the composition is always drawn at its own 1200×820
logical resolution and stretched by the canvas's own transform, exactly like
`stage()`'s device-pixel handling elsewhere in the library, so a very wide or
very tall host never costs more geometry, only a different scale factor.
Painted-once layers (`room()`, `shells()`) are cached per seed on plain
offscreen canvases and blitted with one `drawImage` a frame (A4); only the
pointer-driven sheen gradients and the small "outside" canvas (a tenth
size) redraw live.
