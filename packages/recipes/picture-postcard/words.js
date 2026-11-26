// Status and feedback copy for the postcard maker. `{braces}` placeholders are interpolated by `fill()`.
// Callers can override any key by passing a partial `words` object to `mountPostcard`.

export const WORDS = Object.freeze({
  // Placeholder shown on the canvas while the name field is empty
  emptyCard: 'Your name',
  // Prompt shown if download or share is clicked with an empty name
  emptyTry: 'Enter your name first to download or share.',
  nameCut: 'Names are capped at {max} characters.',
  sceneChanged: 'Scene: {scene}',

  // GIF creation
  gifStart: 'Making your GIF. It can take a little while on a phone.',
  gifDrawing: 'Drawing the frames: {percent}%',
  gifEncoding: 'Putting the frames together: {percent}%',
  gifCancelled: 'Cancelled. Nothing was saved.',
  gifFailed: 'Could not create the GIF on this device. You can still download the PNG.',
  gifLarge: 'This GIF is {size}, which some messaging apps may reject. You can still download it, or download the smaller PNG.',
  gifStill: 'This scene is static and exports as PNG only. Choose another scene to create a GIF.',
  reducedMotion: 'Reduced motion is enabled on your device. GIFs can be downloaded, but will not play on this page.',

  // Saving and sharing
  saved: 'Saved {filename}.',
  savedGif: 'Saved {filename} ({size}).',
  savedWhere: 'It should be in your downloads or your Files app.',
  shared: 'Shared {filename}.',
  sharedGif: 'Shared {filename} ({size}).',
  shareCancelled: 'Sharing cancelled.',
  shareFallback: 'This browser cannot share files directly, so the card was downloaded instead.',
  pngFailed: 'Could not save the PNG right now. Please try again.',
  shareTitle: 'Postcard for {name}',
  shareText: 'A postcard of Goa for {name}. Make yours: https://{url}',

  // Errors
  errFonts: 'Fonts are still loading; using a fallback typeface until they arrive.',
  errScene: 'That scene could not be loaded. Choose another or try again.',
  errDraw: 'Could not draw the card right now. Please try again.',
});

/** A template with `{name}` holes filled from `vars`. */
export const fill = (template, vars = {}) => String(template).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
