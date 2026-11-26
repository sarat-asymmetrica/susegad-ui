# Outcome chips

`<sg-outcome>` records an outcome in one tap. The chips are native radios inside a `<fieldset>` with a `<legend>`, keeping browser arrow-key navigation, grouping, and form submission intact with or without JavaScript. The neutral option renders identically to every other option.

## Use

```html
<link rel="stylesheet" href="susegad/components/outcome/outcome.css">
<script type="module" src="susegad/components/outcome/outcome.js"></script>

<form action="/log" method="post">
  <sg-outcome quiet="Nothing happened">
    <fieldset>
      <legend>How did the call go</legend>
      <label><input type="radio" name="call" value="booked"> Booked a visit</label>
      <label><input type="radio" name="call" value="callback"> Asked for a call back</label>
      <label><input type="radio" name="call" value="nothing"> Nothing happened</label>
    </fieldset>
  </sg-outcome>
  <button>Save</button>
</form>
```

That markup is the whole component with JavaScript off. For less markup, give the attributes and the element builds the same fieldset:

```html
<sg-outcome name="call" legend="How did the call go"
            options="Booked a visit|Asked for a call back|Nothing happened"
            quiet="Nothing happened"></sg-outcome>
```

A page that must work without JavaScript writes the fieldset; the `options` form needs the script. A server can also get the fieldset as a string from `markup(outcomeModel({ options, name, legend, quiet, value }))` in `outcome.core.js`, with every string escaped.

## Attributes, properties and events

| | Values | Default |
|---|---|---|
| `options` | one label per line, or split by `\|`; the form value is made from the label ("Booked a visit" becomes `booked-a-visit`). The property form takes an array of strings or `{ value, label }`. | none; fewer than two options draws one plain line and sets `data-invalid="incomplete"` |
| `name` | the form field name | `outcome` |
| `legend` | the question, read first by a screen reader | `Outcome` |
| `quiet` | the value or label of the quiet option, in any case | none |
| `value` | the option chosen on first draw | nothing chosen |
| `register` | `quiet`, `warm`, `playful` | inherited |
| `value` (property) | the chosen value, or `''`; setting it chooses and fires `sg-outcome` | |
| `sg-outcome` (event) | `{ value, quiet }` when a chip is chosen; `quiet` is true for the quiet option | |

The quiet option carries `data-quiet` and nothing else. No style reads it.

## One colour set

No chip is green, red or anything between. Every chip in a state shares one set of colours: open chips are ink on raised paper with a strong edge, the chosen chip is paper on ink with a filled dot, and the quiet option follows the same two rules as the rest. The registers change corner and edge weight only. `outcome.check.mjs` reads the computed colours of every chip, each chosen in turn, in 4 palettes x 2 themes x 3 registers (24 cells), and fails if any chip differs from another in the same state; `--break=quiet` plants a green quiet chip and the clause goes red.

## Registers

| | Look |
|---|---|
| quiet (and no JS) | hairline edge, small corner, a ring that fills when chosen |
| warm | 1.5 px edge, rounder corner |
| playful | 2 px edge, pill, a little more weight |

No register moves anything beyond a fill that eases in over 120 ms; reduced motion takes that to zero. Forced colours: the chosen chip takes the system highlight.

## Accessibility

