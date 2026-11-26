// Runtime helpers for /postcard: query-string scene selection and fallback download copy.
// Kept separate from postcard-page.core.js, which generates the page markup at build time.

/**
 * Runtime UI strings for the postcard page.
 *   hold.line   shown below the generated image after a download is triggered (press and hold)
 */
export const KIT_WORDS = {
  hold: { line: 'If the download did not start, press and hold the image to save it manually.' },
};

/**
 * The scene a link asks for: `?scene=<id>`, honoured only when the id is one of the page's own scenes. Nothing else is
 * read from the address, and anything else (no id, a bogus one, a prototype key, an id twice) falls back.
 * @param {string} search  location.search
 * @param {{ name: string }[]} scenes
 * @param {string} fallback
 */
export function sceneFromQuery(search, scenes, fallback) {
  const ids = new URLSearchParams(search).getAll('scene');
  return ids.length === 1 && scenes.some(s => s.name === ids[0]) ? ids[0] : fallback;
}
