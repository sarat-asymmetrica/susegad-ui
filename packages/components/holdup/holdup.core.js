// holdup: full-screen presentation modal for a document. Pure; runs in Node.
//
//   numeralScale(smallestNumeralPx) -> the factor that puts the smallest numeral on 24 px (1 when it is already there)
//   dismissesOnClick({ tag, insideInteractive, editable }) -> should a tap here close the dialog
//   dismissesOnKey({ key, onDialog, repeat, ctrl, ... })   -> should this key close it (Escape is the browser's own)
//   labels({ label, dialogLabel })       -> the words on the opening button and the dialog's name
//
// The element does the DOM: it measures, calls these, and sets text with textContent.

export const STRINGS = {
  open: 'Show full screen',
  dialog: 'Full-screen document',
};

/** The smallest a numeral may be on screen, in CSS px. */
export const TARGET_PX = 24;
/** A child that measures tiny is capped here rather than blown up without limit. */
export const MAX_SCALE = 3;

/** True when the text holds a digit of any script. */
export const hasNumeral = text => typeof text === 'string' && /\p{Nd}/u.test(text);

/** The zoom that puts the smallest numeral on `target` px: 1 when it is at or over, rounded up so it never lands under. */
export function numeralScale(smallestPx, target = TARGET_PX) {
  if (typeof smallestPx !== 'number' || !Number.isFinite(smallestPx) || smallestPx <= 0) return 1;
  if (smallestPx >= target) return 1;
  return Math.min(MAX_SCALE, Math.ceil((target / smallestPx) * 1000) / 1000);
}

const INTERACTIVE = new Set(['a', 'button', 'input', 'select', 'textarea', 'summary', 'label', 'audio', 'video']);

/** A tap anywhere closes it, except on interactive controls inside the child. */
export function dismissesOnClick({ tag = '', insideInteractive = false, editable = false } = {}) {
  if (editable || insideInteractive) return false;
  return !INTERACTIVE.has(String(tag).toLowerCase());
}

/** Enter and Space close it when focus is on the dialog itself (a second way for a keyboard or a switch). A held key does not. */
export function dismissesOnKey({ key, onDialog = false, repeat = false, ctrl = false, alt = false, meta = false, shift = false } = {}) {
  if (!onDialog || repeat || ctrl || alt || meta || shift) return false;
  return key === 'Enter' || key === ' ';
}

/** The opening button's words and the dialog's accessible name, trimmed, defaults when empty. Text, never markup. */
export function labels({ label, dialogLabel } = {}) {
  return {
    open: String(label ?? '').trim() || STRINGS.open,
    dialog: String(dialogLabel ?? '').trim() || STRINGS.dialog,
  };
}
