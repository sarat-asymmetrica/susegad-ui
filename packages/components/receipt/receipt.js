// <sg-receipt>: a dated list of what was granted, bought and used, or one time-stamped receipt for an act.
//
//   <sg-receipt>…markup from receiptMarkup()…</sg-receipt>     reads as written with JavaScript off
//   receipt.data = { balance, unit, timeZone, entries: [{ at, kind, amount, note }] }   or   { layout: 'single', title, at, items }
//
// No role, no aria and no colour by kind: the word an entry carries is the whole difference between a gain and a spend.
// Attribute: register. Property: data. Event: sg-receipt-invalid { reason }.

import { SgElement, defineComponent } from '../../core/component.js';
import { receiptModel, receiptMarkup } from './receipt.core.js';

export class SgReceipt extends SgElement {
  static observedAttributes = ['register'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #data = null;

  get data() { return this.#data; }
  set data(v) { this.#data = v ?? null; if (this.isConnected) this.#render(); }

  connected() { if (this.#data) this.#render(); }

  #render() {
    const m = receiptModel(this.#data);
    this.innerHTML = receiptMarkup(m);
    if (!m.ok) { this.emit('sg-receipt-invalid', { reason: m.reason }); return; }
    this.update();
  }

  state() { return { layout: this.querySelector('.sg-rc-single') ? 'single' : 'list', entries: this.querySelectorAll('li').length }; }
}

defineComponent('sg-receipt', SgReceipt);
