// The pure core of the htmx 4 adapter. No DOM, no htmx, no globals: it runs in Node, in a Worker and
// in the page, and every decision the client extension makes comes from a function in this file.
//
// The problem it answers (docs/research/2026-11-htmx4-spike.md): Susegad pieces are server-driven
// custom elements, but each one enhances its own light DOM when it connects. <sg-tabs> adds roles and
// hides panels, <sg-dialog> wraps its content in a scrim and a card, <sg-progress> adds a head and a
// drawing. htmx 4's morph compares the live page with the server's plain markup and removes all of
// that, while the element itself stays connected and never enhances again.
//
// So the adapter keeps, per piece, the markup the server last sent (the baseline), and decides each
// morph from the difference between that baseline and the server's new markup:
//
//   nothing changed         skip      the piece is left alone: focus, open state, animations, all of it
//   same shape, new values  patch     only what the server changed is written, into the node that holds it
//   a different shape       renew     the piece is rebuilt from the server's markup, and its state carried over
//   shadow-DOM piece        native    htmx morphs its slotted words; only the host's own attributes are guarded
//
// A "description" is the flat, pre-order list of one subtree, built by the client from the DOM:
//   { kind: 'el',   tag, depth, attrs: { name: value } }
//   { kind: 'text', depth, text }

