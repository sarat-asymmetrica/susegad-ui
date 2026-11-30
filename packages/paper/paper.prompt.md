# Paper substrate

Build a shared paper-mechanics package with four pure Node-tested kinematics cores (carousel pop-up book fanning and diagonal floor crease after Dakshi Goel's MIT unfold, nested Kaavad cabinet hinges, concertina Leporello pleats, and area-conserving Patachitra scroll rollers), a Three.js GLSL ink-to-wash ShaderMaterial with paper grain and directional shade hatching, and a throttled live `<sg-scene>` CanvasTexture bridge that runs only the focused spread while pausing folded spreads.

## Words-to-code map

- **Carousel pop-up book fanning and diagonal floor crease:** `fold.core.js` (`pageAngles`, `floorApex`, `bookState`) computes exact 90-degree spread opening and closed-form diagonal crease elevation with zero DOM dependencies.
- **Nested cabinet hinges, concertina pleats, and scroll rollers:** `hinge.core.js`, `pleat.core.js`, and `roller.core.js` provide deterministic pure state functions for `<sg-kaavad>`, `<sg-leporello>`, and `<sg-pata>`.
- **Ink-to-wash shader with pen hatching:** `paper-material.js` (`makePaperMaterial`) blends luminance-derived ink line art into painted canvas textures via `uReveal` while hatching faces angled away from light.
- **Throttled live scene texture bridge:** `scene-bridge.js` (`createSceneBridge`) mounts offscreen `<sg-scene>` elements, binds their canvas into `THREE.CanvasTexture`, pauses inactive spreads, and caps active uploads at 30 fps.
