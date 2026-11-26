# The touch contract

How every interactive Susegad component responds to touch, pointer, and keyboard input. Mobile devices are the primary entry point for most guests and customers, so unresponsive controls break trust regardless of styling. `node tools/touch.check.mjs` (included in `npm run check`) enforces these rules.

Applies to every interactive component and to every individual control inside composite widgets (tabs, steppers).

## 1. A press answers within one frame, in every register

Use CSS `:active` with **no press-in transition** (`transition: none` on `:active`). Release may ease back in 150 ms or less.

| Register | Press feedback |
|---|---|
| `quiet` | 1 px settle (`translate: 0 1px`) plus a subtle background wash or border shift toward `--sg-text`. |
| `warm` | Border, rule, stroke, or fill mixes toward `--sg-text`, e.g., `color-mix(in oklab, <colour>, var(--sg-text) 25%)`. Hairline strokes may use 40% or full `--sg-text` (a 25% shift on a thin dark-mode stroke only moves 25/255 channels). No positional shift. |
| `playful` | Subtle compression (`scale: 0.97`, down to `0.93` on small drawings), released with `--sg-ease-spring` alongside a colour shift. |

Implementation rules:

- Use individual `translate` and `scale` properties rather than `transform`, avoiding conflicts with skin-level transforms.
- Pair any movement with a colour change so presses remain visible under `prefers-reduced-motion`.
- Put release easing on the resting rule (`transition: translate 120ms var(--sg-ease-out), scale 150ms var(--sg-ease-spring)`). When an element already transitions other properties, append `translate` and `scale` so `:active { transition: none; }` suppresses only the press-in.
- `translate` and `scale` do not apply to non-replaced inline boxes. Inline prose links respond via colour and `text-decoration-thickness`; `inline-block`, flex, or grid links (nav items, card links, footer links) also take movement.
- Clicking a `<label>` or the visual wrapper of a checkbox, radio, or switch activates the host control. Attach `:active` on the host (`sg-check:active …`) since ancestors of the pressed element match `:active`.
- Text-entry fields (OTP inputs, combobox inputs, signature fields) have no press state; focus is their active response, signalled via `:focus-visible`. Components with only text inputs are exempt from the press rule and marked accordingly by the check.
- Disabled controls must not show press feedback.

## 2. Motion under 300 ms, and none on keyboard-repeated actions

All interactive transitions must complete in under 300 ms (`--sg-dur-quick` 140 ms, `--sg-dur-calm` 280 ms). Ambient motion (flames, scenes) is outside this rule.

Held or repeated arrow keys must suppress transitions. `packages/core/input-modality.js` (imported by `core/component.js` for all `sg-*` elements) sets `:root[data-sg-input="key"]` while any navigation key is held (`Arrow*`, `Home`, `End`, `PageUp`, `PageDown`) and resets it to `"pointer"` once all navigation keys are released or on any pointer press. Single `Space` or `Enter` presses do not set `"key"`, allowing toggle transitions to animate. Components must disable transitions under `"key"`:

```css
:root[data-sg-input="key"] sg-tabs *,
:root[data-sg-input="key"] sg-tabs *::before,
:root[data-sg-input="key"] sg-tabs *::after { transition: none !important; }
```

List pseudo-elements explicitly: `*` excludes `::before` and `::after`, and `:is()` cannot accept them (for example, a radio dot is a `::before` transitioning `transform`).

Components supporting arrow-key selection (tabs, radios, menus, listboxes) must include this rule. `touch.check.mjs` holds `ArrowRight` on radios and tabs and fails if any CSS transition runs.

## 3. Reduced motion keeps the colour and drops the movement

Under `prefers-reduced-motion: reduce`: omit `translate`, `scale`, and release easing while keeping the colour change. Implement via `@media (prefers-reduced-motion: reduce)` in component CSS or by reading `ctx.motion` (held at `still` by core) in JS skins. Components without movement need no extra block. `touch.check.mjs` verifies zero movement on press under reduced motion.

## 4. Focus