/** A Susegad element name: sg- and then lowercase words. */
export const SG_TAG = /^sg-[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** True for the name of a Susegad piece (any `sg-*`, defined or not). */
export const isSgTag = tag => typeof tag === 'string' && SG_TAG.test(tag);

/**
 * What the manifest says about each piece, as a table keyed by tag.
 *
 * Read from custom-elements.json (the Custom Elements Manifest the library generates from its
 * registry and sources), never from a list kept by hand:
 *   observed  the attributes the piece reacts to
 *   events    the sg-* events it emits
 *   shadow    true when the manifest gives it slots or parts, which tools/cem.mjs does for
 *             shadow-DOM elements only (today: sg-scene)
 *   mode      'native' for a shadow piece (its light DOM is only the server's words, so htmx can
 *             morph it), 'patch' for every other piece
 */
export function treatmentTable(cem) {
  const table = {};
  for (const mod of cem?.modules ?? []) {
    for (const d of mod.declarations ?? []) {
      if (!d.customElement || !isSgTag(d.tagName)) continue;
      const shadow = Array.isArray(d.slots) || Array.isArray(d.cssParts);
      table[d.tagName] = {
        tag: d.tagName,
        observed: (d.attributes ?? []).map(a => a.name),
        events: (d.events ?? []).map(e => e.name),
        shadow,
        mode: shadow ? 'native' : 'patch',
      };
    }
  }
  return table;
}

/**
 * The treatment for one tag. A Susegad tag the manifest does not list (a piece added after the
 * manifest was built) gets the safe default, 'patch', and says `unlisted`. Anything that is not a
 * Susegad tag returns null: the adapter leaves it to htmx.
 */
export function treatmentFor(table, tag) {
  if (!isSgTag(tag)) return null;
  return table?.[tag] ?? { tag, observed: [], events: [], shadow: false, mode: 'patch', unlisted: true };
}

/** The skeleton of a description: tags and depths (counted from its first entry) in order, with attribute values and words left out. */
export function shapeKey(entries) {
  const top = entries[0]?.depth ?? 0; // depths are read from the first entry, so a piece inside another piece keys the same as alone
  let key = '';
  for (const e of entries) key += e.kind === 'text' ? `#${e.depth - top};` : `${e.tag}@${e.depth - top};`;
  return key;
}

/**
 * What the server changed between two descriptions of the same subtree.
 *
 * `same`  nothing at all changed.
 * `shape` the skeletons differ (an element was added, removed or moved), so no per-node patch can be right.
 * `ops`   when the skeletons match: for each node that differs, `i` (its index in the description) and
 *         `set` / `remove` for an element's attributes, or `text` for a text node.
 */
export function diffEntries(base, next) {
  if (!base || !next || base.length !== next.length || shapeKey(base) !== shapeKey(next)) return { same: false, shape: true, ops: [] };
  const ops = [];
  for (let i = 0; i < base.length; i++) {
    const a = base[i], b = next[i];
    if (a.kind === 'text') {
      if (a.text !== b.text) ops.push({ i, text: b.text });
      continue;
    }
    const set = {}, remove = [];
    for (const [k, v] of Object.entries(b.attrs)) if (a.attrs[k] !== v) set[k] = v;
    for (const k of Object.keys(a.attrs)) if (!(k in b.attrs)) remove.push(k);
    if (Object.keys(set).length || remove.length) ops.push({ i, set, remove });
  }
  return { same: !ops.length, shape: false, ops };
}

/**
 * Should htmx's attribute copy touch this attribute? `server` is the value the server last sent for
 * it (undefined if it never sent one); `incoming` is what the morph is about to write (null to remove).
 *
 *   'keep'    the server has not changed its mind, so whatever the page holds now stays. That is how an
 *             aria-selected, a role or a class the piece added for itself survives a morph.
 *   'set'     the server changed the value.
 *   'remove'  the server stopped sending it.
 */
export function attrVerdict(server, incoming) {
  if (incoming == null) return server === undefined ? 'keep' : 'remove';
  return incoming === server ? 'keep' : 'set';
}

/**
 * The server's own word on one piece: `data-sg-morph="keep"` leaves it alone, `"renew"` always rebuilds it
 * and carries the person's place over, `"reset"` always rebuilds it and carries nothing over.
 */
export function hostOverride(attrs) {
  const v = attrs?.['data-sg-morph'];
  return v === 'keep' || v === 'renew' || v === 'reset' ? v : null;
}

/**
 * The one decision per matched piece. `baseline` and `next` are descriptions (the baseline may be
 * missing); `treatment` is treatmentFor(). Returns { action, ops?, reason, reset? }. `reset: true` comes with
 * a 'renew' the server asked for with data-sg-morph="reset": the client carries no state over.
 */
export function planHost({ treatment, baseline, next }) {
  const override = hostOverride(next?.[0]?.attrs);
  if (override === 'keep') return { action: 'skip', reason: 'the server asked: data-sg-morph="keep"' };
  if (override === 'renew') return { action: 'renew', reason: 'the server asked: data-sg-morph="renew"' };
  if (override === 'reset') return { action: 'renew', reset: true, reason: 'the server asked: data-sg-morph="reset" (typed text and place are discarded)' };
  if (treatment?.mode === 'native') return { action: 'native', reason: 'a shadow-DOM piece: its light DOM is only the server\'s words' };
  if (!baseline) return { action: 'renew', reason: 'no baseline: the adapter did not see this piece before it enhanced itself' };
  const d = diffEntries(baseline, next);
  if (d.same) return { action: 'skip', reason: 'the server\'s markup for this piece did not change' };
  if (d.shape) return { action: 'renew', reason: 'the server changed the piece\'s structure' };
  return { action: 'patch', ops: d.ops, reason: `${d.ops.length} node(s) changed` };
}

/**
 * How a request in flight should read to assistive technology and to CSS. Pure: the client applies it.
 * The target region is busy (aria-busy) until the swap lands; the source and any indicators carry
 * data-sg-pending, a hook for the library's own indicator styles.
 */
export function pendingState(phase) {
  const on = phase === 'start';
  return { target: { 'aria-busy': on ? 'true' : null }, marked: { 'data-sg-pending': on ? '' : null } };
}

/**
 * Honest motion: what an hx-indicator may be. A waiting indicator with no number (sg-loader, an
 * sg-progress with no value) may move, because waiting is all it claims. A determinate sg-progress
 * claims a measured amount, so it may sit there showing its last value and must not be used to say
 * "waiting": the adapter warns once and never writes a value to it.
 */
export function indicatorKind({ tag, determinate }) {
  if (tag === 'sg-progress') return determinate ? 'measured' : 'waiting';
  return 'waiting';
}
