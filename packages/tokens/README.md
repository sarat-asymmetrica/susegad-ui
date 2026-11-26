# Tokens

Colour, type, space, motion, sound and the register for Susegad UI, as CSS custom properties with a JS mirror.

```html
<link rel="stylesheet" href="susegad/tokens/fonts.css">
<link rel="stylesheet" href="susegad/tokens/tokens.css">
<html data-palette="casa" data-theme="dark" data-register="quiet">
```

- `data-palette="susegad|casa|azulejo|haldi"`: the colour palette. Default `susegad`.
- `data-theme="light|dark"`: leave unset to follow the user's system setting.
- `data-register="quiet|warm|playful"` (or `register="..."`): default `warm`.

All three work on `:root` or on any element. Themes use `light-dark()`, so a theme resolves via `color-scheme`. Browsers without `light-dark()` receive a hex fallback on `:root`.

## What to read

Components reference semantic roles rather than raw pigments.

| Role | Use |
|---|---|
| `--sg-surface`, `-surface-raised`, `-surface-sunk` | grounds: the page, cards, wells and inputs |
| `--sg-text`, `-text-soft`, `-text-faint` | text; all three are 4.5:1 or more on every surface |
| `--sg-accent`, `--sg-on-accent` | the primary act as a fill, and the text on it |
| `--sg-accent-text` | the accent as text: links, the active tab |
| `--sg-success`, `-warning`, `-danger`, `-info` | status text and icons, 4.5:1 or more |
| `--sg-focus` | focus rings, 3:1 or more on every surface; draw them at `--sg-focus-offset` |
| `--sg-rule`, `--sg-rule-strong` | hairlines, and control borders (3:1 or more) |
| `--sg-scrim` | a translucent paper wash behind text on a scene |
| `--sg-selection` | `::selection` background |
| `--sg-lift` | the soft shadow under a raised card. Its colour, `--sg-shadow`, is the ink by day and near-black at night, so a lifted card never glows in the dark theme. Use it rather than defining custom shadows. |
| `--sg-pencil` | drawing only: pencil strokes and construction lines that need no text contrast. Fainter than every text role, never used for text. In Casa light, it matches `#93897A`. |

Pigments (`--sg-laterite`, `--sg-kokum`, `--sg-pool` and so on) are for drawing and decoration.

Canvas code cannot read these as written: a 2D context does not parse `light-dark()` or `var()`, and older ones do not parse OKLCH. Take hex from the JS mirror, `roleHex(palette, theme)` in `tokens.js` (`roleHex('casa', 'light').pencil` is `'#93897A'`), or resolve a live element's colour with `readColor(el, 'pencil').hex`, which follows the page's palette and theme.

A nested `data-theme` changes `color-scheme`. An element inside it must read the tokens itself (`color: var(--sg-text)`). A colour inherited from outside was already resolved for the outer theme.

