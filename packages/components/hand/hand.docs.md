# Hand

The three hands show who wrote a line. Use `hand` on any element; use `<sg-hand-line>` when a line needs its signature and source kept and checked.

## Use

```html
<link rel="stylesheet" href="susegad/components/hand/hand.css">
<script type="module" src="susegad/components/hand/hand.js"></script>

<ul>
  <li hand="printed">Diesel, 198.58 p/l, week of 2 Nov 2026.</li>
  <li hand="ink">Paid the fuel supplier £1,204.50 on Friday.</li>
</ul>

<sg-hand-line hand="pencil" signed="Almanac (AI)">
  Diesel looks to be easing; two weeks of falls so far.
  <small slot="source"><a href="https://example.org/series">A public series</a>, 2 Nov 2026</small>
</sg-hand-line>
```

The stylesheet alone is enough for the look. The script adds the signature, the checks and `rubOut()`.

## The hands

| Hand | Look | It means | Needs |
|---|---|---|---|
| `printed` | upright, regular, softer text colour | a public series | a `slot="source"` (the element notes it when missing) |
| `pencil` | italic, grey, with the signature | written by a machine | a signature (always supplied) |
| `ink` | upright, heavier, full text colour | author's own words | none |

They differ in style and weight as well as colour, so they stay apart in greyscale and for colour-blind readers. Figures are tabular in all three.

## Attributes (on `sg-hand-line`)

| Attribute | Values | Default |
|---|---|---|
| `hand` | `printed`, `pencil`, `ink` | none; a line without one is marked `data-invalid="no-hand"` |
| `signed` | the words after a pencil line | `(AI)`. Empty, spaces and invisible characters also give `(AI)`. A joiner inside a word stays. |
| `register` | `quiet`, `warm`, `playful` | inherited |

## The rules

- **Single hand per line:** Nesting an element with a different `hand` marks the line `data-invalid="mixed-hands"`, adds a dashed outline, logs one console warning, and emits `sg-hand-invalid`. Text remains visible; split mixed-hand content into separate lines.
- **Immutable signature:** Rendered as a `span.sg-hand-sig` text node, readable by screen readers and preserved on copy. If a script removes, empties, or hides it inline, the element restores it and CSS resets standard hiding properties (see Known limits for cascade edge cases).
- **Explicit removal:** `line.rubOut()` removes a `pencil` line after a cancelable `sg-hand-rubout` event (it does nothing on `printed` or `ink` lines). Announce removals in your page's own `role="status"` region.
- **Source attribution:** Any child with `slot="source"` (label, date, link) renders small and upright after the line.

## Registers

| | Look | Motion |
|---|---|---|
| quiet | the three hands, plain | none |
| warm | pencil lines lie on a faint pencil hatch (4%) | none |
| playful | warm, plus a small laterite dot before the signature | none |

Nothing here moves, so reduced motion changes nothing. The hatch is a still background and never touches printed or ink.

## Accessibility

