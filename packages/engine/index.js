// Susegad UI engine: the pencil box every scene draws with.
//
// Pure modules (Node-safe): math, rng, noise, color, geom, fields, governor,
// light, motion, wave, phyllotaxis, wind.
// Canvas edge: stage, loop (run), pointer, paper, ink, hatch, gl.
// loop() itself is DOM-free when matchMedia and raf are injected.

export * from './src/math.js';
export * from './src/rng.js';
export * from './src/noise.js';
export * from './src/color.js';
export * from './src/geom.js';
export * from './src/fields.js';
export * from './src/governor.js';
export * from './src/light.js';
export * from './src/motion.js';
export * from './src/wave.js';
export * from './src/phyllotaxis.js';
export * from './src/wind.js';
export * from './src/stage.js';
export * from './src/loop.js';
export * from './src/pointer.js';
export * from './src/paper.js';
export * from './src/ink.js';
export * from './src/hatch.js';
export * from './src/gl.js';
export * from './src/carrier.js';
export * from './src/carrier-text.js';
export * from './src/legibility.js';
// carrier-controls.js (the red controls) is a test aid and stays out of the barrel: import it from './src/carrier-controls.js'.