Type: `--sg-font-display`, `-body`, `-hand` and `-mono` cover Latin, Devanagari and Kannada. Each stack names the self-hosted faces first (Castoro, Tiro Devanagari Marathi, Tiro Kannada, Mukta, Noto Sans Kannada, Kalam). Next comes a metric-matched fallback (`'Castoro Fallback'` is Georgia stretched to Castoro's metrics), then system faces, Latin before Indic. `fonts.css` declares the faces, split by script with `unicode-range`, so a page downloads only what it shows; `fonts/README.md` has the licences and sources. No request leaves the site. Without the fonts the page still reads: Georgia and Arial for Latin, Nirmala UI or Kohinoor for the Indic scripts. `:lang(mr|kok|kn|hi|...)` gives Indic text more line height. Also: `--sg-step--1` to `--sg-step-5` (fluid), `--sg-leading-*`, `--sg-measure`, `--sg-space-1` to `--sg-space-8`, `--sg-radius-*`, `--sg-hairline` (0.5px on dense screens).

Motion: `--sg-dur-instant | quick | calm | slow | ambient | fade` and `--sg-ease-out | in-out | spring | ink`. The register sets the durations:

| | calm | slow | ambient | spring overshoot | ornament | wobble | sound |
|---|---|---|---|---|---|---|---|
| quiet | 160ms | 190ms | none | none (ease-out) | 0 | 0 | confirmations |
| warm | 280ms | 560ms | 9s | 3.8% | 1 | 0.6 | soft |
| playful | 340ms | 700ms | 7s | 17.9% | 2 | 1.4 | full |

Under `prefers-reduced-motion: reduce`, every movement duration becomes 0.01ms, ambient stops and `--sg-motion-scale` is 0. Only `--sg-dur-fade` (150ms) remains, for opacity. Sound tokens (`--sg-sound-tick | confirm | complete | error`) name synth patches; the sound layer plays them, and it is off by default.

## Teental: the sixteen-beat stagger

A linear ease staggers a list by a flat multiple of the item index, giving every step the same wait. Teental staggers by a rhythmic cycle instead, giving lists natural phrasing rather than a metronome beat.

*After* Khaprumama Parvatkar and teental, the sixteen-beat Hindustani rhythmic cycle he played on tabla and ghumot. The stagger models timing as a recurring cycle: a strong first beat (sam), a three-beat rest two-thirds through (khali, where the bass drum drops out), and entries landing on the active beats between them. Nothing enters on a khali beat, mirroring the cycle's silent stroke. `talaDelay()` computes timing offsets only; no audio ships with it.

`tala`, `talaBeats()` and `talaDelay()` live in `tokens.js` (see the inline comment there for usage in lists), with `--sg-tala-beat` setting the CSS beat duration for pure-CSS staggers. Used in Drawer, Menu, and scroll sections. Ported from the sketchbook's Teental study (Volume III).

## Utilities

`tokens.css` also carries two classes that every component and recipe may rely on:

```html
<span class="sg-vh">3 of 8 files uploaded</span>
<a class="sg-vh sg-vh-focusable" href="#main">Skip to the booking form</a>
```

- `.sg-vh` hides text from sight but not from screen readers. It clips the text to nothing with `clip-path: inset(50%)`, at 1px, absolutely positioned, with no wrapping so it is read as one phrase. Never use `display: none` or `visibility: hidden` for this; both remove the text from assistive tech too.
- `.sg-vh-focusable` brings it back while it has keyboard focus, on the raised surface with the focus ring. It is for skip links and similar.

They are defined in `tokens.js` (`utilities`) and generated like everything else; the tests check both are present.

## The palettes

### Susegad

Monsoon-indigo ink on handmade cream, paired with the pigments from the sketchbook studies. Laterite (Chiro) is the accent, kokum (Vel) is danger, haldi is warning, paddy (Shet) is success, and the monsoon sea (Ghat) is info. In dark mode, the surface shifts to deep monsoon sky.

### Casa

A Goan house palette ported directly, with every light value matching its original hex (verified by tests). Four adjustments were needed to meet WCAG AA across every surface:

- `ink-faint` was `#93897A` (3.03:1, labels only); deepened to `#6D6456` (4.59:1 on `paper-deep`), with the original preserved as `--sg-casa-faint`.
- `info` deepens pool slightly to `#166E82` because the original `#1F7488` (4.23:1 on `paper-deep`) meets focus contrast but falls short for body text.
- `danger` uses laterite; at 4.78:1 on the deepest ground, it meets text contrast requirements.
- Selection wash and scrim tokens were added.

Dark mode follows the house's night palette: `#14161C` ground with `#E8E2D6` ink.

### Azulejo

Derived from the painted tiles of Goa's Portuguese-era houses and churches (plus majolica): cream glaze, cobalt ink, lemon, and leaf green. Created for the `tile-band` component, with every text role passing AA across all three surfaces in both themes. Cobalt serves as the primary accent and focus ring in light mode; dark mode uses deep cobalt ground, cream ink, lifted cobalt (`#8FB2F2`) accent, and lemon focus rings. Tile pigments (`--sg-cobalt`, `--sg-cobalt-bright`, `--sg-lemon`, `--sg-leaf`, `--sg-glaze`, `--sg-wash`) are strictly for drawing and fills, never text on cream. Tiles retain fixed colours in both themes by reading pigments rather than surface grounds. Note two palette choices: `warning` uses lemon at night and darkened mustard (`#7A5500`) in daylight for contrast on cream, while `danger` adds a terracotta red outside the traditional azulejo glaze.

### Haldi

Inspired by kitchen posters: turmeric and marigold grounds with curry-leaf green and tomato red for ink and accents on warm cream, built for food, festival, and market interfaces that need bright, warm colour. Dark mode shifts to deep curry-leaf green (`#183312`) with cream ink, keeping yellows as pigments and turmeric as accent and focus ring. Pigments (`--sg-turmeric`, `--sg-marigold`, `--sg-curry-leaf`, `--sg-tomato`, `--sg-cream`, `--sg-coral`, `--sg-leaf-bright`) are for drawing and fills; turmeric, marigold, and coral are never text on cream. Derived from reference poster values with these contrast adjustments: `ink` darkens curry leaf (`#1F3A14`, 9.8:1+, while the printed `#2F5D1E` stays as pigment, `success`, and daylight focus ring); `warning` darkens marigold to burnt mustard (`#7A4A00`) in daylight; `danger` deepens tomato (`#9E1F18`); and `info` adds leaf-teal (`#2A5F57`) as the reference poster lacks blue. Tomato (`#B3261E`, unchanged) is the primary daylight action at 5.1:1+. At night, `accent`, `accent-text`, `info`, and `focus` use turmeric, `danger` uses coral, and `success` uses `--sg-leaf-bright`.

### Lowest contrast of each text role, on its worst surface

| | text | soft | faint | accent | success | warning | danger | info |
|---|---|---|---|---|---|---|---|---|
| Susegad light | 11.36 | 5.96 | 4.60 | 4.58 | 4.59 | 4.60 | 7.81 | 4.59 |
| Susegad dark | 12.71 | 7.99 | 4.74 | 4.60 | 4.62 | 8.19 | 4.61 | 5.12 |
| Casa light | 11.98 | 4.93 | 4.59 | 4.64 | 5.82 | 5.14 | 4.78 | 4.62 |
| Casa dark | 12.61 | 7.55 | 4.72 | 5.61 | 4.62 | 4.59 | 4.62 | 7.31 |
| Azulejo light | 11.37 | 6.59 | 4.77 | 6.74 | 5.17 | 5.39 | 6.04 | 5.14 |
| Azulejo dark | 12.33 | 8.87 | 5.98 | 6.70 | 7.08 | 9.03 | 6.68 | 6.70 |
| Haldi light | 9.75 | 6.04 | 5.21 | 5.08 | 6.03 | 5.81 | 6.12 | 5.68 |
| Haldi dark | 9.55 | 7.36 | 5.49 | 6.71 | 6.50 | 5.08 | 5.88 | 6.71 |

These numbers use the 8-bit colour the browser paints. The tests also check on-accent against the accent fill, text and soft text on the selection and on the scrim over pure black and pure white, and focus and control borders at 3:1.

## Palette from photographs

```sh
node packages/tokens/tools/palette-from-photo.mjs a.webp b.jpg --name client --out client.css [--compare casa]
```

This writes a `[data-palette="client"]` block in the same shape as the built-in palettes, plus a JSON report of the swatches, pigments and every contrast ratio. Chromium (from Playwright) decodes the images. The colour work in `palette.js` is pure and runs in Node:

1. Sample every photo on an even grid and convert to OKLab.
2. Cut the samples into 16 colours with median cut, then refine with Lloyd passes so each colour's share is real.
3. Cut the chromatic pixels on their own, and sweep 15° hue bins so small, distinct accents (such as a red stair) are preserved rather than averaged into wall tones.
4. Take the paper's hue from the most common light surface and the ink's hue from the shadows. Lightness comes from the reading contract.
5. Fit every text colour to 4.5:1 on all three grounds, starting light so it keeps as much colour as AA allows. Do the same for dark.

### Run on ten A-grade photographs of a Goan house

`palettes/casa-photo.css` and `.json` come from the same ten frames the hand palette was sampled from (facade, gate, nameplate, doors, balcao, wing, carport, stair, pool, detail). The run took 165,280 samples.

- The largest colours were bone `#BCAE8B` (9.1%), weathered teak `#4A3F32` (8.5%), `#73654C` (7.6%) and eave shadow `#1D160E` (7.3%).
- The pool came out at 4.8% of pixels; the hand notes measured 4.9%.
- The pigments found were ochre `#C78330`, pool blue `#56CBE3`, garden olive `#8A943A` and the stair's terracotta `#97433E` (0.3% of pixels, found by the hue sweep).
- The lowest text contrast is 4.60:1.

| Role | By hand | From photos | ΔE (OKLab × 100) |
|---|---|---|---|
| paper | `#F4F0E6` | `#F3EEE3` | 0.6 |
| paper-raised | `#FBF9F4` | `#FAF7F1` | 0.6 |
| paper-deep | `#EAE4D6` | `#E8E2D3` | 0.6 |
| rule | `#DED8C8` | `#DDD6C4` | 0.7 |
| ink | `#2E2419` | `#2A2416` | 1.0 |
| ink-soft | `#6A5F4E` | `#5A5241` | 5.0 |
| ink-faint (AA) | `#6D6456` | `#6A6354` | 0.6 |
| teak (accent) | `#7E5F32` | `#905700` | 4.1 |
| tile (warning) | `#8F4C20` | `#905700` | 3.7 |
| pool (info, AA) | `#166E82` | `#006E7F` | 0.9 |
| moss (success) | `#4C5A42` | `#616900` | 8.8 |
| laterite (danger) | `#A4452C` | `#9F4A45` | 2.9 |

Around 1 is a just-noticeable difference. The grounds, ink, faint ink, and pool match closely in practice; the remaining deltas reflect explicit design choices:

- **Ink soft:** The extractor targets 6:1 to separate `ink-soft` from `ink-faint`, whereas the hand-picked value is 5.49:1.
- **Teak and tile:** Because the photos share a single warm brown family, the extractor assigns one hue to both `accent` and `warning`; the designer split them by semantic role.
- **Moss:** The extractor keeps the raw garden green, whereas the designer desaturated it for a quieter verified state.

The CLI generates an accessible starting palette in one command; use `--ground-hue` and manual edits to refine semantic roles.

## Files

| File | Purpose |
|---|---|
| `tokens.css` | Generated CSS custom properties; do not edit by hand |
| `fonts.css`, `fonts/` | Self-hosted WOFF2 (OFL), 15 files (632 KB total), generated by `tools/build-fonts.py` |
| `tokens.js` | Source definitions (palettes, type, space, motion, sound, registers) plus `readToken` and `readColor` |
| `color.js` | OKLab/OKLCH conversion, gamut mapping, WCAG contrast, and `fitContrast` |
| `palette.js` | Pure pixel-to-palette extractor |
| `tools/build-css.mjs` | Generates `tokens.css` from `tokens.js` (`--check` to verify) |
| `tools/build-fonts.py` | Downloads pinned google/fonts commits, subsets by script, and writes `fonts/` and `fonts.css` (requires `pip install fonttools brotli`) |
| `tools/palette-from-photo.mjs` | Photo palette CLI |
| `tools/preview-shots.mjs` | Captures `preview.html` screenshots into `.shots/tokens/` with console error logging |
| `preview.html` | Matrix preview of every palette, theme, and register with measured ratios in Latin, Devanagari, and Kannada |

After changing `tokens.js`, run `node packages/tokens/tools/build-css.mjs`. Then run the tests with `node --test packages/tokens/tokens.test.js` (or `npm test`).

## Known limits

- The hex fallback covers `:root` only. A nested palette or theme needs `light-dark()` (Chrome 123, Firefox 120, Safari 17.5).
- Kannada has no hand face yet, so `--sg-font-hand` falls back to Noto Sans Kannada for it.
- `rule` in the light themes is a hairline at about 1.3:1. Anything a user must see to operate, such as input borders, uses `rule-strong`.

## Bake and reflow

Colour is prepared once and recomposed by arithmetic. `bake.js` names that
shape. `bake(palette)` keeps every role's OKLCH axes (light, dark, the
translucent roles) as plain JSON; `recolor(cache, options)` is the arithmetic
over it, with no DOM and no parsing. With no options it gives the same colours
`resolveRoles` gives for every shipped palette, role by role: the same L, C and H
(to the last bit) and the same hex. A translucent role (`scrim`, `shadow`) has the
same colour and alpha, and its `css` string carries the alpha
(`oklch(94.67% 0.0127 86.83 / 0.86)`), where `resolveRoles` leaves it off. A palette from
`palette-from-photo` bakes the same way (`--cache cache.json` writes one).

```js
import { bake, recolor, ramp, flatness } from './bake.js';

const cache = bake('casa');                                   // once
const night = recolor(cache, { dark: true, register: 'quiet' }); // per use
night.roles.text.hex;                                          // the same as roleHex('casa', 'dark').text

// a retint: shift the hue and the contrast floors are held (a text role that
// falls under 4.5:1 is pulled back, and `night.violations` says if any are left)
recolor(cache, { hueShift: 40, chromaScale: 0.8 });

// a ramp between any two roles, on the straight line between them in OKLab, so
// each step looks the same size (a line can, rarely, leave sRGB; checkRamps flags it); `flatness(ramp(...))` says how even it is
ramp(cache, { from: 'surface', to: 'accent', steps: 9 });
```

`gamut: 'srgb'` lowers chroma until each colour fits sRGB (for canvas); the default
leaves colours as authored, as `tokens.css` does. `register` is carried along with
its glass settings; colour itself does not change with the register today, so the
option is inert for colour. The generated ramps are gated for evenness (`checkRamps`);
the hand-set paper-to-ink ladder is uneven by design and is gated by its contrast
floors instead. `palette-from-photo --cache` runs `checkRamps` on the cache it writes
and exits non-zero if a ramp bunches.
