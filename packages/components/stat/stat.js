// <sg-stat> and <sg-stat-pair>.
//
//   <sg-stat label="Cost of a working day" value="384" unit="gbp" as-at="2026-11-08">
//     <!-- what a server writes (statHtml in stat.core.js); with no JavaScript this is what is read -->
//   </sg-stat>
//
//   <sg-stat-pair>
//     <sg-stat label="Takings per working day" value="412" unit="gbp" as-at="2026-11-08"></sg-stat>
//     <sg-stat label="Cost of a working day" value="384" unit="gbp" as-at="2026-11-08"></sg-stat>
//   </sg-stat-pair>
//
// A stat with a `value` writes its own text from its attributes. A stat without one leaves what is already there.
// The pair holds two stats and nothing else. It computes nothing and shows nothing between them; if anything
// else is put in it, or the words of a stat set one figure against the other, it hides both figures and
// says so in one plain line (data-invalid on the pair, one console error, sg-stat-pair-invalid).
//
// Attributes (stat): label, value, unit (gbp pence ppl pct pt index), dp, as-at (YYYY-MM-DD), register. Any id passes through.

import { SgElement, defineComponent } from '../../core/component.js';
import { statModel, statParts, pairProblem, REFUSALS, STAT_REFUSAL } from './stat.core.js';

/** A tree node from stat.core.js as DOM. */
function toDom(n) {
  if (typeof n === 'string') return document.createTextNode(n);
  const el = document.createElement(n.tag);
  for (const [k, v] of Object.entries(n.attrs)) el.setAttribute(k, v);
  el.append(...n.kids.map(toDom));
  return el;
}

export class SgStat extends SgElement {
  static observedAttributes = ['register', 'label', 'value', 'unit', 'dp', 'as-at'];
  #told = false;

  connected() { this.#render(); }
  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old !== now && this.isConnected && name !== 'register') this.#render();
  }

  #render() {
    if (!this.hasAttribute('value')) return; // hand-written or server-written: the light DOM is the truth
    const m = statModel({ value: this.getAttribute('value'), unit: this.getAttribute('unit'), dp: this.getAttribute('dp'), label: this.getAttribute('label'), asAt: this.getAttribute('as-at') });
    if (m.ok) {
      this.removeAttribute('data-invalid');
      this.replaceChildren(...statParts(m).map(toDom));
      if (m.undated) this.dataset.undated = ''; else delete this.dataset.undated;
      return;
    }
    this.dataset.invalid = m.reason;
    const p = document.createElement('span');
    p.dataset.part = 'refusal';
    p.textContent = STAT_REFUSAL;
    this.replaceChildren(p);
    if (!this.#told) { this.#told = true; console.warn(`sg-stat: refused (${m.reason})`); }
  }
}

/** The words of an element, one string per piece of text, so a word at the end of a label is not glued to the figure after it. */
function wordsOf(el) {
  const out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push(t); }
  return out;
}

const WATCH = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-invalid', 'label', 'value', 'unit', 'as-at'] };

export class SgStatPair extends SgElement {
  static observedAttributes = ['register'];
  #mo = null;
  #told = new Set();

  connected() {
    this.#mo = new MutationObserver(() => this.#check());
    this.#mo.observe(this, WATCH);
    this.#check();
  }
  disconnected() { this.#mo?.disconnect(); this.#mo = null; }

  #check() {
    const mo = this.#mo;
    mo?.disconnect();
    try {
      const kids = [...this.childNodes].filter(n => !(n instanceof Element && n.hasAttribute('data-refusal')));
      const kinds = kids.map(n => n.nodeType === Node.COMMENT_NODE ? 'comment'
        : n.nodeType === Node.TEXT_NODE ? (n.textContent.trim() ? 'text' : 'space')
        : n.localName === 'sg-stat' ? 'stat' : 'other');
      const stats = kids.filter(n => n.localName === 'sg-stat');
      let problem = pairProblem(kinds, stats.flatMap(wordsOf));
      if (!problem && stats.some(s => s.hasAttribute('data-invalid'))) problem = 'stat-invalid';
      const line = this.querySelector(':scope > [data-refusal]');
      if (!problem) { line?.remove(); this.removeAttribute('data-invalid'); return; }
      this.dataset.invalid = problem;
      const words = REFUSALS[problem];
      if (line) line.textContent = words;
      else { const p = document.createElement('p'); p.setAttribute('data-refusal', ''); p.textContent = words; this.append(p); }
      if (!this.#told.has(problem)) {
        this.#told.add(problem);
        console.error(`sg-stat-pair: refused (${problem}). ${words}`);
        this.emit('sg-stat-pair-invalid', { reason: problem });
      }
    } finally {
      mo?.observe(this, WATCH);
    }
  }
}

defineComponent('sg-stat', SgStat);
defineComponent('sg-stat-pair', SgStatPair);
