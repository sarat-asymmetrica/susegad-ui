# Storybook spread

*Bilingual narrated story spread with word-by-word highlighting, captions, and a phrase-synchronised scene.*

## The prompt

Build one spread of a children's storybook pairing an illustrated scene (`<sg-scene name="paus">` in the warm register) with bilingual story text (English and Marathi), a language switcher, and per-language audio narration. Render each narration track using a native `<audio controls>` element and `<track kind="captions">` so playback and captions work without JavaScript, enhanced by `<sg-player>` when scripts run. Wrap paragraph text nodes in `[data-word]` spans on mount so `<sg-narration>` can highlight words dynamically while keeping static HTML clean. Connect narration `sg-phrase` events to the scene's rain intensity via a shared beat-indexed cue array so scene intensity stays aligned with the story in either language even when paused or replayed. Suppress duplicate video-style caption overlays inside `<sg-player>` when the visible story paragraph serves as the primary caption text, and document why. Include a bilingual `<noscript>` note explaining that the full story text remains available without JavaScript, and fall back to browser speech synthesis (triggered only by explicit user click) or plain text when audio files fail to load.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Highlight words without cluttering static HTML | Progressive enhancement | `wrapWords(el)` runs on mount, splitting text nodes into `[data-word]` spans while leaving HTML source as clean paragraphs. |
| Enhanced player over native playback | Progressive enhancement | `<sg-player>` wraps `<audio>` and `<track>`; without JS, native controls and captions remain functional. |
| Scene synchronised with story beats | Phrase-driven updates | `<sg-narration>` fires `sg-phrase` with the phrase index; `mountStorybookSpread` looks up `scene_cues.cues[index]` and calls `scene.set(cue.params)`. |
| Shared cues across languages | Aligned beat index | Both language phrase arrays share the same beat count and order, allowing one cue list to drive the scene for both. |
| Single visible caption source | CSS suppression | `recipe.css` hides `.sg-player__captions` because the visible story paragraph already displays and highlights every word; documented at the top of `recipe.js`. |
| Graceful audio fallback | Error handling + TTS | An `<audio>` `error` listener invokes `speakFallback()` via a user-triggered button, leaving text and captions readable if TTS is unavailable. |

## Accessibility

- All narrated content is visible DOM text with always-present captions and clear language toggle labels.
- Language switching uses `<button aria-pressed>` inside a `role="group"` container.
- Nothing autoplays; playback starts only on explicit user action (decision 0015).

## Credit

The story "The first rain" and its Marathi adaptation are in `story/spread.md` and `story/spread.json`, with open review questions for a native Marathi reader. This recipe provides the UI scaffolding around the story.
