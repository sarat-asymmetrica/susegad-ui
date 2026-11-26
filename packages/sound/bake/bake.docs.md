# Sound bake

Pre-compute audio spectrum tables once so per-frame animation drivers reduce to table lookups.

Audio-reactive scenes do not need a per-frame FFT. `bakeFrames()` and `bakeBuffer()` analyse the spectrum once into a compact JSON table (16 frequency bands over time), and `drive()` samples that table at a given timestamp to return a normalized `0..1` intensity.

```js
import { bakeBuffer, drive, follow } from './bake.core.js';

// once, per chapter: a buffer the page already holds (nothing plays)
const chapter = bakeBuffer(audioBuffer, { hopMs: 50, label: 'the market' });

// every frame: the intensity at the chapter's own clock
let glow = 0;
function frame(ms, dt) {
  glow = follow(glow, drive(chapter, ms, { bands: [4, 9], reducedMotion }), dt);
  scene.style.setProperty('--glow', glow);
}
```

Under `prefers-reduced-motion: reduce`, `drive()` returns `still(cache)`, a single steady value for the entire segment so nothing pulses. By default `still()` returns the median frame; pass `{ of: 'mean' }` for the arithmetic mean (which sits higher on transient-heavy tracks).

## Consent

Audio baking complies with the audio consent model (decision 0015). Baking operates strictly on numeric buffers without creating, resuming, or starting an `AudioContext` and without reading the sound switch. Callers supply an existing buffer or analyser created under valid playback consent. Attach `capture()` only to page audio output, never to microphone input (which is outside decision 0015 consent). When the global sound switch is off and the user cannot hear the track, scenes should render `still(cache)` or remain static. `capture(analyser)` reads from a playing `AnalyserNode` and returns `null` if its `AudioContext` is not running, without attempting to resume it.

```js
import { capture } from './capture.js';
const chapter = await capture(analyser, { frames: 40, hopMs: 50 }); // null if nothing is playing
```

## API

- **`drive(cache, atMs, { band, bands, floor, ceil, reducedMotion })`:** Returns a `0..1` intensity at `atMs` (non-numeric timestamps default to `0`). Pass `band` for a single band (`0` is lowest), `bands: [lo, hi]` for a range (in either order), or omit both to average all bands. `floor` and `ceil` clamp the energy mapping.
- **`still(cache, opts)`:** Returns the segment's median intensity (`{ of: 'mean' }` for the mean).
- **`follow(prev, target, dtMs, { attackMs, releaseMs })`:** Advances an attack/release envelope filter by one step; callers retain `prev`.
- **`segment(cache, startMs, endMs)`:** Slices a sub-range from an existing baked track by index arithmetic.
- **Band layout:** Bands are log-spaced from 60 Hz to 16 kHz across a -100 to -30 dB window (`0..1`), matching `AnalyserNode` scaling so buffer and analyser tables behave identically.

## Files

- **`bake.core.js`:** Pure Node-compatible functions (`bakeFrames`, `bakeBuffer`, `drive`, `still`, `follow`, `segment`, `bandEdges`).
- **`capture.js`:** Browser `AnalyserNode` sampler whose only side effects are reading frequency data and scheduling interval timers.
