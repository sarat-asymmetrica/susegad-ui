# Narration

Recorded or synthesised speech paired with a WebVTT timing track for captions and word-by-word highlighting. Captions are always available, and playback starts only on explicit user action (decision 0015).

## Modules

- **`phrase.js` (`splitPhrases(text, { maxChars = 220 })`):** Splits scripts at sentence boundaries (including Devanagari danda `।` and double danda `॥`), then clause punctuation, then word boundaries so requests stay under Sarvam's 2,500-character limit without splitting words.
- **`wav.js` (`parseWav`, `writeSilentWav`, `concatWav`):** `parseWav(bytes)` reads sample rate, channel count, bit depth, and duration directly from WAV chunks rather than trusting provider estimates; `writeSilentWav(opts)` generates deterministic silent WAVs for the stub provider; `concatWav(parts)` joins clips with interstitial silence into one track.
- **`weights.js` (`wordWeight(word)`):** Computes Latin word weight by vowel-group count and Devanagari or Kannada word weight by akshara segmentation (consonants start a new akshara unless preceded by a virama conjunct; matras, anusvara, and visarga attach to the current akshara; independent vowels start a new akshara).
- **`timing.js` (`timePhrase({ text, durationSec })`):** Distributes WAV-measured phrase duration across words by weight, inserting longer pauses after sentence-ending punctuation or dandas than after commas.
- **`vtt.js` (`writeVtt`, `parseVtt`):** Emits one WebVTT cue per phrase with `<HH:MM:SS.mmm>` karaoke tags before each word after the first, so standard caption renderers that ignore inline tags still display clean text.
- **`cache.js` (`fixtureKey`, `readFixture`, `writeFixture`):** Hashes the audio-affecting parameters (`{ text, lang, voice, model, pace }`) and caches `audio.wav` and `request.json` (never API keys) under `fixtures/<key>/`.
- **`providers/` (`stub.js`, `sarvam.js`):** Exports `synthesize({ text, lang, voice, model, pace }) => { audio, mime, meta }`. `stub.js` produces deterministic silent WAVs offline; `sarvam.js` calls Sarvam's bulbul TTS endpoint (`POST https://api.sarvam.ai/text-to-speech`), reading `SARVAM_API_KEY` at call time.
- **`index.js` (`synthesizeScript`, `synthesizePhrases`):** Orchestrates splitting, cache lookup, provider synthesis on cache misses, WAV duration measurement, word timing, and track/VTT concatenation.
- **`synth.mjs`:** CLI script that populates the fixture cache from a script file, calling the network only on cache misses.
- **`reader.js` (`<sg-narration>`, `speakFallback`):** Drives `<sg-narration>` word highlighting and provides the `speechSynthesis` offline fallback.

## `<sg-narration>`

```html
<sg-narration lang="en-IN">
  <audio controls preload="none">
    <source src="story.wav" type="audio/wav">
    <track kind="captions" src="story.vtt" default>
  </audio>
  <p><span data-word>Rain</span> <span data-word>came</span> <span data-word>to</span> <span data-word>the</span> <span data-word>window.</span></p>
</sg-narration>
```

- Without JavaScript, the native `<audio>` and `<track kind="captions">` elements provide playback and captions with no autoplay.
- With JavaScript, `<sg-narration>` sets `aria-current="true"` on the active `[data-word]` span in playback order so repeated words align properly. No live-region announcements are emitted because the text and captions are already visible.
- `[data-word]` spans are optional (for example, the storybook-spread recipe generates them via `wrapWords(el)`). Without them, `<sg-narration>` still drives native captions and dispatches `sg-word` (`{ word, start, end }`) and `sg-phrase` (`{ index, start, end }`) events for custom highlights or synced scene updates.
- Seeking resets the word cursor to match from the start of the track, preventing stale highlights.
- The VTT track is parsed independently of the browser's `<track>` load event (which can race custom-element upgrade), so highlighting works even when `preload="none"` defers the native track fetch.

## The offline fallback

`speakFallback(text, { lang, onWord, onDone })` uses the browser's `speechSynthesis` API when no audio file is available (missing build key, offline demo, or failed `<audio>` load). It returns `'speech-synthesis'` when speech starts or `'captions-only'` when `speechSynthesis` is unavailable. In either mode, the page text and captions remain available as the baseline fallback required by the charter.

## Building a script

```js
import { synthesizePhrases } from 'susegad/narration/index.js';
import sarvam from 'susegad/narration/providers/sarvam.js';

const result = await synthesizePhrases(
  [{ beat: 'sky-turns', text: 'The sky turned the colour of an old kadai.', pace: 0.88, pause_after: 'short' }, /* … */],
  { lang: 'en-IN', voice: 'shubh', model: 'bulbul:v3', provider: sarvam },
);
// result.audio: one WAV, phrases laid end to end with held silence between them
// result.vtt: one WebVTT track, captions and word highlighting together
// result.phrases[i].beat: kept from the input, for driving a scene's cues off the same beats
```

All synthesis calls check the fixture cache first so repeated builds incur zero network cost. `synthesizeScript(text, opts)` wraps `splitPhrases` and `synthesizePhrases` for plain text input.

## Accessibility

- Captions are always available; highlighting never conveys information absent from the text.
- Explicit playback is the sole consent gate (decision 0015); narration never autoplays and is independent of the global sound switch.
- `aria-current` is the only active-word state attribute (never colour-only). In `narration.css`, transitions are gated behind `prefers-reduced-motion: no-preference`, so word state updates immediately without colour animation under reduced motion.
- Pronunciation and register review require a native speaker; follow the `pronunciation_notes` and `owner_to_confirm` structure in `story/spread.json` for new scripts.

## Known limits

- Sarvam does not return word-level timestamps, so `timing.js` estimates word boundaries by weight rather than measuring acoustic stress.
- Seeking while paused does not update the highlighted word until playback resumes (scrubbing during playback recomputes immediately).
- `concatWav` requires identical sample rates, channel counts, and bit depths across clips; mixing providers within one track would require resampling.
