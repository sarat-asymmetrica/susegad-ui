# Hand

*Who wrote this line: a published source (`printed`), an AI draft (`pencil`), or the user's own entry (`ink`).*

Three authorship styles for text lines so users can distinguish published data, assistant notes, and human-authored text at a glance without relying on colour.

```html
<link rel="stylesheet" href="susegad/components/hand/hand.css">
<script type="module" src="susegad/components/hand/hand.js"></script>

<p hand="printed">Diesel, 198.58 p/l, week of 2 Nov 2026.</p>

<sg-hand-line hand="pencil" signed="Almanac (AI)">
  Diesel looks to be easing; two weeks of falls so far.
  <small slot="source"><a href="https://example.org/series">A public series</a>, 2 Nov 2026</small>
</sg-hand-line>

<p hand="ink">Paid the fuel supplier £1,204.50 on Friday.</p>
```

## The prompt

Provide an authorship indicator via a `hand` attribute with three values (`printed`, `pencil`, `ink`) usable on any HTML element (paragraphs, list items, table rows) without JavaScript. `printed` uses upright regular text in a softer ink for published, named series. `pencil` uses italic grey meeting >= 4.5:1 contrast for machine-generated text, ending with a visible real-text signature (`"(AI)"` unless customized) so screen readers announce it and clipboard copies preserve it. `ink` uses upright, slightly heavier full-contrast ink for author-written notes. Separate hands by font style and weight in addition to colour so greyscale stays clear, and apply `tabular-nums` so numbers align. Restrict each line to one hand: mark nested conflicting hands invalid (`data-invalid="mixed-hands"`) and warn once in the console. Build `<sg-hand-line>` to enforce the rule, maintain the immutable signature, and format optional `slot="source"` metadata (name, date, link) small after the line. In `warm` and `playful` registers, apply a faint static pencil hatch background solely to `pencil` lines while preserving >= 4.5:1 contrast and zero motion.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| one attribute, `hand`, works on any element | native first | `[hand="printed"]`, `[hand="pencil"]`, `[hand="ink"]` in `hand.css`. No JavaScript needed. |
| grey that still reads at 4.5 to 1 | contrast | Pencil is `color-mix(in srgb, var(--sg-text-faint) 70%, var(--sg-text))`, not the `--sg-pencil` drawing token, which is 2 to 3:1. `hand.test.js` reads the stylesheet and checks all three hands on every surface in every palette and theme, and pencil again on its own hatch. |
| always ends with a visible signature … real text | invariant | `signatureFor(signed)` returns `signed` on one line, or "(AI)" when it is missing, empty, spaces or only invisible characters. A zero-width joiner or non-joiner that touches a letter, mark, digit or emoji is part of the word and stays, so Devanagari conjuncts, Malayalam chillu, Persian words and emoji sequences come out as written; one with nothing visible beside it is dropped. The element keeps one `span.sg-hand-sig` as the last thing before the source and puts it back if it is removed, emptied or hidden; its CSS is `!important`. |
| mark the line invalid and say so once | pure rule | `lineStatus(lineHand, insideHands)` returns `valid`, `reason` (`mixed-hands` or `no-hand`) and the other hands found. The element sets `data-invalid`, writes one `console.warn` per reason and fires `sg-hand-invalid`. |
| a source (name, date, link) | slot | A child with `slot="source"`: small, upright, in the faint text colour. A printed line without one gets `data-unsourced` and one console note. |
| faint pencil hatch under pencil lines only | still CSS | One `repeating-linear-gradient` at 4% of the text colour, set by inheritance from the register. The warm skin starts it at a seeded offset (`grainOffset`) so neighbours do not repeat. |
| rubbed out | consumer's act | `rubOut()` on a pencil line fires a cancelable `sg-hand-rubout` and removes it. On printed and ink it does nothing and returns false. |
| tabular numerals | font feature | `font-variant-numeric: tabular-nums` on every `[hand]`. |
