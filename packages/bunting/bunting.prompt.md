# Bunting

*Words to code.*

| The words | What it is | Where it lives |
|---|---|---|
| "tied to the trunks themselves" | `makeScene({ seed, wind })` stands two palms (and a witness) under the engine's capped wind; `tieOn(pose, place, s, side)` finds the point on the posed trunk where a rope leaves it | `bunting.js` |
| "a cord of fixed length" | `catenary(ax, ay, bx, by, L)`: the exact hanging cord, so its sag falls as the span widens | `bunting.js` |
| "the caption laid in the carrier's own flat coordinates" | `makeRig(scene, { mode: 'pennant' or 'banner', captions: [{ id, text }], measure })` lays the words once, in the carrier's flat rectangle; `measure` is `{ oracle, fontOf(px), width(text, px) }`. `minPx` sets a floor for the print: a caption that would need smaller type is cut into beats (`beatsOf` for pennants, `bannerBeats` for the banner) and shown a few words at a time | `bunting.js`, `kit.js` for Node |
| "a string of pennants" | `pennantFrame(rig, scene, poses, t)`: a cord, and a damped pendulum with flutter for each pennant | `bunting.js` |
| "a banner on ropes of fixed length" | `bannerFrame(rig, scene, poses, t)`: the cloth keeps its width; slack goes into the ropes; modes and an edge flutter carry the gusts; the printed panel is stiffer than the hem, and a sea-bound gust sweeps it back toward the horizon between captions | `bunting.js` |
| "drawn taut while the words are read" | the lull: `phaseOf(rig, t).lull` goes to 1 for the whole reading and eases the flutter to an eighth; `stillPhase` holds one caption for a still | `bunting.js` |
| "carriers of the kit" | `bannerCarrier(rig, frame)` and `pennantCarriers(rig, frame)` return engine carriers (`defineCarrier`) with their glyph boxes, so `Tally` and `verdict` can hold them to `LIMITS.dwell` | `bunting.js` |
| "print through the cloth's own map" | `drawBanner` and `drawPennants` print each letter by an affine through three corners of its own box; `drawTie`, `drawGroundShadow`, `drawTrunkShadow` finish the picture | `draw.js` |
| "a koel lands on the rope" | `koelVisit(rig, t)` and `perchDip` (the cord dips under her weight); `drawKoelFlying`, `drawKoelPerched` | `bunting.js`, `koel.js` |

Take the poses from `poseOf(scene, i, t)` for the two carrying palms, or from the bitmaps you painted a moment ago, carried on by their own last step, and shear the bitmap to match so the rope stays on the painted trunk (the Pataka scene shows how). Pass `cap: false` to `makeScene` only to see what the cap is for: in the strongest gust the banner's downwind end bunches up.
