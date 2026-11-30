# Maad

*Konkani: the coconut palm.*

Coconut palms along the shore at dusk, each grown from the botany of the tree: a stem that leans at the foot and straightens toward the light, a crown of about thirty fronds set round it on a golden spiral, youngest at the top and oldest hanging, leaflets in two rows, nuts in bunches. One wind blows across the whole shore, and a gust reaches each palm in turn. The trunk answers slowly, the fronds sooner, the leaflets in a quick shiver. In playful, dry leaflets let go from the old fronds, the gust leaves brush marks on the sky and sea, and a koel flits from one palm to the next.

```html
<script type="module" src="susegad/scenes/maad/index.js"></script>

<!-- the shore, in the breeze -->
<sg-scene name="maad" register="warm" seed="3"></sg-scene>

<!-- a stiffer wind (0 is none, 2 is stiff), with words over the sky -->
<sg-scene name="maad" register="playful" wind="1.4">
  <h2>Welcome to the coast</h2>
  <p>The road ends at the sand.</p>
</sg-scene>
```

Maad takes one param, `wind` (0 to 2, default 1): the strength of the breeze and its gusts. The register, the seed, reduced motion and the theme decide the rest. A different seed stands the palms differently (how many, how tall, which side the sun is on) and grows each one differently. In a dark theme the same shore is drawn after dark, under a dusk-blue wash.

## The prompt

Draw coconut palms along a Goan shore at dusk, in canvas JavaScript with no image files, as a blue ballpoint sketch on cream paper: a sky of hatching that fades toward a low sun, a sea of short dashes that grow longer toward the sand, and four or five palms standing along the shore. Grow each palm from the tree’s own rules. The trunk is a rooted cantilever, a beam fixed at the ground: it leans most at the foot, straightens toward the crown, flares at the base and wears leaf scars, and when the wind pushes it, the bend is zero and flat at the foot and gathers toward the crown, never moving the crown by more than an eighth of the height. The crown holds twenty-seven to thirty-three fronds set on a golden spiral, the spear leaf upright and the oldest hanging, one or two dead, with leaflets in two rows, a V under the rachis, the frond’s central rib, that opens as the frond ages, and nuts in bunches on branched stalks. Ink every leaflet as a hairline over a soft wash, and light everything from the one low sun. Make one wind for the whole shore, a stateless field of travelling gusts, so that a gust reaches each palm in turn; let each palm answer it with a damped oscillator, slow for the trunk, quicker for each frond, a shiver for the leaflets, all computed from the wind a moment ago so any time can be asked at any time. Paint a palm that no gust has touched for ten seconds once and reuse it; repaint a palm that is in a gust every second to fourth frame, by how strong the gust is. Give it three registers: quiet is the shore still, in ink alone; warm is the wind with the palms answering and sand lifting at their feet; playful adds dry leaflets let go from the dead fronds, brush marks on sky and sea where a gust passes, and a koel that flits from palm to palm now and then. Draw the same shore for the same seed, and a still frame under reduced motion.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| a rooted cantilever | physics | The stem is a tapering beam fixed at the ground. Its bend follows the static beam shape s squared times (3 minus s) over two, so the deflection is zero and flat at the foot and gathers toward the crown, and a saturating curve keeps the crown within 12.5% of the tree’s height. Measured in the rendered pixels, the foot moves under a pixel. |
| twenty-seven to thirty-three fronds set on a golden spiral | emergence | Each frond turns 137.5 degrees from the one before it, so the crown is a ball and not a fan. Age sets everything else: the spear stands up, the middle ones arch, the oldest hang, and a frond’s length, stiffness and leaflet angle all follow from where it sits in the order. |
| Ink every leaflet as a hairline over a soft wash | hatch | A frond is one soft grainy wash, the envelope of its leaflets pulled in a little, with every leaflet stroked over it at a single device pixel. Hairlines are about seven times cheaper to draw than anything wider, so the look and the speed agree. |
| Make one wind for the whole shore | fields | The engine’s windField is a stateless set of gusts carried downwind at the mean speed. Asked for the wind at a place and a time, it answers, so a gust reaches each palm in turn and the strongest gusts are capped so no palm takes the peak push. |
| damped oscillator, slow for the trunk, quicker for each frond | physics | Each part sums the wind’s force over the last few seconds, weighted by a damped oscillator’s response. The trunk is about 0.3 Hz and overshoots a little; each frond has its own frequency and damping; the leaflets shiver at 3 to 7 Hz, harder in a gust. No state is kept, so time can be sought freely. |
| Paint a palm that no gust has touched for ten seconds once and reuse it | texture | A palm whose foot has felt no gust for ten seconds is painted into a bitmap once and blitted. A palm in a gust is repainted into its own small bitmap every second, third or fourth frame, by how strong the gust is. The saving is small: the sea’s own swell keeps a little gust near some palm nearly all the time, so in a long run only 3 to 10 percent of palm-frames come from the bitmap, and most of the time every palm is being repainted. |
| dry leaflets let go from the dead fronds | particles | Dry leaflets and lifted sand are born on a seeded clock, more often when a gust is at the palm, and their positions are a closed function of their age, so they are seekable too. |
| a koel that flits from palm to palm | seed | One chance every nine seconds, by the seed, that a koel crosses from one palm to a neighbour; male and female differ in plumage. The same seed gives the same birds at the same times. |
| a still frame under reduced motion | model | The still is the model at time zero with no wind: every palm at rest, nothing in the air. |

## On a page

A bare `<sg-scene name="maad">` mounts at once. Where the scene is not the first thing a reader needs (a long page, a phone, a slow connection), make it poster-first: put its poster, as a `<picture>` of AVIF, WebP and JPG, inside `<sg-lazy src="/packages/scenes/maad/index.js">` with `<sg-scene name="maad" hidden></sg-scene>` beside it, and link `core/lazy.css`. See `core/lazy.docs.md`. The palms come from the `palm` package, which the CLI copies with the scene.

## Accessibility

The drawing is decorative: its name is its `alt`, and it carries nothing a page needs to say. It takes no input. Quiet and reduced motion show the shore still, with every palm at rest.

## Credit

The coconut palm, maad in Konkani, is the tree of the Goan shore, and the koel is the bird that calls from it. Drawn here from the tree’s own habits, never as decoration for its own sake. Maad is a working name, still to be confirmed with a Goan reader.
