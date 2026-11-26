// <sg-erratum>: a correction slip pinned over a page. It never deletes the original.
//
//   <sg-erratum>
//     <dl>
//       <dt>Previously stated</dt> <dd data-field="said">Reception opens at 9 am.</dd>
//       <dt>Corrected to</dt>      <dd data-field="true">Reception opens at 10 am.</dd>
//       <dt>Reason</dt>            <dd data-field="why">The winter timetable started on 1 Nov.</dd>
//       <dt>Impact</dt>            <dd data-field="changes">Early arrivals wait in the courtyard until 10.</dd>
//       <dt>Issued by</dt>         <dd data-field="by">Asha, front desk</dd>
//       <dt>Issued on</dt>         <dd data-field="date"><time datetime="2026-11-08">8 Nov 2026</time></dd>
//     </dl>
//     <div data-field="original">...the page it is pinned over, untouched...</div>
//   </sg-erratum>
//
//   erratum.data = { said, true, why, changes, by, date }      (or set it from script; strings are text, never markup)
//
// With JavaScript off the authored markup reads in place. With JavaScript, the element draws the slip from
// the fields (as text), announces it once (announce(), one sentence, once per distinct correction however often it is
// redrawn or reconnected), and adds a "Mark as read" button. Clicking it collapses the slip to one line while keeping
// the six fields in the DOM (hidden, not removed) and the original page content untouched; the button updates to
// "Show the correction". The `read` attribute holds that state, so a server can render a correction already read.
//
// variant="public": a printed correction on a document page. No Read button, always pinned, not announced
// (it is page content, not an event), role="note" instead of role="status".
//
// Attributes: variant (page | public), read, register. Property: data. Methods: unpin(), pin().
// Events: sg-erratum-read, sg-erratum-pin, sg-erratum-invalid { reason, missing }.

import { SgElement, defineComponent } from '../../core/component.js';
import { announce } from '../../core/announce.js';
import { erratumModel, createOnce, FIELDS } from './erratum.core.js';

const el = (tag, cls, text, attrs) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  for (const [k, v] of Object.entries(attrs ?? {})) n.setAttribute(k, v);
  return n;
};

export class SgErratum extends SgElement {
  static observedAttributes = ['register', 'variant', 'read'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #data = null; #model = null; #original = null; #read = false; #syncing = false; #parts = null;
  #once = createOnce(text => announce(text, { from: this }));

  get data() { return this.#data; }
  set data(v) { this.#data = v ?? null; if (this.isConnected) this.#render(); }
  /** The last model drawn, for tests and tools. */
  get model() { return this.#model; }
  /** True while the slip is unpinned. */
  get isRead() { return this.#read; }

  /** Unpin: the slip collapses to one line. Nothing is removed. */
  unpin() { this.#setRead(true); }
  /** Pin it again: the whole slip is back. */
  pin() { this.#setRead(false); }

  connected() {
    this.#original ??= this.querySelector(':scope > [data-field="original"]');
    this.#read = this.hasAttribute('read');
    if (!this.#data) this.#data = this.#gather();
    this.#render();
  }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old === now || !this.isConnected || !this.#data) return;
    if (name === 'variant') this.#render();
    else if (name === 'read' && !this.#syncing) { this.#read = this.hasAttribute('read'); this.#apply(); }
  }

  /** The six fields from the authored markup, as text. The authored fields are taken out once they are drawn again. */
  #gather() {
    const out = {};
    const nodes = [...this.querySelectorAll('[data-field]')].filter(n => n !== this.#original && !this.#original?.contains(n));
    for (const n of nodes) {
      const k = n.getAttribute('data-field');
      if (!FIELDS.includes(k)) continue;
      out[k] = k === 'date' ? (n.querySelector('time')?.getAttribute('datetime') ?? n.getAttribute('datetime') ?? n.textContent) : n.textContent;
    }
    this.#authored = new Set(nodes.map(n => n.closest('dl') ?? n));
    return out;
  }
  #authored = null;

  #render() {
    if (!this.#data) return;
    const m = this.#model = erratumModel({ ...this.#data, variant: this.getAttribute('variant') ?? this.#data.variant });
    const v = m.view, pub = v.variant === 'public';
    for (const n of this.#authored ?? []) n.remove();
    this.#authored = null;
    const keep = this.#original ? [this.#original] : [];
    this.replaceChildren();
    this.#parts = null;
    if (!m.ok) {
      this.dataset.invalid = m.reason;
      this.dataset.pinned = 'true';
      this.emit('sg-erratum-invalid', { reason: m.reason, missing: m.missing });
      const slip = el('div', 'sg-erratum-slip');
      slip.append(el('p', 'sg-erratum-refusal', m.line, { role: 'note' }));
      for (const r of v.rows) if (r.text) slip.append(el('p', 'sg-erratum-plain', r.text));
      this.append(slip, ...keep);
      return;
    }
    delete this.dataset.invalid;
    this.dataset.variant = v.variant;

    const note = el('div', 'sg-erratum-note', null, { role: pub ? 'note' : 'status' });
    const body = el('dl', 'sg-erratum-body');
    for (const r of v.rows) {
      const row = el('div', 'sg-erratum-row', null, { 'data-field': r.key });
      row.append(el('dt', 'sg-erratum-label', r.label), el('dd', null, r.text));
      body.append(row);
    }
    const by = el('p', 'sg-erratum-by', `${v.by.label} ${v.by.name}, `);
    by.append(el('time', null, v.by.dateText, { datetime: v.by.date }));
    note.append(el('p', 'sg-erratum-head', v.head), body, by);

    const compact = el('p', 'sg-erratum-compact', v.compact);
    const slip = el('div', 'sg-erratum-slip');
    slip.append(note, compact);
    let button = null;
    if (!pub) {
      button = el('button', 'sg-erratum-read', v.read, { type: 'button' });
      button.addEventListener('click', () => this.#setRead(!this.#read));
      slip.append(button);
    }
    this.#parts = { note, compact, button, v };
    this.append(slip, ...keep);
    this.#apply();
    if (!pub && !this.#read) this.#once.offer(m);
    this.emit('sg-erratum', { variant: v.variant });
  }

  #setRead(read) {
    if (this.#model?.view.variant === 'public' || !this.#parts || this.#read === read) return;
    this.#read = read;
    this.#syncing = true;
    this.toggleAttribute('read', read);
    this.#syncing = false;
    this.#apply();
    this.emit(read ? 'sg-erratum-read' : 'sg-erratum-pin', {});
  }

  #apply() {
    if (!this.#parts) return;
    const { note, compact, button, v } = this.#parts;
    const read = this.#read && v.variant !== 'public';
    note.hidden = read;
    compact.hidden = !read;
    if (button) button.textContent = read ? v.show : v.read;
    this.dataset.pinned = read ? 'false' : 'true';
    this.update();
  }

  state() { return { invalid: this.dataset.invalid ?? null, read: this.#read, variant: this.#model?.view.variant ?? 'page' }; }
}

defineComponent('sg-erratum', SgErratum);
