// <sg-slip>: one line of a public figures card, sealed on its own, small enough to print at A7.
//
//   <sg-slip>
//     <script type="application/json">{ "line": {...}, "seal": {...}, "issueRef": {...} }</script>
//   </sg-slip>
//
//   slip.data = { line, seal, issueRef }          (or set it from script; see fixtures/slip.json)
//
// Draws the figure, the two windows (arrow, sign and words, no colour), the source, the seal line with a
// QR code and a check link, the issue it came from, and "Standard verification slip." (override with `tagline`).
//
// The same second-person rule as the card (P7). In production a slip whose wording addresses the reader
// (you, your, yours, we, our, ours, us, whole words, over every string it draws) marks itself
// data-invalid="second-person" and draws one plain refusal line. In development (`data-dev` on the slip or
// an ancestor, or ?dev in the address) it throws and draws nothing. Incomplete data is refused the same way,
// as data-invalid="incomplete".
//
// Attributes: tagline, register. Property: data. Event: sg-slip-invalid { reason, words } whenever a slip is refused.

import { SgElement, defineComponent } from '../../core/component.js';
import { slipModel, REFUSAL, INCOMPLETE, PLACEHOLDER } from './slip.core.js';
import '../hand/hand.js';
import '../qr/qr.js';

let count = 0;
const el = (tag, cls, text, attrs) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  for (const [k, v] of Object.entries(attrs ?? {})) n.setAttribute(k, v);
  return n;
};

export class SgSlip extends SgElement {
  static observedAttributes = ['register', 'tagline'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #data = null; #uid = `sgl${++count}`; #model = null;

  get data() { return this.#data; }
  set data(v) { this.#data = v ?? null; this.#render(); }
  /** The last model drawn (or refused), for tests and tools. */
  get model() { return this.#model; }

  connected() {
    if (!this.#data) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script) {
        try { this.#data = JSON.parse(script.textContent); } catch { this.#data = {}; }
        script.remove();
      }
    }
    this.#render();
  }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (name === 'tagline' && old !== now && this.isConnected && this.#data) this.#render();
  }

  #dev() { return this.closest('[data-dev]') !== null || new URLSearchParams(globalThis.location?.search ?? '').has('dev'); }

  #render() {
    if (!this.#data) return;
    const m = this.#model = slipModel(this.#data, { tagline: this.getAttribute('tagline') });
    this.replaceChildren();
    if (!m.ok) {
      this.dataset.invalid = m.reason;
      const words = [...new Set(m.hits.map(h => h.word.toLowerCase()))];
      this.emit('sg-slip-invalid', { reason: m.reason, words });
      if (this.#dev()) throw new Error(`sg-slip: refused (${m.reason})${words.length ? `: the wording says "${words.join('", "')}"` : ''}. Nothing is drawn.`);
      this.append(el('p', 'sg-slip-refusal', m.reason === 'second-person' ? REFUSAL : INCOMPLETE));
      return;
    }
    delete this.dataset.invalid;
    const v = m.view, id = `${this.#uid}-label`;

    const win = w => {
      const dd = el('dd');
      if (w.arrow) dd.append(el('span', 'sg-slip-arrow', w.arrow, { 'aria-hidden': 'true' }), el('span', 'sg-slip-delta', w.text, { 'aria-hidden': 'true' }));
      dd.append(el('span', 'sg-slip-words', w.words));
      if (w.placeholder) dd.append(el('span', 'sg-slip-flag', PLACEHOLDER));
      const row = el('div', 'sg-slip-win', null, { 'data-window': w.key });
      row.append(el('dt', null, w.label), dd);
      return row;
    };
    const source = el('small', 'sg-slip-source', null, { slot: 'source' });
    source.append(v.sourceHref ? el('a', null, v.source, { href: v.sourceHref }) : document.createTextNode(v.source), ' ', el('span', 'sg-slip-retrieved', v.retrieved));

    const line = el('sg-hand-line', 'sg-slip-line', null, { hand: 'printed' });
    const now = el('p', 'sg-slip-now');
    now.append(el('span', null, v.now.text, { 'aria-hidden': 'true' }), el('span', 'sg-slip-sr', v.now.spoken));
    line.append(el('p', 'sg-slip-label', v.label, { id }), now, el('dl', 'sg-slip-windows'), source);
    line.querySelector('dl').append(...v.windows.map(win));

    const seal = el('div', 'sg-slip-seal');
    const words = el('div', 'sg-slip-seal-text');
    words.append(el('p', 'sg-slip-sealed', v.seal.line), el('p', 'sg-slip-verify'));
    words.lastChild.append(el('a', null, v.seal.verifyText, { href: v.seal.href }));
    seal.append(el('sg-qr', null, null, { register: 'quiet', value: v.seal.href, label: v.seal.qrLabel }), words);

    const doc = el('article', 'sg-slip-doc', null, { 'aria-labelledby': id });
    const issue = el('p', 'sg-slip-issue', `From ${v.issueTitle}`);
    if (v.issueId) issue.append(' (', el('span', 'sg-slip-id', v.issueId), ')');
    doc.append(issue, line, seal, el('p', 'sg-slip-tagline', v.tagline));
    this.append(doc);
    this.emit('sg-slip', { issue: v.issue, label: v.label });
  }

  state() { return { invalid: this.dataset.invalid ?? null }; }
}

defineComponent('sg-slip', SgSlip);
