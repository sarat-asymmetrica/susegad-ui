# The coconut palm

*Words to code.*

| The words | What it is | Where it lives |
|---|---|---|
| "a coconut grown from its botany" | `coconut(seed, { height, x, z, view })`: trunk curve, 27 to 33 fronds on the golden angle sorted by age, leaflet rows, bunches of nuts, spathes. Pure and deterministic | `palm.js` |
| "a stem that is rooted" | the trunk bends by the static beam shape s squared times (3 minus s) over two: zero and flat at the foot, the crown within 12.5% of the height | `posePalm`, with `BEND_K` and `BEND_MAX` |
| "answers the wind a moment late" | `palmWind(field, palm, t)` samples the wind at the palm's foot into two short histories; `sway(wind, part, t)` and `response()` pass them through a damped oscillator, so no state is kept and any time can be asked | `palm.js` |
| "the palm at this moment" | `posePalm(palm, wind or null, t, { detail, flutter })` returns trunk, fronds (leaflets as flat arrays), bunches and spathes in the picture plane; `wind = null` is the rest pose and the still | `palm.js` |
| "what the gust shakes loose" | `looseBits(palm, field, t)` for dry leaflets and sand; `koelFlight(seed, t, perches)` for the bird | `palm.js` |
| "ink, hatch and wash, one sun" | `drawCoconut(g, pose, { ox, oy, S, register, sunSide, boil, seed })`: `ox, oy` is the foot, `S` is pixels per palm height | `draw.js` |

The wind is the engine's `windField` (import it from `engine/index.js`); its default is the sea spectrum with the gust cap on. Place the field's `center` and `span` so the palms stand inside it, and give each palm its `x` and `z` in the field's world. Place the frame from the rest pose (`posePalm(palm, null, 0)`), never from the swaying crown, or the foot will appear to slide.

`drawCoconut` draws no ground, no sea and no sky. A palm that no gust has touched for ten seconds can be painted once into a bitmap and reused; a palm in a gust is repainted every second to fourth frame (the Maad scene shows how). Expect the bitmap to help little: the sea’s swell keeps some gust near some palm nearly all the time, so most of the time every palm is live.
