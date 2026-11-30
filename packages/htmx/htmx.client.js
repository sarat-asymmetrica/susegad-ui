// The htmx 4 extension for Susegad pages: `htmx.registerExtension('susegad', …)`.
//
//   <script src="htmx.js"></script>
//   <script type="module">
//     import { install } from './htmx.client.js';
//     install(htmx, { manifest });                    // BEFORE the pieces are defined: see below
//     await import('/packages/components/tabs/tabs.js');
//   </script>
//
// What it does, and why, is in htmx.core.js and docs/research/2026-11-htmx4-spike.md. In short: each
// Susegad piece enhances its own light DOM when it connects, and htmx's morph would strip that. The
// extension remembers the markup the server last sent for each piece (the baseline), compares it with
// the markup in each response, and per piece chooses skip, patch, renew or native (htmx.core.js).
//
// Load order matters once: install() has to run before the pieces are defined, so that it can record the
// server's markup before a piece enhances it. A piece it never saw is rebuilt from the server's
// markup on its first morph (and the console says so once), which is correct but not state-preserving.
//
// This file touches the page only when install() is called, and only through htmx's extension hooks,
// customElements.define (observed, never replaced) and the custom events it dispatches.

import { treatmentTable, treatmentFor, planHost, attrVerdict, isSgTag, pendingState, indicatorKind } from './htmx.core.js';

const ELEMENT = 1, TEXT = 3;
const HX = /^(?:data-)?hx-/;

/** Pre-order description of a subtree (or of a fragment's children): the entries the core reasons about, and the nodes they describe. */
export function describe(root, depth = 0) {
  const entries = [], nodes = [];
  const walk = (node, d) => {
    if (node.nodeType === ELEMENT) {
      entries.push({ kind: 'el', tag: node.localName, depth: d, attrs: Object.fromEntries([...node.attributes].map(a => [a.name, a.value])) });
      nodes.push(node);
      const kids = node.localName === 'template' ? [] : node.childNodes; // a template's content is not part of the piece
      for (const c of kids) walk(c, d + 1);
    } else if (node.nodeType === TEXT && /\S/.test(node.nodeValue)) { // layout whitespace between elements is not the server's content
      entries.push({ kind: 'text', depth: d, text: node.nodeValue });
      nodes.push(node);
    }
  };
  if (root.nodeType === 11) for (const c of root.childNodes) walk(c, depth); // a fragment: its children, at `depth`
  else walk(root, depth);
  return { entries, nodes };
}

const subtreeEnd = (entries, i) => { let j = i + 1; while (j < entries.length && entries[j].depth > entries[i].depth) j++; return j; };

/** Calls `before(tag)` just before customElements.define(tag, …) upgrades what is already in the page. */
export function watchDefinitions(before, registry = globalThis.customElements) {
  if (!registry || registry.define.__sgWatched) return;
  const define = registry.define;
  const watched = function (name, ctor, options) {
    if (isSgTag(name)) { try { before(name); } catch (err) { console.warn('susegad htmx: could not record the server markup for', name, err); } }
    return define.call(this, name, ctor, options);
  };
  watched.__sgWatched = true;
  registry.define = watched;
}

/**
 * The extension object htmx.registerExtension() takes. Its method names are htmx's event names with
 * every ':' as '_' (htmx_before_morph_node is "htmx:before:morph:node").
 */
