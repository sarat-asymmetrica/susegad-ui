// The pencil box: the handful of techniques that do nearly all the work.
// Ported from the Susegad sketchbook's TOOLS table. Scene meta lists technique
// ids from this table; the plates link each tag back here.
//
// Copy lives here so a writer can edit it in one place.

export const TECHNIQUES = {
  loop: ['The frame loop', 'requestAnimationFrame invokes a single draw function roughly 60 times per second, rendering each frame as a function of elapsed time t.'],
  wobble: ['Wobbly ink', 'Paths are subdivided into small segments, displaced laterally using smooth noise, and varied in stroke width to mimic pen pressure.'],
  hatch: ['Hatching', 'Shading built from short parallel strokes packed more densely in darker regions instead of smooth gradients.'],
  boil: ['Boiling lines', 'Line wobble is re-seeded roughly ten times per second so even static drawings shimmer like hand-drawn cel animation.'],
  noise: ['Smooth noise', 'Perlin noise produces coherent randomness where nearby inputs yield nearby outputs, driving wind, water, flame, and paper grain.'],
  seed: ['Seeds', 'A deterministic PRNG renders the same scene for a given seed. Changing the seed generates a new variation.'],
  easing: ['Easing and timelines', 'Animation beats map to time windows, with easing curves giving motion natural acceleration and settling.'],
  particles: ['Particles', 'Thousands of lightweight marks governed by simple local rules: flour dust, rain, sparks, and fireflies.'],
  emergence: ['Emergence', 'Complex forms grown from simple local rules: mirror curves, branching trees, and synchronized fireflies.'],
  texture: ['Paper and grain', 'Static textures and grain are pre-rendered once to an offscreen canvas and composited on subsequent frames.'],
  interaction: ['Interaction', 'Pointer coordinates and gestures feed directly into the draw function to wipe, scatter, stamp, or extinguish elements.'],
  physics: ['Ropes and springs', 'Verlet points linked by distance constraints let garlands hang, swing, and settle naturally.'],
  fields: ['Fields', 'Vector or scalar values evaluated across coordinates (nearest seed, wind direction, elevation) to drive cracks, grass, and contour lines.'],
  pattern: ['Tilings and grammars', 'Single tiles with rotation rules or self-rewriting L-system grammars that generate floors, borders, and vines.'],
  colour: ['Perceptual colour', 'Colour interpolation in OKLCH perceptual space, preventing muddy grey midtones in gradients such as dusk skies.'],
  scroll: ['Scroll as a timeline', 'Page scroll position drives the animation playhead directly, letting the user scrub through the scene.'],
  svg: ['Declarative vectors', 'SVG elements animated natively by the browser, such as stroke-dashoffset transitions that draw paths in place.'],
  shader: ['The GPU', 'Fragment shaders execute in parallel per pixel on the graphics card for high-resolution light, water, and glass effects.'],
  model: ['A pure model', 'Scene state is computed as a pure function of time, seed, and settings, runnable and testable in Node independently of rendering.'],
  state: ['Real state', 'Scenes bound to live application state (such as upload progress) rather than wall-clock time, mirrored in accessible text.'],
  calm: ['Calm zones', 'Text overlays report their bounding boxes so nearby motion softens and keeps copy legible.'],
  fallback: ['Fallbacks', 'When WebGL is unavailable or its context is lost, scenes degrade to a 2D canvas renderer instead of failing blank.'],
  governor: ['The quality governor', 'Scenes measure frame durations and dynamically scale rendering detail down under load or up when headroom allows.'],
  sound: ['Synthesised sound', 'Procedural Web Audio oscillator soundscapes tied to on-screen geometry, active only after user interaction when global audio is enabled.'],
};

/** Name of a technique id, lower-cased for tags; unknown ids show as themselves. */
export const techniqueName = id => (TECHNIQUES[id]?.[0] || id).toLowerCase();
