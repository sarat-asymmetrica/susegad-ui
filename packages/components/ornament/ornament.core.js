// ornament: a rule, a border or a still mark that takes the consumer's own drawing. Pure; runs in Node.
//
//   kindOf(v)                       'rule' | 'border' | 'still' (anything else is a rule)
//   artOf({ slot, src, failed })    where the drawing comes from, or the plain hairline when there is none
//   repeatPlan(width, tile, minGap) how many whole tiles a border holds at a width, and the gap between them
//   revealPlan(n, { total })        when each of n strokes starts and how long it takes; ends by 1.2 s
//   createViewGate()                one still draws per view; the rest are plain static marks
//   stillMode(state)                what a still does now: static | complete | wait | draw
//
// The piece owns structure, never character: the drawing is the consumer's, so nothing here knows a motif.

export const KINDS = ['rule', 'border', 'still'];
/** W4: a still's reveal, stagger included, never runs longer than this. */
export const MAX_REVEAL_MS = 1200;
/** A border holds at most this many tiles however wide it is, so the DOM stays small. */
export const MAX_TILES = 120;
/** How far each stroke starts after the one before, as a share of one stroke's time. */
const STAGGER = 0.35;

/** @returns {'rule'|'border'|'still'} */
export const kindOf = v => {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  return KINDS.includes(s) ? /** @type {any} */ (s) : 'rule';
};

// http, https, a relative address or a data image: never a script address
const SAFE_SRC = /^(?:(?:https?:)?\/\/|\/|\.{1,2}\/|data:image\/|[^:]*$)/i;
const srcOf = v => {
  const s = typeof v === 'string' ? v.trim() : '';
  return s && SAFE_SRC.test(s) ? s : '';
};

/**
 * Where the drawing comes from. `slot`: the consumer put an svg (or img) inside. `src`: an address.
 * With neither, or when the src failed to load, the piece is a plain hairline.
 */
export function artOf({ slot = false, src = '', failed = false } = {}) {
  if (slot) return { mode: 'slot', hairline: false };
  if (srcOf(src) && !failed) return { mode: 'src', hairline: false };
  return { mode: 'none', hairline: true };
}
export { srcOf };

/**
 * A border's repeat. Whole tiles only, first and last flush with the edges, the slack shared out as
 * the gap between them (never smaller than `minGap`). One tile is centred; a width too narrow for one
 * draws none, never a clipped half.
 * @returns {{ count: number, gap: number }}
 */
export function repeatPlan(width, tile, minGap = 0) {
  const ok = Number.isFinite(width) && Number.isFinite(tile) && width > 0 && tile > 0;
  if (!ok || width < tile) return { count: 0, gap: 0 };
  const g = Number.isFinite(minGap) && minGap > 0 ? minGap : 0;
  const count = Math.min(MAX_TILES, Math.max(1, Math.floor((width + g) / (tile + g))));
  return count === 1 ? { count, gap: 0 } : { count, gap: (width - count * tile) / (count - 1) };
}

/**
 * The reveal of `n` strokes as `[{ delay, duration }]` in ms. Strokes start in order and overlap; the
 * last one ends at `total`, which is held to MAX_REVEAL_MS.
 */
export function revealPlan(n, { total = MAX_REVEAL_MS } = {}) {
  if (!(n >= 1)) return [];
  const t = Math.min(MAX_REVEAL_MS, Number.isFinite(total) && total > 0 ? total : MAX_REVEAL_MS);
  const duration = t / (1 + (n - 1) * STAGGER);
  return Array.from({ length: n }, (_, i) => ({ delay: i * STAGGER * duration, duration }));
}

/**
 * One still draws per view. A view is whatever `scope` the caller passes (the document, or a region that
 * stands for a view). The first claim wins; the others render static. Only the owner can give the view back.
 */
export function createViewGate() {
  const owners = new Map();
  return {
    /** `alive(owner)` says whether the current owner is still on the page: one that was removed in this same task (a swap) has not released yet, and loses the view. */
    claim(scope, who, alive = () => true) {
      if (!owners.has(scope) || (owners.get(scope) !== who && !alive(owners.get(scope)))) owners.set(scope, who);
      return owners.get(scope) === who;
    },
    release(scope, who) { if (owners.get(scope) === who) owners.delete(scope); },
  };
}

/**
 * What a still does right now. `profile` is the register's reveal ({ total, … }) or null when the
 * register shows it complete (quiet).
 * @returns {'static'|'complete'|'wait'|'draw'}
 */
export function stillMode({ claimed, motion, profile, visible, drawn }) {
  if (!claimed) return 'static';
  if (drawn || motion === 'still' || !profile) return 'complete';
  return visible ? 'draw' : 'wait';
}