- Each radio stretches over its whole chip, so the input itself is 48 px or more each way, measured at 1280 and 390 px.
- Keyboard: Tab enters the group on the chosen chip (or the first), the arrow keys move and choose, one Tab leaves. Whether the arrows wrap from the last chip to the first is the engine's: Chromium wraps, WebKit does not.
- WebKit drops `:focus-visible` from a radio that an arrow key has just focused. The element notes arrow, Tab and Space keys in `data-kbd` and `outcome.css` draws the ring from that too. With JavaScript off in Safari the chosen chip is still plainly filled, but the arrow-key ring is missing.
- The chosen state is the fill and a filled dot, never colour alone.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The dot is a CSS pseudo-element with no content; the label text is the name: `packages/components/outcome/outcome.css`. |
| 1.3.1 Info and relationships | Meets | A native `<fieldset>`, `<legend>` and radios in `<label>`s. `outcome.check.mjs`: "each group is named by its legend and holds its radios (by role and name)". |
| 1.3.5 Identify input purpose | Not applicable | A choice among options holds no personal data of a kind the criterion's list names. |
| 1.4.1 Use of color | Meets | The chosen chip is also a filled dot: `packages/components/outcome/outcome.check.mjs`, "the chosen chip also fills its dot (a second cue besides colour)". |
| 1.4.3 Contrast (minimum) | Meets | `outcome.check.mjs`: "text on the chip is 9.6:1 or more (4.5:1 needed) open and chosen, in every cell", 4 palettes x 2 themes x 3 registers. Axe: 0 violations in quiet light, warm dark and playful light, and with JavaScript off. |
| 1.4.4 Resize text | Meets | `outcome.check.mjs`: "root font size at 200 percent, 320 px: nothing scrolls sideways and no chip clips its text". |
| 1.4.10 Reflow | Meets | `outcome.check.mjs`: "320 px, playful: nothing scrolls sideways", and the same at 390 px in three registers. A long label wraps inside its chip. |
| 1.4.11 Non-text contrast | Meets | `outcome.check.mjs`: "an open chip's edge is 3.10:1 or more against its fill (3:1 needed)", in every cell. The focus ring is tested in `packages/tokens/tokens.test.js`. |
| 1.4.12 Text spacing | Meets | `outcome.check.mjs`: "WCAG text spacing applied (line 1.5, letter 0.12em, word 0.16em): no chip clips its text". |
| 2.1.1 Keyboard | Meets | `outcome.check.mjs`: "arrow keys move and choose within the group as native radios do", in Chromium and WebKit. |
| 2.1.2 No keyboard trap | Meets | `outcome.check.mjs`: "Tab leaves the group in one press (the group is one stop)". `outcome.js` binds `keydown` only to note the keyboard and never stops an event. |
| 2.4.3 Focus order | Meets | `outcome.check.mjs`: "Tab leaves the group in one press (the group is one stop) and Shift+Tab returns to the chosen chip". |
| 2.4.7 Focus visible | Meets | `outcome.check.mjs`: "the focused chip draws a focus ring of 2 px or more", in Chromium and WebKit. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | `packages/components/outcome/outcome.css` uses no `position: fixed` or `sticky`. A sticky header or banner the page adds can cover a chip that is scrolled to. |
| 2.5.3 Label in name | Meets | The accessible name is the visible label text: `outcome.check.mjs` finds each radio by role and name. |
| 2.5.8 Target size (minimum) | Meets | `outcome.check.mjs`: "every chip and its input are 48 px or more each way, three registers", at 1280 and 390 px, and with JavaScript off. |
| 3.2.2 On input | Meets | Choosing a chip fires an event and submits nothing; the form is sent by its own button (`outcome.check.mjs`, "JS off: the form submits the chosen value"). |
| 3.3.1 Error identification | Meets with author's part | Put `required` on the radios and the browser stops the form and says why in its own words (the demo, `packages/components/outcome/demo.html`, shows the group). A page that wants its own words adds them by the group. |
| 3.3.2 Labels or instructions | Meets with author's part | The `<legend>` is the question and each `<label>` an answer, both native (`outcome.check.mjs`, "each group is named by its legend and holds its radios"). Their text is the author's. |
| 4.1.2 Name, role, value | Meets | Native radios in a named group; the checked state is the native one. Axe with JavaScript off, 0 violations: `outcome.check.mjs`, "axe with JavaScript off: 0 violations". |

**The page author owns:**

- The legend (the question) and each label, in the language of the page, and `lang` on a label in another language (3.1.2).
- Keeping each radio inside its `<label>`, so the whole chip is the target (2.5.8).
- The words of an error, if the browser's own are not enough (3.3.1).
- Sticky headers and banners that could cover a chip when it takes focus (2.4.11).
- Never colour a chip to indicate positive or negative outcomes; overriding `--outcome-fill` per option breaks that guarantee.

## Budget

Behaviour 8.6 KB of 12 KB (`outcome.js` 5.0 KB + `outcome.core.js` 3.5 KB); the three skins are 0.3 KB each and mount nothing.
