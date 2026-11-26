// thumb-dock: up to two primary actions kept at the thumb on a phone. Pure; runs in Node.
//
//   mode({ viewport, breakpoint })                  -> 'dock' | 'flow'
//   slots(count, max)                               -> { shown, refused }
//   covered({ layout, visual, scale })              -> px of the screen the keyboard takes
//   keyboardUp({ layout, visual, scale, virtual, was }) -> boolean
//   reserve({ mode, height })                       -> px the page keeps at its end for the bar
//   dockState({ viewport, layout, visual, ... })    -> { mode, keyboard, hidden, reserve }
//
// The element reads the page (widths, the visual viewport, the bar's height) and calls these; nothing here touches
// the DOM, so every rule is tested in Node.

/** Pixels, and a count. `keyboardMin` and `keyboardShare` set how much of the screen must be covered before it counts as a keyboard. */
export const DEFAULTS = Object.freeze({ breakpoint: 640, max: 2, keyboardMin: 150, keyboardShare: 0.2 });

const pos = v => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Docked on a phone-width screen, in the page flow on a wide one. A width nobody could measure leaves the bar in the flow. */
export function mode({ viewport, breakpoint = DEFAULTS.breakpoint } = {}) {
  return pos(viewport) && viewport < breakpoint ? 'dock' : 'flow';
}

/** The bar holds up to `max` buttons; the rest are refused. */
export function slots(count, max = DEFAULTS.max) {
  if (!Number.isInteger(count) || count < 0) return { shown: 0, refused: 0 };
  return { shown: Math.min(count, max), refused: Math.max(0, count - max) };
}

/**
 * What the layout viewport has and the visual viewport has not. The visual viewport's height is in CSS pixels of
 * the zoomed page, so it is multiplied back by the scale: a pinch zoom shrinks it and covers nothing.
 */
export function covered({ layout, visual, scale = 1 } = {}) {
  if (!pos(layout) || !pos(visual)) return 0;
  const s = pos(scale) ? scale : 1;
  return Math.max(0, layout - visual * s);
}

/**
 * Is the on-screen keyboard up? It is when the covered height reaches the larger of `keyboardMin` and a share of the
 * layout height (a toolbar sliding away covers less than that). Once up, it stays up until the covered height falls
 * below half the threshold, so a keyboard that is still settling does not flicker the bar. Where the VirtualKeyboard
 * API reports a height, that decides. Measurements that are not numbers never hide the bar.
 */
export function keyboardUp({ layout, visual, scale = 1, virtual = 0, was = false, keyboardMin = DEFAULTS.keyboardMin, keyboardShare = DEFAULTS.keyboardShare } = {}) {
  if (pos(virtual)) return true;
  if (!pos(layout) || !pos(visual)) return false;
  const threshold = Math.max(keyboardMin, keyboardShare * layout);
  const px = covered({ layout, visual, scale });
  return was ? px >= threshold / 2 : px >= threshold;
}

/** The height the page keeps for a docked bar: whole pixels, rounded up so no sliver of content hides. Nothing in the flow. */
export function reserve({ mode: m, height } = {}) {
  return m === 'dock' && pos(height) ? Math.ceil(height) : 0;
}

/**
 * Everything the element needs in one call. The bar is hidden only while docked and the keyboard is up; the space
 * stays kept while it is hidden, so the page does not jump when the keyboard opens.
 */
export function dockState({ viewport, breakpoint, height, ...kb } = {}) {
  const m = mode({ viewport, breakpoint });
  const keyboard = keyboardUp(kb);
  return { mode: m, keyboard, hidden: m === 'dock' && keyboard, reserve: reserve({ mode: m, height }) };
}
