# Engine

The drawing primitives and utilities for Susegad scenes. Built from the sketchbook's `lib/sketch.js`, along with the fields, frame governor, and WebGL helpers that individual scenes previously duplicated.

Import everything from `index.js`:

```js
import { run, ink, paper, makeNoise, createGovernor } from '../../engine/index.js';
```

Scenes draw in fixed logical units (for example, 1200 × 800). The stage scales that coordinate space to the element and screen pixel density, so scenes never handle `devicePixelRatio` or resizing directly.

## Modules

Pure modules touch no DOM and are tested in Node.

| Module | What is in it |
|---|---|
| `src/math.js` | `TAU`, `clamp`, `lerp`, `invLerp`, `smoothstep`, `dist`, `phase` (progress through a time window), `ease.*`, `boil` (the hand-drawn "on twos" clock) |
| `src/rng.js` | `hashSeed` (number or string), `rng` (mulberry32 with `range`, `int`, `pick`, `chance`, `sign`, `gauss`) |
| `src/noise.js` | `makeNoise(seed)`, seeded 3D Perlin with `.fbm`; `N`, the shared field strokes use |
| `src/color.js` | `hexToRgb`, `rgba`, `mix` |
| `src/geom.js` | `resample`, `catmull`, `chaikin`, `measure` (arc length and `at(d)`), `ellipse`, `blob`, `roughen`, `bbox` |
| `src/fields.js` | `flow` (noise flow field), `curl`, `domainWarp`, `sampleGrid`, `contours` (marching squares), `poissonDisc`, `grayScott` / `gsSpot` / `gsStep` |
| `src/governor.js` | `createGovernor`: frame times in, a detail level (0.25 to 1) out |
| `src/light.js` | `sunAt` (where the sun is over a day), `shadowLength` (`h / tan(e)`, the one number checkable against a sundial), `shadowDir`, `daylight` |
| `src/motion.js` | `follow` / `followAll` (exponential, frame-rate independent), `spring` / `makeSpring` (damped oscillator, damping as a ratio), `lagged`, `lagAndTension`, `pendulum`, `cycle`, `visit` |
| `src/wave.js` | `front` / `radialFront` / `linearFront` / `weightedFront` (a wavefront over real distance), `arrivalTime`, `phaseShifted`, `spread` (discrete cellular) |
| `src/phyllotaxis.js` | `vogel` (Vogel's model: point i at i × the golden angle, radius scale × √i; the first k points of vogel(n) are vogel(k)), `GOLDEN` (exact, not 137.5), `fit`, `floretSize`, `variation` (a seeded turn, jitter within `JITTER_CAP`, and a count; never a different angle) |

Canvas edge modules need a browser.

| Module | What is in it |
|---|---|
| `src/stage.js` | `stage`: the canvas, DPR, resize, cached layers |
| `src/loop.js` | `loop` (the heartbeat; DOM-free when `matchMedia` and `raf` are injected) and `run` (stage + loop + reduced motion) |
| `src/pointer.js` | `pointer`: position in logical units, down and inside flags |
| `src/paper.js` | `grainPattern`, `paper` |
| `src/ink.js` | `ink`, `pencil` |
| `src/hatch.js` | `toPath`, `hatch`, `wash` |
| `src/gl.js` | `createGL`, `glSurface`, `compileProgram`, `shaderError`, `FULLSCREEN_VERT` |

## Implementation notes

- **Controller declarations:** Declare the controller with `let`. Under `prefers-reduced-motion: reduce`, `run()` draws its still before returning. If `draw` reads the controller, `const ctl = run(…)` hits the temporal dead zone; write `let ctl = null; ctl = run(…)` instead.
- **Deterministic seeds:** Identical seeds produce identical drawings. Numeric seeds hash to three decimal places, so `1` and `1.0001` resolve to the same seed.
- **Adaptive frame governor:** The governor steps quality down quickly and steps up slowly. It drops a level after one slow window, climbs after several calm windows, and doubles its backoff if a climb triggers slowdowns. Tie resolution, particle counts, or refresh rates to `level`, and pass `target: 1000 / 30` on displays locked at 30 Hz.
- **WebGL 2D fallback:** `glSurface(canvas, { frag, governor })` returns an `ok` flag; fall back to 2D rendering when it is `false`. It caps pixel counts, tracks the governor's quality level, handles `webglcontextlost` and `webglcontextrestored`, and cleans up GL objects via `release()`. Set size-dependent uniforms inside `draw((w, h) => …)` so they read the current backing-store dimensions.
- **Headless Chromium rendering:** Headless Chromium renders WebGL on the CPU, so its frame times do not reflect real GPU performance.

## Tests

`node --test "packages/engine/**/*.test.js"`, or `npm test` from the repo root.
