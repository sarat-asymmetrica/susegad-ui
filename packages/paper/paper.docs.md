# Paper substrate

Shared pure kinematics, ink-to-wash GLSL paper shading, and a live `<sg-scene>` texture bridge powering Susegad UI's physical spatial structures: `<sg-unfold>`, `<sg-kaavad>`, `<sg-leporello>`, and `<sg-pata>`.

## Lineage

The carousel pop-up book kinematics in `fold.core.js` and the ink-to-wash pen-hatching shader in `paper-material.js` are derived from Dakshi Goel's `unfold` (`https://github.com/Dksie09/unfold`, MIT License). All pure cores run in Node with zero runtime dependencies.

## Modules

- `fold.core.js`: carousel book page fanning (`pageAngles`), diagonal floor-crease trigonometry (`floorApex`), camera bisector (`focusAngle`), pop-up tab lift (`tabLift`), and ink-to-wash reveal (`washReveal`).
- `hinge.core.js`: nested hinged door opening (`kaavadState`) for `<sg-kaavad>`.
- `pleat.core.js`: concertina Z-fold geometry and mountain/valley Lambertian shading (`leporelloState`) for `<sg-leporello>`.
- `roller.core.js`: cross-sectional area-conserving scroll rollers and landmark visibility (`pataState`) for `<sg-pata>`.
- `paper-material.js`: Three.js `ShaderMaterial` factory (`makePaperMaterial`) adding paper grain, shade hatching, UV sub-rect wrapping, and smooth ink-to-wash reveal.
- `scene-bridge.js`: mounts offscreen `<sg-scene>` elements onto throttled `THREE.CanvasTexture` handles, ticking only the focused spread and pausing folded spreads.
