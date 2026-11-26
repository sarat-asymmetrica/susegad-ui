# Field

*A label over a ruled line, for a line of text, a longer message or a choice from a list. In warm, the line is drawn in pencil on the page and inks as you use it.*

It is a native `<label>` and `<input>`, `<textarea>` or `<select>` underneath, so it types, autofills, validates and submits without JavaScript.

```html
<link rel="stylesheet" href="susegad/components/field/field.css">
<script type="module" src="susegad/components/field/field.js"></script>

<sg-field>
  <label for="name">Your name</label>
  <input id="name" name="name" required autocomplete="name">
</sg-field>

<sg-field>
  <label for="msg">Anything else</label>
  <textarea id="msg" name="message" rows="4"></textarea>
</sg-field>

<sg-field>
  <label for="room">Room</label>
  <select id="room" name="room"><option value="">Choose a room</option><option value="loft">Loft</option></select>
</sg-field>
```

| Put inside | What it does |
|---|---|
| `<label>` | The field's name. Linked to the control; a label without `for` is linked for you. |
| `<input>`, `<textarea>` or `<select>` | The control, with every native attribute (`required`, `type`, `maxlength`, `autocomplete`…). |
| `<sg-field-note>` | The note that says what is wrong (see the field note). |

## The prompt

Make a text field web component that wraps a native label and an input, textarea or select: `<sg-field><label for="name">Your name</label><input id="name" required></sg-field>`. The native control does everything (typing, autofill, validation, submitting); JavaScript only adds to it. Without JavaScript, style the field as a line in a notebook: the label above, a faint writing strip, and a hairline rule under the words that meets 3:1 against the page. Rule a textarea like a notebook page, with rules that scroll with the words. A select is the same ruled line with a small chevron, and stays the native select; in warm and playful the ink runs under the chosen option's words, and nothing while none is chosen. If the field holds no input, textarea or select, draw nothing and throw nothing. Link a label that lacks `for`. Near a maxlength, show how many characters are left, and say it aloud only at 20, 10 and 0, not at every key. Give it three registers. Quiet: exactly the ruled line, nothing drawn and nothing moving. Warm: write on the paper itself, with no well. Draw the resting rule in pencil, in the text ink: a seeded line that wanders a little, lighter where the pencil lands and lifts, run a few pixels past both ends of the field, with a lighter second pass over part of it and paper grain through the graphite. It must still meet 3:1. Give a textarea an exercise-book margin, one laterite line down the page, and move the words clear of it. When the field has focus, ink the whole rule from left to right over the register's slow duration, so the focused field is the one living thing on the page; under reduced motion the ink is simply there. As you type, ink the rule under your words, exactly as far as they go, as a pen line whose width swells and thins and whose path strays slightly off the rule, from smooth noise seeded by the field's name. For a textarea, ink every ruled line as far as its words go, measured in a hidden copy of the textarea. Keep the start of the line still as it grows. Playful: the same drawing in accent ink with a thicker nib and no grain, on the writing well, with a double margin down a textarea, and heavier ink under the words that wobbles on twos while you type, re-rolled twelve times a second, and settles the moment you stop. The ink changes only when the words do, never under reduced motion, and never covers the words. Add a paper look, `look="paper"`: the field takes `--sg-paper` for its ground and `--sg-ink`, `--sg-ink-soft` and `--sg-ink-faint` for its words, rule and placeholder, by name with a fallback each, with no sunk well, the error colour and the focus ring unchanged, and the pencil of warm and playful in ink.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| written on the page's own paper, in its ink | tokens | `sg-field[look="paper"]` sets `--field-rule` to `--sg-ink-soft`, the control's `color` and `caret-color` to `--sg-ink`, its ground to `--sg-paper` and its placeholder to `--sg-ink-faint`, each with a fallback to the role it aliases; in warm and playful `--field-pencil` and `--field-nib` are the ink, and an invalid field still sets them to `--sg-danger`. |
| wraps a native label and an input | native first | The element only reads its `input`, `textarea` or `select` (`static native`); with none, the skins return a no-op layer and the field stays light DOM. Every behaviour a person relies on is the browser's own, so a page without JavaScript loses nothing but the ink. |
| a line in a notebook … 3:1 | CSS | `border-block-end` in `--sg-rule-strong` (3:1 on every surface) over a faint `--sg-surface-sunk` strip. A textarea draws its rules with a repeating gradient `1.75rem` apart and `background-attachment: local`, so they scroll with the words. |
| say it aloud only at 20, 10 and 0 | live regions | The visible count is `aria-hidden`. A separate polite region changes only at those three steps. `countState()` decides when the count shows (the last fifth, or the last 10 for short limits). Unit-tested. |
| exactly as far as they go | measurement | A line is measured with `canvas.measureText` in the control's own computed font (for a select, of the chosen option's text, not its value), minus its scroll. A textarea's words are laid out in a hidden mirror with the same box, and `Range.getClientRects()` gives one rect per line; `lineRuns()` merges them into runs. |
| draw the resting rule in pencil | pencil rule | `pencilRule()` returns two `inkPath()` passes: the first from a seeded 1.5 to 4 units before the field to 2 to 5.5 past it, with long tapers (22 and 30 units) so it is lighter where it lands and lifts; the second thinner, at 60% opacity, over a seeded stretch inside. The CSS rule turns transparent but keeps its width, so nothing shifts. |
| paper grain through the graphite | SVG filter | An `feTurbulence` alpha mask, composited `in` the pencil group, breaks up the graphite, drawn in `--sg-text`. Painted once per size; warm only. Measured at 1x along the rule: 6.1:1 median and 4.5:1 at the 10th percentile in light, 8.4:1 and 6.5:1 in dark. `GRAIN` is exported for select and combobox. |
| an exercise-book margin | pencil rule, turned | A `pencilRule()` pass the height of the textarea, rotated 90 degrees, 20 units in, in `--sg-laterite`; two, 3.5 apart, in playful. The textarea's inline padding grows to `2rem` so the words start past it. |
| ink the whole rule from left to right | Web Animations | A full-width `inkPath()` on the rule, revealed with `clip-path: inset(0 100% 0 0)` to `inset(0)` over 560 ms in warm and 420 ms in playful (`inkIn()`); none in quiet or under reduced motion. The finished animation is cancelled so the count stays low. |
| a pen line whose width swells and thins | ink | `inkPath()` builds a filled outline from points every 6 units: the drift comes from seeded Perlin noise (the engine's `makeNoise`), the half-width from a second noise band, and the ends taper as the nib lands (5 units) and lifts (12). |
| keep the start of the line still as it grows | seed | The noise is sampled at fixed x positions, not spread over the length, so typing more never reshapes what is already inked. A test checks the first 40 units are identical at 60 and 200 units. |
| wobbles on twos … settles the moment you stop | boil | `boilPhase()` steps the noise twelve times a second while the last keystroke is under 600 ms old. After that it draws once with phase 0 and the frame loop stops. |
| never covers the words | layering | For a line, the ink's SVG is only as tall as the band along the rule (13 units), and exactly as wide as the control: the pencil's overrun past each end is ink overflow (`overflow: visible`), drawn without widening the page, so it sits below the text; the words' ink sits on the rule itself. It is `aria-hidden` and ignores the pointer. |
