# The tiatr curtain

*Words to code.*

| The words | What it is | Where it lives |
|---|---|---|
| "a heavy red velvet curtain with vertical folds" | the tiled five-stop velvet strip, drifting slowly sideways | `curtain.js`'s `foldStrip` and the pattern in `drawCurtain` |
| "a hem that ripples when it lands" | the caller's own function: `hem(x, bottom)` returns the hem's y | the scene's `rippleAmp`, the interlude's `hemWave` |
| "gold fringe along the hem" | a thick gold ink stroke plus short tassels | the end of `drawCurtain` |
| "the curtain is down by this much" | `curtainEdge(box, drop, hem)`, pure, tested in Node | `curtain.test.js` |

Use it from a canvas: `drawCurtain(g, { x0, y0, x1, y1 }, { drop, hem, t, scale })`. `scale` is canvas units per design unit (1 for the scene; the interlude passes its width over the scene's opening). `within(g, path)` runs while clipped to the curtain, which is where the interlude puts its spotlight. It draws no text, and the pelmet, footlights and any singer are the caller's.

## The layered stage (captions on a curtain)

For a full-screen curtain that rises and falls over painted sets with words on the cloth, open `demo.html`. Its parts:

| The words | What it is | Where it lives |
|---|---|---|
| "hold, rise, open, drop; the words change only while the curtain is up" | the timeline and `stateAt(tl, t)`, a pure function of the clock | `core.js` (`makeTimeline`, `stateAt`) |
| "a second a word plus three, never under six" | the dwell | `core.js` (`dwellFor`) |
| "beach and balcão by default, the church on request" | the sets list | `core.js` (`DEFAULT_SETS`, `setFor`), `playlist.json` `sets` |
| "quiet is still, warm breathes, playful chases" | per-register timing, hem and lamp motion | `core.js` (`MOTION`, `footLevel`, `fairyLevel`, `hemOffset`) |
| "the velvet rises as one piece, the hem moves first" | velvet painted once and translated in whole device pixels; a hem strip repainted from a reservoir | `layers.js` (`paintVelvet`, `prepareHem`, `paintHem`), `demo.js` |
| "lamps that never flash" | each glow painted once, only opacity set per frame, and every level inside a calm band | `layers.js` (`buildLamps`, `setLamps`) |
| "the house, the boards and the painted set" | the stage layer, painted once per size | `stage.js` (`paintStage`, `paintFront`, `paintStand`) |
| "no curtain motion under reduced motion" | the cloth stays down, each caption keeps its dwell | `core.js` (`makeReducedTimeline`) |

`curtain.js` (above) is unchanged. `?register=quiet|warm|playful`, `?sizing=venue|laptop`, `?sets=0,1,2`, `?playlist=other.json`, `?paused` and `?t=` work on the demo; `c` shows its controls.