- All three hands are at least 4.5:1 on cream and on dark, on all three surfaces, in every palette. `hand.test.js` reads the stylesheet and the tokens, and checks pencil on its own hatch. A pale pencil grey planted for one run turns it red.
- The signature is text. Hand and register are never carried by colour alone.
- Under forced colours the ink is repainted by the system; italic and weight still tell the hands apart.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Not applicable | The hand draws no image; the hatch is a background (`hand.css`) and the dot in playful is a background too. Everything said is text. |
| 1.3.1 Info and relationships | Meets | The hand is carried by style and weight in `hand.css`, and a pencil line's signature is real text in the line (`hand.js`); `hand.check.mjs` reads the text and the computed style of each hand. |
| 1.4.1 Use of color | Meets | Pencil is italic, ink is heavier than printed, and pencil is signed in words; `hand.check.mjs` asserts style and weight in every register, so the hands hold in greyscale. |
| 1.4.3 Contrast (minimum) | Meets | `hand.test.js` reads `hand.css` and the tokens: all three hands at 4.5:1 or more on every surface, every palette, both themes, and pencil on its own hatch; `hand.check.mjs` repeats it on the colours the browser resolves. |
| 1.4.4 Resize text | Meets | Sizes are in `em` and `rem` (`hand.css`); nothing is fixed in pixels, and the signature wraps at its spaces and breaks a long word (`hand.check.mjs`, the 200% text clause below). |
| 1.4.10 Reflow | Meets | `hand.check.mjs`: no sideways scroll at 320 and 390 px in any register, and none at 390 px with text at 200% when a pencil line carries a 40-character signature and a 70-character one with no spaces. |
| 1.4.11 Non-text contrast | Not applicable | No control or graphic carries meaning: the source link is underlined text (checked as text in 1.4.3), and the hatch and the playful dot are decoration. |
| 2.1.1 Keyboard | Meets | The only control is the native source link the page author writes. `packages/components/hand/hand.check.mjs`: "Tab visits the source link, then the demo button, then leaves the hands" (WebKit stands in for Option+Tab, as tools/lib/tab.mjs says). |
| 2.1.2 No keyboard trap | Meets | `packages/components/hand/hand.check.mjs`, the same clause: Tab continues past the hands and focus leaves them. |
| 2.4.3 Focus order | Meets | The link is in reading order with no `tabindex`; `packages/components/hand/hand.check.mjs`: the Tab order is the page order. |
| 2.4.4 Link purpose (in context) | Meets | The link is the source's own name ("Bank of England") inside its line; `packages/components/hand/hand.check.mjs`: no `aria-label` or `title`, so it is named by its visible text. |
| 2.4.7 Focus visible | Meets | A 2 px outline on `[slot="source"] a:focus-visible` (`hand.css`); `packages/components/hand/hand.check.mjs`: "a focused source link has a 2 px ring". |
| 2.4.11 Focus not obscured (minimum) | Meets | Nothing is sticky or fixed; `packages/components/hand/hand.check.mjs`: `elementFromPoint` at the focused link's centre is the link. |
| 1.4.12 Text spacing | Meets | `hand.css` sets no height and no line limit on a hand; text spacing changes only reflow it. |
| 2.3.3 Animation from interactions | Meets | Nothing animates or transitions (`hand.css`); `hand.check.mjs` asserts it, and again under reduced motion. |
| 2.5.3 Label in name | Meets | The link is named by its own visible text (`packages/components/hand/hand.check.mjs`: no `aria-label` or `title`). |
| 2.5.8 Target size (minimum) | Meets | The link is inline in a sentence-like line, which the criterion exempts (`packages/components/hand/hand.check.mjs`: the link is `display: inline` with text around it). |
| 4.1.2 Name, role, value | Meets | No custom control: a source link is a native `<a>` authored in light DOM (`hand.css` only styles it). axe: 0 violations in the demo across all registers and themes, without JavaScript, and with an invalid line. |

**The page author owns:**

- Adding `slot="source"` on every `printed` line with a named source and date.
- Announcing pencil line removals via an application `role="status"` region.
- Providing an explicit `signed` label when overriding `(AI)` so authorship stays clear.

## Known limits

- Without `<sg-hand-line>`, a bare `[hand="pencil"]` displays its signature via CSS generated content (`signed` or `"(AI)"`). Generated text is exposed to most screen readers but cannot be copied, and whitespace-only `signed` renders empty there. Use `<sg-hand-line>` when signature enforcement is required.
- Signature CSS resists standard hiding techniques (`display`, `visibility`, `opacity`, transparent colour or fill, text stroke, `font-size: 0`, `font-size-adjust`, `zoom`, off-screen offsets, zero dimensions, `text-indent`, `filter`, `clip-path`, `transform`, matching `background`, and `content-visibility`), including `!important` `#id` overrides (`hand.check.mjs` tests each visually). **Known exclusions:** `!important` rules inside CSS `@layer` cascades, removing the stylesheet, modifying component source, or parent clipping (`line-clamp`, `max-height` with `overflow: hidden`) can still obscure trailing signatures. Avoid wrapping `<sg-hand-line>` in clipping containers.
- A signature made only of characters that show nothing (fillers, invisible operators, the braille blank, any space) counts as empty and the default "(AI)" renders. This is decided by Unicode property, not by a list. The zero-width joiner and non-joiner (U+200D, U+200C) stay when a letter, mark, digit or emoji touches them, because they decide how the word is drawn (Devanagari conjuncts, Malayalam chillu, Persian words, emoji sequences); alone, or with only spaces and fillers beside them, they count as nothing. An emoji selector (U+FE0F) stays after the emoji it selects. Tag characters (the ones that colour a regional flag) are still dropped.
- `hand="PENCIL"` and `" pencil "` are written back to `pencil` by the element. On a bare element only the case is forgiven (`[hand="pencil" i]`); surrounding spaces are not.
- On a table row, the no-JavaScript signature is "(AI)" only (`signed` is not read on a `tr`). To sign a row another way, put `<span class="sg-hand-sig">Casa (AI)</span>` in its last cell; the generated "(AI)" then steps aside and the row shows one signature.
- The italic is the browser's slant of Mukta, which ships no italic.
