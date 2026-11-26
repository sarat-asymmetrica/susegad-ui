# Core

The register, the scene contract and `<sg-scene>`. Plain ES modules, no dependencies beyond `../engine/index.js`. Importing `index.js` in a browser defines the element; in Node it only exports.

```html
<script type="module" src="susegad/scenes/kolam/index.js"></script>
<sg-scene name="kolam" seed="7">
  <h2>The door is open</h2>
  <p>Three rooms above the paddy.</p>
</sg-scene>
```

## The register (`register.js`)

| Export | What it does |
|---|---|
| `readRegister(el)` | The element's effective register: its own `register` or `data-register`, else the nearest ancestor's (through shadow roots), else `warm`. Save-Data and devices with 1 GB of memory or less step down one. |
| `effectiveMotion(el, { forScene = true })` | `'still'`, `'state'`, `'ambient'` or `'full'`. Reduced motion gives `'still'`. Quiet gives `'still'` for scenes and `'state'` for components (only the transitions state needs, under 200ms). Warm gives `'ambient'`, playful `'full'`. |
| `registerState(el)` | Everything at once: `{ register, declared, motion, reducedMotion, saveData, theme }`. |
| `observeRegister(el, cb)` | Calls `cb(registerState(el))` when any register input changes (an ancestor's attribute, `data-theme`, `prefers-reduced-motion`, colour scheme, or Save-Data). One shared MutationObserver serves all subscribers and returns an unsubscribe function. |
| `resolveRegister({ own, ancestors, reducedMotion, saveData, lowPower })`, `resolveMotion(register, opts)`, `stepDown`, `normalizeRegister` | The pure rules, tested in Node. |

## Scenes (`define-scene.js`)

`defineScene(def)` validates and registers a scene, and returns the frozen definition (a scene module's default export). `getScene(name)`, `whenSceneDefined(name)` and `sceneNames()` read the registry. The registry lives on `globalThis`, so two copies of core share it.

```js
defineScene({
  name: 'kolam',
  meta,                       // { title, alt, caption, keys?, W, H, seed?, stillTime?, prompt, map, credit, tier, ... }
  params: {
    progress: { type: 'number', default: null, min: 0, max: 1 },  // null default: "unset" means something
    grid:     { type: 'int', default: null, min: 3, max: 9 },
    palette:  { type: 'enum', default: 'auto', values: ['auto', 'flour', 'rangoli'] },
  },
  model,                      // ({ time, seed, register, params, W, H }) => plain data; may return { settled: true }
  createRenderer,             // (host, opts) => Renderer, see below
  kind: 'canvas2d',
  interactive: ['playful'],   // registers where the scene takes focus and pointer input
  status: p => p.progress === null ? '' : `${Math.round(p.progress * 100)}% done`,  // the short part only
});
```

Param types are `number`, `int`, `bool`, `string` and `enum`. Attribute names are the kebab-case of the keys. Values are coerced and clamped; unreadable values fall back to the default. A bare boolean attribute is true; `false`, `0`, `off` and `no` are false. The helpers are exported too: `coerceParam`, `paramsFromAttributes`, `mergeParams`, `defaultParams`, `coerceSeed`, `toKebab`, `toCamel`.

### The renderer

```js
createRenderer(host, { W, H, register, motion, seed, governor, scene, invalidate, advance }) => ({
  render(data, frame),        // frame: { time, dt, calm, pointer, quality, still, epoch, register, motion }
  setRegister?(register, motion),  // without it, the element makes a new renderer
  restyle?(),                 // the theme changed: re-read colours, repaint cached layers
  activate?(pointer),         // click, Enter or Space in an interactive register
  ready?,                     // a promise, for renderers that paint in time slices: sg-ready waits for it
  destroy(),
})
```

- `host` is the drawing layer inside the shadow root, already sized to `W / H` by `aspect-ratio`. Make the canvas with the engine's `stage(host, { W, H })`. The element puts the role on `host` itself: `img` normally, `application` (focusable) in an interactive register. Don't add focusable children or your own key listeners; the element turns keys into `frame.pointer` and calls `activate`.
- `invalidate()` requests one redraw when the loop is not running (after a resize, for example). A call made during a draw schedules exactly one more frame, even if that draw put the scene to sleep. Call it only when work remains, never unconditionally on every render, or a settled scene will keep redrawing every frame.
- `advance(seconds)` moves the scene clock on. Kolam uses it so a pouring hand hurries the drawing while the model stays a pure function of time.
- `frame.calm` holds the slotted elements' boxes in logical units. Quieten motion inside and near them.
- `frame.pointer` is `{ x, y, inside, down, keyboard, travel }` in logical units. The arrow keys move it too (`keyboard: true`), so a renderer that answers the pointer answers the keys for free.
- `frame.epoch` goes up on `replay()` and `reseed()`: reset any interaction state when it changes.
- `frame.still` is true for the reduced-motion still.
- `readColors(el, { name: cssColor })` resolves tokens, `var()` fallbacks, `light-dark()` and OKLCH to hex for canvas code.

## `<sg-lazy>` (`lazy.js`, item `core-lazy`)

Renders a static poster first and loads the scene on demand. `<sg-lazy>` wraps a `<picture>` (AVIF, WebP, JPG) and a hidden `<sg-scene>`: the poster paints first and renders without JavaScript, while the engine and scene module are fetched when the wrapper approaches the viewport. Auto-loading is skipped under `prefers-reduced-motion: reduce`, Save-Data, the quiet register, or devices with 2 GB of memory or less, leaving the poster as the static fallback until the user calls `start()`. It ships as a separate module (`lazy.js`) and registry item so poster-only pages avoid fetching `index.js` (about 120 KB of source, mostly the engine). Standalone `<sg-scene>` elements still mount immediately. See `lazy.docs.md` and decision 0024.

## `<sg-scene>` (`scene-element.js`)

Attributes: `name`, `register`, `seed`, `paused`, `label`, `movable`, `words-at`, and every param. Changing any of them updates the scene with no glue code, so a server can swap them (htmx).

| Member | |
|---|---|
| `play()`, `pause()` | Start or stop motion. `play()` works under `prefers-reduced-motion: reduce` when explicitly triggered by the user. |
| `replay()` | Reset to the start and play. |
| `reseed(seed?)` | Draw with the given seed, or advance to the next seed. |
| `set(params)` | Merge and coerce params. Calls made before the definition loads are queued and applied on mount. |
| `still()` | Draw the finished still (`meta.stillTime`) and stop. |
| `destroy()` | Tear down permanently. |
| `playing` | True while frames are running. Becomes false off screen and in hidden tabs. |
| `wanted` | The user's intent: true after `play()`, false after `pause()` or `still()`, regardless of viewport visibility. |
| `params`, `seed`, `meta` | Read-only. `meta.W` and `meta.H` are the logical units. |
| `lastPointer` | `{ x, y, inside, down, keyboard }` in logical units, the last pointer the renderer saw; `null` before any input. The reading panel handles its own pointer events so taps on text do not pass through. |
| `keepClear(id, rect)` | Adds a rect (logical units) to the keep-away list, replaces an existing rect with the same id, or removes it when passed `null`, then triggers a redraw. Any overlay element (a badge, note, or pane) can register (decision 0021). |
| `calm` | Copy of the keep-away list passed to the renderer: slotted text rects followed by `keepClear` rects. |
| `wordsAt` | With `movable`: current offset `{ x, y }`, or `null` at the default position. |
| `sg-words-moved` event | With `movable`, dispatched when the reading panel is released or moved by keyboard. `detail: { x, y, home }`, in fractions of free space (`0` flush top/left, `1` flush bottom/right). Bubbles and is composed. |
| `sg-ready` event | Dispatched after the first frame renders, and after `renderer.ready` settles when present. Bubbles and is composed. |
| `sg-state` event | Dispatched when `wanted` or the still state changes. `detail: { wanted, still, playing }`. |

Scene lifecycle and features:

- **Registers and motion:** Follows `registerState`. Quiet and reduced-motion states render the still frame, and transitions into or out of quiet take effect immediately.
- **Automatic pausing:** Pauses off screen (via IntersectionObserver), in hidden tabs, and when the model returns `settled`. Wakes on `set()`, pointer events, keyboard input, or register changes.
- **Reading layer:** Slotted content renders over the scene on a scrim (`--sg-scrim` background, `--sg-scrim-ink` or `--sg-text` foreground). When the panel exceeds 45% of the scene height (on phones or wide scenes), it stacks below the scene (adding class `stacked`) and returns above when below 40%. Calm rects then include only text overlapping the canvas. Position the overlay with `--sg-reading-place` (default `end start`) and `--sg-reading-inset`, or style via `::part(panel)`, `::part(reading)`, `::part(stage)`, and `::part(toggle)`. The panel hides when empty.
- **Calm rects:** A ResizeObserver measures slotted elements and passes their bounds (plus `keepClear` rects) to the renderer. Changes to `--sg-reading-place` on the element, an ancestor class, or a `<style>` tag trigger re-measurement.
- **Movable reading panel:** `<sg-scene movable>` adds a drag handle ("Move the words") to the reading panel corner. Users can drag it or move it with arrow keys (`Shift` for larger steps, `Home` to reset), with a live status line announcing position. Movement uses a CSS transform clamped within the frame and re-measures calm rects live. Warm and playful registers apply frosted glass (`--sg-glass-blur`, `--sg-glass-tint`), and the panel keeps clear of the pause button. Disabled in quiet mode and when stacked below the scene. Persist position via `words-at="0.5 0.5"` and `sg-words-moved`. Loaded on demand (`movable.js`).
- **Pause button:** A native `<button>` labelled "Pause animation" with `aria-pressed`, placed top-right in warm and playful registers whenever the scene can animate (WCAG 2.2.2). Hidden in quiet mode and while settled.
- **Accessible labels and status:** The drawing uses `role="img"` labelled by `label`, `meta.alt`, or `meta.title`. Status updates describe the task rather than the visual: the scene's `status(params, meta)` returns the short value (`"40% done"` or `""`), and the element announces `${label}: ${status}` in a polite live region (`label` from the `label` attribute or `meta.title`). For example, `<sg-scene name="kolam" progress="0.4" label="Upload progress">` announces `"Upload progress: 40% done"`. Announcements throttle to once per second and fire only when the text changes.
- **Keyboard interaction:** In interactive registers, the drawing is focusable (`role="application"`, described by `meta.keys`) with a two-tone focus ring. Arrow keys move `frame.pointer` (`Shift` for larger steps), and `Enter` or `Space` invokes `activate`.
- **Deferred name attribute:** An `<sg-scene>` connected without a `name` mounts as soon as `name` is set. Verified by `scene-element.check.mjs`.
- **DOM moves:** `moveBefore()` preserves running state (`connectedMoveCallback`), as does detaching and re-attaching within the same task via `append()`.
- **Adaptive quality:** The engine's frame governor tracks every frame and passes `frame.quality` in `[0.25, 1]`.

## Components (`component.js`)

A separate registry item, `core-component` (decision 0005). Every `<sg-*>` component extends `SgElement` and is registered with `defineComponent(tag, Class)`.

```js
import { SgElement, defineComponent } from '../../core/component.js';

class SgProgress extends SgElement {
  static native = 'progress';                              // the native child it enhances: this.native
  static observedAttributes = ['register', 'label'];
  static skins = { quiet: () => import('./skins/quiet.js'), warm: …, playful: … };
  state() { return { /* plain data for the skin */ }; }
  connected() {}      // optional: after mount
  disconnected() {}   // optional: after teardown
}
defineComponent('sg-progress', SgProgress);
```

- A skin module exports `mount(el, ctx)`, which returns `{ update(state), destroy(), restyle?() }`. `ctx` is live: `host`, `native`, `register`, `motion` (`still`, `state`, `ambient` or `full`), `visible` and `emit`.
- `update()` batches into one microtask, then calls `skin.update(state())`. Any observed attribute change calls it.
- A register or motion change swaps the skin. A missing skin falls back to a quieter one, never a louder one. A theme change calls `restyle()`, or remounts when the skin has none.
- One shared IntersectionObserver sets `visible` and calls `update()`: animate only while `ctx.visible` is true. Reduced motion gives `motion === 'still'`.
- `moveBefore()` and a move within one task keep the skin running.
- `emit(name, detail)` dispatches a bubbling, composed event. After each skin mounts, the element fires `sg-skin` and sets `data-skin`. A skin that fails to load logs a warning, and the native element keeps working.
- **Enforcing `[hidden]`:** Because component `display` rules override the user-agent `[hidden]` rule, `defineComponent` adds `tag[hidden] { display: none !important }` to a shared adopted stylesheet for every defined tag. Components should also include this rule in their own CSS for pages without JavaScript. Verified by `component.check.mjs`.

## Where this differs from decision 0001

- `effectiveMotion` can also return `'state'`, for components in quiet.
- Params may default to `null`, meaning "unset". Kolam's `progress` needs it: when it is unset, time draws; when it is set, time stands still. 0001 showed `default: 0`.
- `createRenderer` also receives `scene`, `invalidate` and `advance`. Renderers may add `restyle` and `activate`. `frame` also carries `still`, `epoch`, `register` and `motion`. All of these are additions; the 0001 shapes still work.
- `defineScene` accepts `interactive` and `status`. Renderers may expose `ready`. The element adds `wanted`, `meta`, `lastPointer` and the `sg-state` event.
- `meta` may carry `alt`, `keys`, `seed` and `stillTime`.
- `readColors` and `registerState` are extra exports.
