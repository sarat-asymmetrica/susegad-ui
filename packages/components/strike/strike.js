// <sg-strike>: a struck-through line and the correction beneath it. Never an edit in place.
//
//   <sg-strike>
//     <del>Opens at 9</del>
//     <ins datetime="2026-11-08">Opens at 10</ins>
//   </sg-strike>
//
//   strike.data = { old, new, date }            (or set it from script; strings are text, never markup)
//
// The old text stays, with a line through it; the new text sits beneath it with its own date, which is
// required. A screen reader hears "Previous: <old>" then "Corrected: <new>", as real text. With no date the
// element sets data-invalid="no-date" and draws one plain line saying so (it does not render silently); the
// texts are then shown as written, with no line through them, because nothing vouches for the change.
// Contains no contenteditable attribute or input elements.
//
// Attributes: register. Property: data. Event: sg-strike-invalid { reason } whenever it is refused.

import { SgElement, defineComponent } from '../../core/component.js';
import { strikeModel } from './strike.core.js';

const el = (tag, cls, text, attrs) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  for (const [k, v] of Object.entries(attrs ?? {})) n.setAttribute(k, v);
  return n;
};

export class SgStrike extends SgElement {
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #data = null; #model = null;

  get data() { return this.#data; }
  set data(v) { this.#data = v ?? null; this.#render(); }
  /** The last model drawn, for tests and tools. */
  get model() { return this.#model; }

  connected() {
    if (!this.#data) {
      const del = this.querySelector(':scope > del'), ins = this.querySelector(':scope > ins');
      // the visible text, without the spoken labels this element added on an earlier render
      const plain = n => { const c = n?.cloneNode(true); c?.querySelectorAll('.sg-strike-sr').forEach(s => s.remove()); return c?.textContent ?? ''; };
      this.#data = { old: plain(del), new: plain(ins), date: ins?.getAttribute('datetime') ?? '' };
    }
    this.#render();
  }

  #render() {
    if (!this.#data) return;
    const m = this.#model = strikeModel(this.#data), v = m.view;
    this.replaceChildren();
    const oldEl = el('del', 'sg-strike-old'), newEl = el('ins', 'sg-strike-new');
    if (!m.ok) {
      this.dataset.invalid = m.reason;
      this.emit('sg-strike-invalid', { reason: m.reason });
      // incomplete: say so and show what there is; no date: say so and show both as written
      this.append(el('p', 'sg-strike-refusal', m.line, { role: 'note' }));
      if (v.old) this.append(el('span', 'sg-strike-plain', v.old));
      if (v.new) this.append(el('span', 'sg-strike-plain', v.new));
      return;
    }
    delete this.dataset.invalid;
    oldEl.append(el('span', 'sg-strike-sr', v.struck), v.old);
    newEl.append(el('span', 'sg-strike-sr', v.replaced), v.new);
    newEl.setAttribute('datetime', v.date);
    this.append(oldEl, newEl, el('time', 'sg-strike-date', `${v.corrected} ${v.dateText}`, { datetime: v.date }));
    this.emit('sg-strike', { spoken: v.spoken });
  }

  state() { return { invalid: this.dataset.invalid ?? null }; }
}

defineComponent('sg-strike', SgStrike);
