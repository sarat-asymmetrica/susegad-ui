// margin-figure: one small drawing beside one line of text, standing in the page's margin. Pure; runs in Node.
//
//   placement({ viewport, target, dir })        -> 'left' | 'right' | 'strip'
//   offsets({ side, target, container })        -> { top, left }  (for position: absolute)
//   standing({ absent, slot, self })            -> 'absent' | 'refused' | 'show'
//   claim(slot, self) / release(slot, self)     the page holds one (W3)
//   imageModel({ src, alt })                    -> { src, alt, decorative, hidden }
//
// The element reads the page and calls these; nothing here touches the DOM, so every rule is tested in Node.

/** Pixels. `column` is the margin column the figure stands in, `gap` the clear space between it and the block, `edge` the page edge it keeps clear. */
export const DEFAULTS = Object.freeze({ column: 144, gap: 24, edge: 16 });

const num = v => typeof v === 'number' && Number.isFinite(v);

/**
 * Where the figure stands. Margin when a whole column, its gap and the page edge fit beside the block (the start
 * side first, then the end side); a strip in the flow otherwise, and when there is no block to stand beside.
 * `left` and `right` are physical sides, because the figure is placed with left and top.
 * @param {{ viewport: number, target: {left:number,right:number}|null, dir?: 'ltr'|'rtl', column?: number, gap?: number, edge?: number }} p
 */
export function placement({ viewport, target, dir = 'ltr', ...size }) {
  if (!target || !num(viewport) || !num(target.left) || !num(target.right)) return 'strip';
  const { column, gap, edge } = { ...DEFAULTS, ...size };
  const need = column + gap + edge;
  const fits = { left: target.left >= need, right: viewport - target.right >= need };
  const order = dir === 'rtl' ? ['right', 'left'] : ['left', 'right'];
  return order.find(s => fits[s]) ?? 'strip';
}

/**
 * The figure's top and left for `position: absolute`, relative to its containing block: level with the top of the
 * block, one gap clear of the block's edge. Never inside the block.
 */
export function offsets({ side, target, container, ...size }) {
  const { column, gap } = { ...DEFAULTS, ...size };
  const left = side === 'right' ? target.right + gap : target.left - gap - column;
  return { top: target.top - container.top, left: left - container.left };
}

// ── W3: a page holds one ──
/** A page's slot. The element keeps one per document. */
export const newSlot = () => ({ holder: null, warned: new WeakSet() });

/** Take the page's slot. True for the holder (again or first), false for any other. Records that a refusal was met, so the warning is given once. */
export function claim(slot, self) {
  if (slot.holder === null || slot.holder === self) { slot.holder = self; return true; }
  slot.warned.add(self);
  return false;
}
/** Give the slot back; only the holder can. */
export function release(slot, self) { if (slot.holder === self) slot.holder = null; }
/** Has this refusal been warned about already? (Both parts are in the slot so the element stays thin.) */
export const warned = (slot, self) => slot.warned.has(self);

/**
 * What an instance does: `absent` (nothing at all, and it never holds the page), `refused` (a second one), or `show`.
 * Showing claims the slot, so the call has the effect the rule needs.
 */
export function standing({ absent, slot, self }) {
  if (absent) return 'absent';
  return claim(slot, self) ? 'show' : 'refused';
}

const SAFE_SRC = /^(?!\s*(?:javascript|vbscript|data):)[^\s]/i;
const DATA_IMAGE = /^data:image\/(?:png|webp|avif|gif|jpeg|svg\+xml)[;,]/i;
/** The image the element draws. Decorative (alt="" and aria-hidden) unless `alt` names it. A src that is empty or could run script draws nothing. */
export function imageModel({ src, alt } = {}) {
  const s = String(src ?? '').trim();
  const name = String(alt ?? '').trim();
  const ok = s && (SAFE_SRC.test(s) || DATA_IMAGE.test(s));
  return { src: ok ? s : '', alt: name, decorative: !name, hidden: !name };
}
