# Kantar interlude

A curtain between two steps of a long flow, so waiting becomes part of the show instead of a stall.

## Usage

```html
<div class="stage" id="stage"><!-- position: relative; the interlude overlays it -->
  <div id="step-slot"><!-- your step content lives here, not directly in #stage --></div>
</div>
```

```js
import { runKantar } from 'susegad/transitions/kantar/kantar.js';

const result = await runKantar(document.getElementById('stage'), {
  work: submitStep(),                    // a Promise: the real wait
  lines: ['Checking your dates…'],        // placeholders; review with a Konkani ear before shipping (HOMAGE rule 7)
  swap: () => showStepTwo(),              // called once, when the real work is done
  register: 'warm',
  label: 'Holding your dates',
});
```

- `host` (here, `#stage`) must be `position: relative` with room for the overlay (`.sg-kantar { position: absolute; inset: 0 }`). `runKantar` **appends** its overlay to `host` and removes only that overlay when it finishes, it never touches `host`'s other children. Keep your step content in a sibling element inside `host` (`#step-slot` above), not scattered directly in `host` itself, so your own DOM updates (in `swap`) can't collide with the overlay.
- `work` is the real thing being waited for. The interlude's "wait" phase lasts exactly as long as `work` takes, plus one small floor (`minWaitMs`, default 300ms; small on purpose -- see "Timing options" below) so even an instant response gets one readable beat, and nothing about real work is held past its own completion.
- `swap` runs exactly once, right as the wait ends (curtain still fully closed), wrapped in a same-document View Transition (`packages/transitions/page.js`), invisible in practice, since the curtain covers it, but free continuity if anything outside the curtain also uses named persistent elements.
- The skip button is always present. Skipping before `work` finishes moves the curtain on **without** calling `swap` (there is nothing finished to show yet), check `result.swapped` and decide: most flows just `await work` themselves afterward and call `swap()` when it resolves, or show an error if the user left before it did.

## The result

`runKantar` resolves to `{ skipped, workDone, swapped }`:

| | |
|---|---|
| `skipped` | the visitor pressed Skip |
| `workDone` | `work` had resolved (successfully or not, either counts as "done") by the time the interlude ended |
| `swapped` | whether `swap()` ran |

## The registers

- **Quiet:** no curtain theatre at all, a plain `role="status"` line, honestly held open for exactly as long as `work` takes. The charter's register table gives quiet no ornament; a tiatr curtain is not for an auditor.
- **Warm:** the curtain, in its own ink.
- **Playful:** the same curtain, in the playful palette (laterite through kokum).

Reduced motion takes the same plain path as quiet, in every register.

## Timing options

| Option | Default | |
|---|---|---|
| `minWaitMs` | 300 | the floor: `work` finishing sooner never ends the wait before this |
| `curtainDown` | 700 | how long the curtain takes to fall |
| `curtainUp` | 300 | how long it takes to rise |
| `msPerLine` | 2200 | how long each line of `lines` shows before the next, cycling if the wait runs long |

`minWaitMs` is small by design: its only job is to keep genuinely instant work from flashing past before anyone can read it. It is measured from when the "wait" phase itself began, so once real work has taken any noticeable time, `work` resolving and the swap happening are effectively the same moment, nothing about a real wait is stretched. An earlier draft used 900ms for both `minWaitMs` and `curtainUp`, which could add several hundred milliseconds after 1-to-2-second work had already finished; a check now asserts the time from `work` resolving to the next step's heading being focused stays at or under 300ms.

## Accessibility

- The song line and the plain fallback are both `role="status"`, so the spoken update is heard once, not lost.
- The curtain itself is `aria-hidden`; nothing about the phase (down, waiting, rising) is shown only in the drawing.
- Skip is a real `<button>`, reachable and operable by keyboard, always present.
- No sound plays on its own (decision 0015). Any sound is the Wave 4 vocabulary, under the global switch.

## Origin and design

Inspired by the sketchbook's Kantar plate: a tiatr stage where a singer stands in front of the curtain and sings while the set changes behind it, so the audience is never left staring at a stagehand.

The component preserves the three-phase timeline (down, wait, rise) where the middle phase tracks actual async work duration and a skip button always advances the flow. From the plate's drawing, it keeps the curtain folds and damped hem ripple (`hemWave`, ported directly from the plate's `curtain()`), a gold pelmet trim standing in for the painted proscenium, the spotlight pool, and, in playful only, the singer's silhouette (`singerSilhouette`, the plate's exact point-for-point figure). A first draft omitted these details and drew a flat coloured box; they were restored on canvas every frame from pure, phase-driven functions. A second draft simplified the figure (16 points instead of 21) and lost the shoulder, arm, and hand detail that Volume III's second round had added; that detail was restored verbatim, and the spotlight caption was moved to a band below the stage floor so it never crosses the figure's head. Round 2 also restored the plate's head, hair bun, mic and stand, blurred curtain shadow, and warm spotlight rim (`singerHead`, `singerBun`, `singerMic`), updating the S3 clearance check to measure the full figure including head and bun.

The plate's full painted sets (fields, hills, and river behind the proscenium arch) and pit band (tabla and trumpet) are left out, leaving a focused stage motif of curtain, pelmet, spotlight, and (in playful) the singer's silhouette.

The English lines shipped in this demo are placeholders awaiting Konkani review before release (HOMAGE rule 7). Tiatr and the singers and stage painters who sustained it for over a century are credited here as a collective tradition; naming individual patrons is left to the Goan reviewer (rule 4).