Every interactive component provides a `:focus-visible` style (outline, ring, or underline) on the control or its enclosing dropzone (when the native input is visually hidden, as in `file-drop`). Use `--sg-focus`, `--sg-focus-width`, and `--sg-focus-offset`.

## 5. Sound and haptics: confirm and complete, never every tick

Call `cue(name, { register })` from `packages/sound` (pairing `play()` and `haptic()`, gated on the sound switch being enabled and a prior user gesture, never on load) strictly on **confirm** and **complete** events:

| Event | Cue |
|---|---|
| Toggle or sound switch turned on | `confirm` |
| Form, order, or copy action succeeded | `confirm` |
| Workflow or checklist completed (all items checked, final step finished) | `complete` |
| Validation or action error | `error` |

Never trigger cues on navigation ticks (tab switches, radio steps, keystrokes, hover) or when turning a toggle off.

`haptics.js` keys its patterns to the Web Haptics proposal names (`tick`, `success`, `error`, plus `complete`). Legacy cue aliases remain supported (`confirm` maps to `success`), making future adoption of `navigator.playHaptics(effect)` a one-line change inside `haptic()`.

## 6. The native switch

`sg-toggle` and `sg-sound-switch` set the `switch` attribute (`<input type="checkbox" role="switch" switch>`). On iOS, tapping a native switch triggers the system haptic (the only supported web haptic on iOS); other engines ignore the attribute. Do not attempt to trigger it by programmatically clicking a hidden switch (blocked since iOS 26.5).

Verified (`toggle.check.mjs` across Chromium, Firefox, and WebKit in all three registers): skins render identically with or without `switch`, the accessibility tree exposes `switch "…"`, and `Space` toggles state. **Untested:** the physical iOS haptic itself. Playwright WebKit 26.6 on Windows does not implement `switch` (`input.switch` is `undefined`), so physical iPhone verification is required for the system haptic and native switch rendering.

## 7. The check

Run `node tools/touch.check.mjs` (`--static` skips browser checks, `--only tabs,toggle` filters components, `--json` emits JSON). It validates broken fixtures in `tools/fixtures/touch/` first (each must fail for the reason in `expect.json`, while the good fixture must pass) before scanning the library.

### Interactive component detection

Interactivity is inferred from source rather than a manual allowlist: a component is interactive if its demo markup contains `button`, `a[href]`, `summary`, `select`, `textarea`, non-hidden `input`, `tabindex`, or a control `role`, or if its scripts create those elements (`createElement('button')`, `mk('button', …)`, `h('a', …)`) or set `tabindex`. Inline `const CSS = ...` templates in scripts are scanned alongside CSS files. Demo buttons outside the component tag (such as replay buttons) are excluded. `NOT_INTERACTIVE` in `touch.check.mjs` provides an explicit exclusion hook with required justification (currently empty).

### Static pass

For each interactive component, static analysis requires:

- an `:active` rule (outside `:not(:active)` and not restricted to reduced motion) setting a visible property (`translate`, `scale`, colour, border, shadow, fill, or filter; `transition`-only rules fail);
- a `:focus-visible` rule setting an outline, shadow, border, background, or underline;
- reduced-motion handling (`@media (prefers-reduced-motion: reduce)` or `ctx.motion`) if the component uses `transition`, `animation`, or `.animate()`.

### Browser probe

Static analysis cannot catch no-op `:active` rules (e.g., setting a colour to its existing value). In each register, with and without reduced motion, the browser probe hovers the control, settles, presses the mouse, waits one frame, and asserts a computed-style change on a visible node within the component with **no CSS transition running** on press-in. Under reduced motion, it requires a style change with **zero positional movement**. It then Tabs to the control to verify focus styling and holds an arrow key on radios/tabs to confirm zero transitions run. Fixtures cover each bypass vector (`hollow-press`, `hidden-press`, `ring-none`, `slow-press`, `arrow-motion`) plus helper-created controls (`mk-built`).

Limits of automated checks: visual aesthetics of the press, colour contrast of active states, and controls only shown in dynamic sub-views (e.g., open combobox lists or menu items) must still be verified in screenshots.