export function createExtension({ htmx = globalThis.htmx, manifest, doc = globalThis.document, registry = globalThis.customElements, debug = false } = {}) {
  const table = treatmentTable(manifest);
  const entryOf = new WeakMap();   // Node -> its description entry (the server's last word on it)
  const hostOf = new WeakMap();    // host Element -> { entries, nodes } (the baseline)
  const renewals = new Map();      // old host -> { fresh, state }
  const touchedScenes = new Set();
  let warnedBaseline = false, warnedIndicator = false;

  const decide = (host, action, reason) => {
    if (debug) console.debug(`susegad htmx: ${host.localName}${host.id ? '#' + host.id : ''} ${action}: ${reason}`);
    host.dispatchEvent(new CustomEvent('sg-htmx-decision', { bubbles: true, detail: { action, reason } }));
  };

  // ── the baseline ─────────────────────────────────────────────────────────────
  function track(host) {
    const { entries, nodes } = describe(host);
    nodes.forEach((n, i) => entryOf.set(n, entries[i]));
    hostOf.set(host, { entries, nodes });
    // a piece inside this one shares the same entries, so a patch of the outer piece keeps both right
    nodes.forEach((n, i) => {
      if (i && n.nodeType === ELEMENT && isSgTag(n.localName)) {
        const end = subtreeEnd(entries, i);
        hostOf.set(n, { entries: entries.slice(i, end), nodes: nodes.slice(i, end) });
      }
    });
  }
  const trackTree = root => {
    if (root.nodeType === ELEMENT && isSgTag(root.localName) && !hostOf.has(root)) track(root);
    for (const el of root.querySelectorAll?.('*') ?? []) if (isSgTag(el.localName) && !hostOf.has(el)) track(el);
  };
  const trackExisting = tag => { for (const el of doc.querySelectorAll(tag)) if (!hostOf.has(el)) track(el); };

  const isLiveHost = el => !!el && el.nodeType === ELEMENT && isSgTag(el.localName) && !!registry.get(el.localName);

  // ── applying a patch ─────────────────────────────────────────────────────────
  function canPatch(host, base, ops) {
    return ops.every(op => {
      const node = base.nodes[op.i];
      if (!node?.isConnected || !(host === node || host.contains(node))) return false;
      if (op.text === undefined && [...Object.keys(op.set), ...op.remove].some(k => HX.test(k))) return false; // htmx reads hx-* when it processes, so a changed one needs a rebuild
      return true;
    });
  }
  function applyPatch(base, ops) {
    for (const op of ops) {
      const node = base.nodes[op.i], entry = base.entries[op.i];
      if (op.text !== undefined) { node.nodeValue = op.text; entry.text = op.text; continue; }
      for (const [k, v] of Object.entries(op.set)) {
        node.setAttribute(k, v);
        // the same special case htmx makes: an input the person is not typing in shows the server's new value
        if (k === 'value' && node instanceof globalThis.HTMLInputElement && node.type !== 'file' && doc.activeElement !== node) node.value = v;
        entry.attrs[k] = v;
      }
      for (const k of op.remove) { node.removeAttribute(k); delete entry.attrs[k]; }
    }
  }

  // ── renewing a piece, carrying its state over ────────────────────────────────
  const controlKey = (el, i) => el.id || (el.name ? `${el.name}#${i}` : null);
  function captureState(old) {
    const active = doc.activeElement;
    const state = { focus: null, controls: [], open: [], index: null };
    if (active && old.contains(active)) {
      const path = [];
      for (let n = active; n !== old; n = n.parentNode) path.unshift([...n.parentNode.children].indexOf(n));
      state.focus = { id: active.id || null, path, start: active.selectionStart ?? null, end: active.selectionEnd ?? null };
    }
    [...old.querySelectorAll('input, textarea, select')].forEach((c, i) => {
      const key = controlKey(c, i);
      if (!key || c.type === 'file' || c.type === 'password') return;
      const dirty = c instanceof globalThis.HTMLSelectElement ? c.value !== ([...c.options].find(o => o.defaultSelected) ?? c.options[0])?.value : c.type === 'checkbox' || c.type === 'radio' ? c.checked !== c.defaultChecked : c.value !== c.defaultValue;
      if (dirty) state.controls.push({ key, value: c.value, checked: c.checked, defaultValue: c.defaultValue, defaultChecked: c.defaultChecked });
    });
    if (old.open === true) state.open.push(true);
    if (typeof old.activeIndex === 'number') state.index = old.activeIndex;
    return state;
  }
  function restoreState(fresh, state) {
    // what the person typed stays, unless the server changed that field's own value in this response
    [...fresh.querySelectorAll('input, textarea, select')].forEach((c, i) => {
      const saved = state.controls.find(s => s.key === controlKey(c, i));
      if (!saved) return;
      if (c.type === 'checkbox' || c.type === 'radio') { if (c.defaultChecked === saved.defaultChecked) c.checked = saved.checked; }
      else if (c.defaultValue === saved.defaultValue) c.value = saved.value;
    });
    if (state.index != null && typeof fresh.select === 'function') fresh.select(state.index, { focus: false });
    if (state.open.length) (fresh.show ?? fresh.showPopover)?.call(fresh);
    if (state.focus) {
      let target = state.focus.id ? fresh.querySelector(`#${CSS.escape(state.focus.id)}`) : null;
      if (!target) { target = fresh; for (const i of state.focus.path) { target = target?.children?.[i]; } }
      if (target?.focus) {
        target.focus({ preventScroll: true });
        if (state.focus.start != null) try { target.setSelectionRange(state.focus.start, state.focus.end); } catch { /* not a text control */ }
      }
    }
  }
  function flushRenewals() {
    for (const [old, { fresh, state }] of renewals) {
      if (!old.isConnected) continue;
      trackTree(fresh);                       // record the server's markup before the piece enhances itself
      old.replaceWith(fresh);                 // connecting upgrades it
      htmx.process(fresh);
      restoreState(fresh, state);
      if (fresh.localName === 'sg-scene') touchedScenes.add(fresh);
    }
    renewals.clear();
  }
  function queueRenewal(old, fresh, reason, reset = false) {
    if (!registry.get(old.localName)) return;
    if (!hostOf.get(old) && !warnedBaseline) {
      warnedBaseline = true;
      console.warn(`susegad htmx: ${old.localName} was upgraded before the adapter saw it, so it is rebuilt from the server's markup on this swap. Call install() before the pieces are defined to keep their state.`);
    }
    // reset: the server's word wins over the person's place, as plain htmx would (a submitted form comes back empty)
    renewals.set(old, { fresh, state: reset ? { focus: null, controls: [], open: [], index: null } : captureState(old) });
    decide(old, 'renew', reason);
  }

  // ── one decision for a piece ─────────────────────────────────────────────────
  /** next: a description (entries) of the server's markup for the piece. Returns the plan, with the work already done for 'patch'. */
  function reconcile(host, nextEntries) {
    const base = hostOf.get(host);
    const plan = planHost({ treatment: treatmentFor(table, host.localName), baseline: base?.entries, next: nextEntries });
    if (plan.action === 'patch' && !canPatch(host, base, plan.ops)) return { action: 'renew', reason: 'a node the patch needs is no longer where the server put it (the piece rebuilt it)' };
    if (plan.action === 'patch') applyPatch(base, plan.ops);
    return plan;
  }

  // ── the hooks ────────────────────────────────────────────────────────────────
  const extension = {

    // Record the server's markup for every piece that arrives, before it is inserted and enhances itself.
    // A swap that targets the inside of a piece is taken over here: htmx's own inner swap would strip the piece's enhancements.
    htmx_before_swap(_elt, { tasks }) {
      for (const task of tasks) if (task.fragment) trackTree(task.fragment);
      for (let i = tasks.length - 1; i >= 0; i--) {
        const t = tasks[i], host = t.target;
        const style = t.swapSpec?.style;
        if (!isLiveHost(host) || (style !== 'innerHTML' && style !== 'innerMorph')) continue;
        const base = hostOf.get(host);
        if (!base || treatmentFor(table, host.localName).mode === 'native') continue;
        const hostEntry = { ...base.entries[0], attrs: { ...base.entries[0].attrs } };
        const next = [hostEntry, ...describe(t.fragment, 1).entries]; // the response is the piece's new inside
        const plan = reconcile(host, next);
        if (plan.action === 'renew') {
          const doc2 = t.fragment.ownerDocument;
          const fresh = doc2.createElement(host.localName);
          for (const [k, v] of Object.entries(hostEntry.attrs)) fresh.setAttribute(k, v);
          fresh.append(...t.fragment.childNodes);
          queueRenewal(host, fresh, plan.reason, plan.reset);
        } else decide(host, plan.action, plan.reason);
        tasks.splice(i, 1);
      }
    },

    // A matched pair of nodes is about to be morphed. For a piece, this is where the decision is made.
    htmx_before_morph_node(oldNode, { newNode }) {
      if (!isLiveHost(oldNode) || !isSgTag(newNode?.localName ?? '')) return true;
      const next = describe(newNode).entries;
      const plan = reconcile(oldNode, next);
      if (plan.action === 'native') { decide(oldNode, 'native', plan.reason); if (oldNode.localName === 'sg-scene') touchedScenes.add(oldNode); return true; }
      if (plan.action === 'renew') { queueRenewal(oldNode, newNode.cloneNode(true), plan.reason, plan.reset); return false; }
      if (plan.action === 'patch' && oldNode.localName === 'sg-scene') touchedScenes.add(oldNode);
      decide(oldNode, plan.action, plan.reason);
      return false;
    },

    // Inside a morph, an attribute the server did not change is not the morph's to touch: roles, aria-selected,
    // hidden, classes and styles the pieces set for themselves stay, and the ones the server changed update.
    htmx_before_morph_attr(el, { attrName, newValue }) {
      const entry = entryOf.get(el);
      if (!entry || entry.kind !== 'el') return true;
      const verdict = attrVerdict(entry.attrs[attrName], newValue);
      if (verdict === 'keep') return false;
      if (verdict === 'set') entry.attrs[attrName] = newValue; else delete entry.attrs[attrName];
      return true;
    },

    htmx_after_swap(_elt, detail) {
      flushRenewals();
      release(detail?.ctx);
      if (touchedScenes.size) afterScenes();
    },

    // The request lifecycle, as honest motion: the region being replaced is busy, the source says it is waiting,
    // and nothing here ever writes a value to a measured indicator.
    htmx_before_request(_elt, { ctx }) {
      const marks = [ctx.sourceElement, ...(ctx.indicators ?? [])].filter(e => e?.setAttribute && e !== doc.body);
      const target = typeof ctx.target === 'object' && ctx.target?.setAttribute && ctx.target !== doc.body && ctx.target !== doc.documentElement ? ctx.target : null;
      const on = pendingState('start');
      for (const m of marks) m.setAttribute('data-sg-pending', '');
      if (target) target.setAttribute('aria-busy', on.target['aria-busy']);
      pending.set(ctx, { marks, target });
      if (!warnedIndicator) for (const ind of ctx.indicators ?? []) {
        if (indicatorKind({ tag: ind.localName, determinate: !!ind.querySelector?.('progress[value]') }) === 'measured') {
          warnedIndicator = true;
          console.warn('susegad htmx: a determinate <sg-progress> is an hx-indicator. It will keep showing its last measured value while the request waits; use an <sg-loader> for waiting, and let the server send the real value.');
        }
      }
    },
    htmx_before_response(_elt, { ctx }) {
      // a stream is not "busy": a live region that stays aria-busy for the life of an event stream announces nothing
      if (/text\/event-stream/.test(ctx.response?.raw?.headers?.get('Content-Type') ?? '')) release(ctx);
    },
    htmx_finally_request(_elt, { ctx }) { release(ctx); },
  };

  const pending = new Map();
  function release(ctx) {
    const p = ctx && pending.get(ctx);
    if (!p) return;
    pending.delete(ctx);
    const off = pendingState('end');
    for (const m of p.marks) m.removeAttribute('data-sg-pending');
    if (p.target) p.target.removeAttribute('aria-busy');
    void off;
  }

  // A scene that was rebuilt or whose words were morphed shows the finished frame under reduced motion once fonts are in.
  function afterScenes() {
    const scenes = [...touchedScenes];
    touchedScenes.clear();
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) return;
    Promise.resolve(doc.fonts?.ready).then(() => { for (const s of scenes) if (s.isConnected) s.still?.(); });
  }

  return { extension, track, trackTree, trackExisting, hostOf, entryOf, table, flushRenewals };
}

