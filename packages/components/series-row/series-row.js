// <sg-series-row>: one dated line of a series, for a list.
//
//   <ul>
//     <li>
//       <sg-series-row label="Diesel" value="198.58" unit="ppl" change="-1.2" since="2026-10-05"
//                      source="DESNZ weekly road fuel prices" source-href="https://…" retrieved="2026-11-08"
//                      follows="DESNZ diesel" follows-href="https://…">
//         <!-- what a server writes (rowHtml in series-row.core.js); with no JavaScript this is what is read -->
//       </sg-series-row>
//     </li>
//   </ul>
//
// A row with a `value` writes its own text from its attributes (so the numbers are formatted once, here, and the
// same as on a server). A row without one leaves what is already there. The element does not touch the list: put it
// inside an <li>. It never imports another piece; a value may carry a hand (value-hand) which hand.css styles.
//
// Attributes: label, value, unit (gbp pence ppl pct pt index), dp, change, change-unit, since (YYYY-MM-DD),
// source, source-href, retrieved (YYYY-MM-DD), follows, follows-href, no-public-line (boolean), value-hand, register.
// An id passes through, so a later piece can point at a row.

import { SgElement, defineComponent } from '../../core/component.js';
import { rowModel, rowParts, REFUSAL } from './series-row.core.js';

function toDom(n) {
  if (typeof n === 'string') return document.createTextNode(n);
  const el = document.createElement(n.tag);
  for (const [k, v] of Object.entries(n.attrs)) el.setAttribute(k, v);
  el.append(...n.kids.map(toDom));
  return el;
}

const FROM = ['label', 'value', 'unit', 'dp', 'change', 'change-unit', 'since', 'source', 'source-href', 'retrieved', 'follows', 'follows-href', 'no-public-line', 'value-hand'];

export class SgSeriesRow extends SgElement {
  static observedAttributes = ['register', ...FROM];
  #told = new Set();

  connected() { this.#render(); }
  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old !== now && this.isConnected && name !== 'register') this.#render();
  }

  #tell(key, message) {
    if (this.#told.has(key)) return;
    this.#told.add(key);
    console.warn(`sg-series-row: ${message}`);
  }

  #render() {
    if (!this.hasAttribute('value')) return; // hand-written or server-written: the light DOM is the truth
    const a = n => this.getAttribute(n);
    const m = rowModel({
      label: a('label'), value: a('value'), unit: a('unit'), dp: a('dp'), change: a('change'), changeUnit: a('change-unit'), since: a('since'),
      source: a('source'), sourceHref: a('source-href'), retrieved: a('retrieved'), follows: a('follows'), followsHref: a('follows-href'),
      noPublicLine: this.hasAttribute('no-public-line'), valueHand: a('value-hand'),
    });
    if (!m.ok) {
      this.dataset.invalid = m.reason;
      delete this.dataset.issue;
      const p = document.createElement('span');
      p.dataset.part = 'refusal';
      p.textContent = REFUSAL;
      this.replaceChildren(p);
      this.#tell('refused:' + m.reason, `refused (${m.reason})`);
      return;
    }
    this.removeAttribute('data-invalid');
    if (m.issues.length) this.dataset.issue = m.issues.join(' '); else delete this.dataset.issue;
    for (const i of m.issues) this.#tell(i, `${i}`);
    this.replaceChildren(...rowParts(m).map(toDom));
  }
}

defineComponent('sg-series-row', SgSeriesRow);
