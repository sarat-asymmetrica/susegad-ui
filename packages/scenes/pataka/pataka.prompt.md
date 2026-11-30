# Pataka

*The flag or pennant strung up for a festival.*

A banner for the feast hangs between two palms. The cloth is let down to be read, drawn taut while it is, and gathered up again before the next caption comes; the words are printed on it, so they bend and turn with the cloth and never come loose. Given short words, the same palms carry a string of pennants, a word to each. The wind moves the palms, the palms move the ties, and the cloth answers the wind; the strongest gust is held back so the cloth never bunches up at one end. The print never shrinks below about eleven pixels on the page: a caption too long for that is shown a few words at a time. In playful, a koel now and then lands on the rope.

```html
<script type="module" src="susegad/scenes/pataka/index.js"></script>

<!-- a banner carrying your captions, one after another (| between them) -->
<sg-scene name="pataka" register="warm" captions="Welcome to the feast|Mass at nine, music after"></sg-scene>

<!-- pennants, a word to each, with the koel -->
<sg-scene name="pataka" register="playful" carrier="pennants" captions="Welcome|Come in"></sg-scene>
```

Params: `captions` (up to eight, separated by `|`, 140 characters each), `carrier` (`auto` picks pennants when every caption is a short word or a few, the banner otherwise; or `banner`, or `pennants`), `pace` (`read` gives about a second a word; `demo` is quicker), `show` (which caption the still and the quiet register show, from 0) and `wind` (0 to 2, default 1). The register, the seed, reduced motion and the theme decide the rest. The sample captions are only there to show the banner, so give it your own. Short ones, about thirty characters, read best on a phone.

## The prompt

Draw a feast banner tied between two coconut palms on a Goan shore at dusk, in canvas JavaScript with no image files, as a blue ballpoint sketch on cream paper with a cream and saffron cloth. Tie the banner by ropes of fixed length to the trunks themselves, so that when the palms sway the ropes go slack and taut and the cloth rises and drops, but the cloth never changes its width. Print the caption on the cloth in its own flat coordinates and draw every letter through the cloth’s own map, so the words turn, foreshorten and take the shade with the cloth. Move the cloth with one wind that travels along the shore: a few slow modes of the cloth, a flutter at the free edge, and a printed panel stiffer than its hem. Hold back the strongest gusts with a soft cap, so the cloth never bunches up at its downwind end. Read the captions one after another: let the banner down, draw the ropes taut while the words are read so the cloth settles but never freezes, then gather it up in pleats with the print folded away before the next caption. Keep the print at least eleven pixels high on the page as the reader sees it; where a caption would need smaller print, show it a few words at a time instead. Where the captions are short words, string pennants on a cord of fixed length that sags between the ties, each one a damped pendulum carrying a word or a letter, lifted flat while the word changes. Now and then let a koel fly in, perch on the rope so it dips under her weight, and leave. Give it three registers: quiet is the cloth at rest with the first caption on it; warm is the wind and the captions in turn; playful adds the koel and a quicker, rougher ink line. Say the captions in text for readers who cannot see them, and draw a still frame under reduced motion.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| ropes of fixed length | physics | Each rope is a length that never changes between a tie on the trunk and a corner of the cloth. When the palms lean together the ropes hang slack and the cloth drops; when they lean apart the ropes pull taut and lift it. The cord of pennants is an exact catenary of fixed length, so its sag falls as the span widens. |
| in its own flat coordinates | model | The words are laid once, in a flat rectangle, by the line breaker. The banner and each pennant are carriers: a map from that rectangle to the screen. All the motion is in the map, and the words never move inside it. |
| draw every letter through the cloth’s own map | texture | Each letter is a small bitmap drawn through the cloth at three corners of its own box, so it turns, shrinks and shears with the cloth underneath it. The scale, shear, tilt, edge-on slope and wobble of every letter are measured, and held to limits while a caption is read. |
| one wind that travels along the shore | fields | The engine’s windField carries gusts downwind, so a gust reaches the left of the cloth before the right, as it reaches the palms. The cloth answers the force of the last few seconds with damped oscillators, so no state is kept and any time can be asked. |
| a soft cap | physics | The speed passes untouched up to a knee, then bends smoothly and saturates short of the cap. Without it, in the strongest gusts the cloth’s downwind end bunches to about half its width; with it, never below about two thirds. |
| draw the ropes taut while the words are read | calm | While a caption is read the lull rises to one: the ropes are drawn taut and the cloth’s flutter eases to an eighth in the reading region, more at the printed middle than at the hem. It never freezes. Readers get the same words in the same place for the whole of the dwell. |
| gather it up in pleats | model | Between captions the cloth is drawn up like a blind, folded into five pleats with an ink crease in each valley and the print faded out as it folds, so the next caption never swaps under a reader’s eyes. |
| at least eleven pixels high | model | The scene measures its own width on the page, so the floor is in screen pixels, not in the drawing’s own units. A caption that would need smaller print is cut into beats, at a comma or a full stop where it can, and each beat is shown in turn. A screen reader still gets the whole caption. On a phone a short caption, about thirty characters, reads best. |
| pennants on a cord of fixed length | physics | Each pennant hangs from the cord as a damped pendulum for the swing along the cord and another across it, with a flutter wave down the cloth that grows toward the tip. A pennant sewn to a sloping cord turns with it, but gravity brings it back toward the vertical, and the word is turned a little inside the cloth to read level. |
| perch on the rope so it dips under her weight | physics | A point load on a tied cord deflects it by the load times a fraction of the span, over the cord’s tension. The cord answers like a mass on a spring, settling with a little bounce when she lands and springing back past rest when she leaves. One reading in eight has a visit, and only a long enough reading. |
| a quicker, rougher ink line | boil | Every inked line is redrawn a few times a second with a small wobble, as an inked sketch boils. Warm redraws seven times a second, playful twelve, quiet never. |
| Say the captions in text | calm | The scene’s status line reads out every caption in the list, so the cloth showing one at a time hides nothing from a screen reader. |
| a still frame under reduced motion | model | The still is the rest pose with no wind: the cloth hangs flat and readable with the first caption on it, or the one the show parameter names. |
