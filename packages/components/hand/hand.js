// <sg-hand-line>: a line in one hand. It adds what a bare [hand] attribute cannot:
//
//   <sg-hand-line hand="pencil" signed="Almanac (AI)">
//     Diesel looks to be easing this week.
//     <small slot="source"><a href="https://www.gov.uk/government/statistics/weekly-road-fuel-prices">DESNZ</a>, 2 Nov 2026</small>
//   </sg-hand-line>
//
// - a pencil line always carries its signature, as real text: `signed`, or "(AI)" when `signed` is
//   missing or empty. If anything removes or empties it, the element puts it back.
// - a line never mixes hands: an element inside it with a different `hand` marks the line
//   data-invalid="mixed-hands", and the element says so in the console once.
// - an optional child with slot="source" (name, date, link) is set small after the line.
// - rubOut() removes a pencil line (and only a pencil line). Nothing edits printed or ink text.
//
// Attributes: hand (printed | pencil | ink), signed, register.
// Events: sg-hand-invalid { reason, mixed } once per reason; sg-hand-rubout (cancelable) before a pencil line is removed.

import { SgElement, defineComponent } from '../../core/component.js';
import { handOf, signatureFor, lineStatus } from './hand.core.js';

const SIG = 'sg-hand-sig';
const blankEnd = text => text.length > 0 && text[text.length - 1].trim() === '';
const WATCH = ['hand', 'slot', 'hidden', 'aria-hidden', 'style', 'class'];

export class SgHandLine extends SgElement {
  static observedAttributes = ['register', 'hand', 'signed'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #mo = null;
  #told = new Set();
  #status = { hand: null, valid: true, reason: null, mixed: [] };

  get hand() { return handOf(this.getAttribute('hand')); }
  /** The words the line is signed with: only a pencil line has any. */
  get signature() { return this.hand === 'pencil' ? signatureFor(this.getAttribute('signed')) : ''; }
  get valid() { return this.#status.valid; }

  /** Remove a pencil line. Printed and ink lines stay: this returns false for them, and when a listener cancels. */
  rubOut() {
    if (this.hand !== 'pencil') return false;
    if (!this.dispatchEvent(new CustomEvent('sg-hand-rubout', { bubbles: true, composed: true, cancelable: true }))) return false;
    this.remove();
    return true;
  }

  connected() {
    this.#mo = new MutationObserver(() => this.#sync());
    this.#mo.observe(this, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: WATCH });
    this.#sync();
  }
  disconnected() { this.#mo?.disconnect(); this.#mo = null; }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if ((name === 'hand' || name === 'signed') && old !== now && this.#mo) this.#sync();
  }

  #tell(key, message, detail) {
    if (this.#told.has(key)) return;
    this.#told.add(key);
    console.warn(`sg-hand-line: ${message}`);
    if (detail) this.emit('sg-hand-invalid', detail);
  }

  #sync() {
    const mo = this.#mo;
    mo?.disconnect();
    try {
      // "PENCIL" or " pencil " is written back as "pencil", so the stylesheet draws what the core reads
      const raw = this.getAttribute('hand'), canon = handOf(raw);
      if (canon && raw !== canon) this.setAttribute('hand', canon);
      const inside = [...this.querySelectorAll('[hand]')].map(e => e.getAttribute('hand'));
      const s = this.#status = lineStatus(this.getAttribute('hand'), inside);
      if (s.reason) this.dataset.invalid = s.reason; else delete this.dataset.invalid;
      if (s.reason === 'mixed-hands') this.#tell('mixed', `a ${s.hand} line holds ${s.mixed.join(' and ')} text. A line has one hand; split it into separate lines.`, { reason: s.reason, mixed: s.mixed });
      if (s.reason === 'no-hand') this.#tell('nohand', 'hand must be printed, pencil or ink.', { reason: s.reason, mixed: [] });
      this.#sign();
      const unsourced = s.hand === 'printed' && !this.querySelector('[slot="source"]');
      if (unsourced) { this.dataset.unsourced = ''; this.#tell('unsourced', 'a printed line names a public series; add a child with slot="source".'); }
      else delete this.dataset.unsourced;
    } finally {
      mo?.observe(this, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: WATCH });
    }
    this.update();
  }

  /** A pencil line has exactly one signature, last before the source, with the right words. Other hands have none. */
  #sign() {
    const sigs = [...this.querySelectorAll(`:scope > .${SIG}`)];
    if (this.hand !== 'pencil') { sigs.forEach(n => n.remove()); return; }
    sigs.slice(1).forEach(n => n.remove());
    let sig = sigs[0];
    if (!sig) { sig = this.ownerDocument.createElement('span'); sig.className = SIG; }
    const words = this.signature;
    if (sig.textContent !== words) sig.textContent = words;
    sig.removeAttribute('hidden'); sig.removeAttribute('aria-hidden'); sig.removeAttribute('style');
    const source = this.querySelector(':scope > [slot="source"]');
    if (sig.parentNode !== this || (source ? sig.nextElementSibling !== source : sig !== this.lastChild)) this.insertBefore(sig, source);
    // a real space before it, so a compact line copies and reads as "Diesel easing. (AI)", not "easing.(AI)"
    const before = sig.previousSibling;
    if (before && !(before.nodeType === 3 && before.data === '') && !(before.nodeType === 3 && blankEnd(before.data))) this.insertBefore(this.ownerDocument.createTextNode(' '), sig);
  }

  state() {
    const text = [...this.childNodes].filter(n => !(n.nodeType === 1 && (n.classList.contains(SIG) || n.getAttribute('slot') === 'source'))).map(n => n.textContent).join('').trim().replace(/\s+/g, ' ');
    return { hand: this.#status.hand, signature: this.signature, invalid: this.#status.reason, seed: text };
  }
}

defineComponent('sg-hand-line', SgHandLine);