const installed = new WeakMap(); // htmx object -> the extension install() made for it

/**
 * Register the extension with htmx 4 and start recording the server's markup for each piece as it is defined.
 * `manifest` is custom-elements.json (the library's generated manifest); without it every piece gets the patch
 * treatment, which is right for everything except <sg-scene>.
 */
/**
 * Chromium 143 and some Android WebViews throw on the 2-argument call
 * `Document.parseHTMLUnsafe(html, {})` that htmx 4.0.1 makes during swaps.
 * Probe once and wrap to a 1-argument call only when the second argument throws.
 */
export function shimParseHTMLUnsafe(Doc = globalThis.Document) {
  if (!Doc || typeof Doc.parseHTMLUnsafe !== 'function' || Doc.parseHTMLUnsafe.__sgShimmed) return false;
  try {
    Doc.parseHTMLUnsafe('', {});
    return false;
  } catch {
    const orig = Doc.parseHTMLUnsafe;
    const wrapped = function parseHTMLUnsafe(html) { return orig.call(this, html); };
    wrapped.__sgShimmed = true;
    Doc.parseHTMLUnsafe = wrapped;
    return true;
  }
}

export function install(htmx = globalThis.htmx, options = {}) {
  if (!htmx?.registerExtension) throw new Error('susegad htmx: htmx 4 is not loaded (htmx.registerExtension is missing)');
  // a second call (a hot reload) returns the first install: its baselines are the ones the pieces were recorded in
  if (installed.has(htmx)) return installed.get(htmx);
  shimParseHTMLUnsafe();
  const ext = createExtension({ htmx, ...options });
  watchDefinitions(ext.trackExisting);
  // pieces defined before install(): there is no pristine markup left to record, and the adapter says so on first use
  htmx.registerExtension('susegad', ext.extension);
  installed.set(htmx, ext);
  return ext;
}
