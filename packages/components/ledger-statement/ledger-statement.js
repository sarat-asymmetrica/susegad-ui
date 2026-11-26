// <sg-ledger-statement>: a statement set as an entry in a ruled book, with one figure totalled by a drawn double rule.
//
//   <sg-ledger-statement>                               the markup is the statement: with JavaScript off it reads as written
//     <p>This month the bakery took in <span slot="figure">₹1,84,250</span> across 412 orders.</p>
//     <p>That is a little more than the month before.</p>
//   </sg-ledger-statement>
//
//   statement.data = { lines: [ { before, figure, after }, 'another sentence.' ] }     (statementMarkup() in the core writes the same)
//   <sg-ledger-statement value="184250" currency="₹">…</sg-ledger-statement>          the figure slot's text is written from a number
//
// The figure slot takes text (the consumer's finished words, kept exactly) or a number (`value`, and `currency` for money), which
// core's intl writes with Indian grouping. One figure only: a second [slot="figure"] is drawn as plain text and logged once.
// The element adds no role, no aria and no node: a screen reader reads plain sentences. Everything else is CSS.
//
// Attributes: value, currency, register. Property: data. Event: sg-ledger-statement-invalid { reason } for data that is refused.

import { SgElement, defineComponent } from '../../core/component.js';
import { statementModel, statementMarkup, figureText } from './ledger-statement.core.js';

export class SgLedgerStatement extends SgElement {
  static observedAttributes = ['register', 'value', 'currency'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #data = null; #warned = false; #mo = null; #own = false;

  get data() { return this.#data; }
  set data(v) { this.#data = v ?? null; if (this.isConnected) this.#render(); }

  connected() {
    if (this.#data) this.#render(); else this.#tidy();
    this.#mo = new MutationObserver(() => { if (!this.#own) this.#tidy(); });
    this.#mo.observe(this, { childList: true, subtree: true });
  }
  disconnected() { this.#mo?.disconnect(); this.#mo = null; }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old !== now && this.isConnected && (name === 'value' || name === 'currency') && !this.#data) this.#tidy();
  }

  #render() {
    const m = statementModel(this.#data);
    this.#own = true;
    this.innerHTML = statementMarkup(m);
    this.#own = false;
    if (!m.ok) { this.emit('sg-ledger-statement-invalid', { reason: m.reason }); return; }
    this.#tidy();
    this.update();
  }

  /** One figure: a second slot is plain text. A `value` writes the first slot's text through intl. */
  #tidy() {
    const slots = [...this.querySelectorAll('[slot="figure"]')];
    this.#own = true;
    for (const extra of slots.slice(1)) extra.removeAttribute('slot');
    const text = this.hasAttribute('value') ? figureText({ value: Number(this.getAttribute('value')), currency: this.getAttribute('currency') ?? '' }) : '';
    if (slots[0] && text && slots[0].textContent !== text) slots[0].textContent = text;
    this.#own = false;
    if (slots.length > 1 && !this.#warned) {
      this.#warned = true;
      console.warn('sg-ledger-statement: a statement has one figure; the others are drawn as plain text.');
    }
  }

  state() { return { figures: this.querySelectorAll('[slot="figure"]').length, lines: this.querySelectorAll('p').length }; }
}

defineComponent('sg-ledger-statement', SgLedgerStatement);
