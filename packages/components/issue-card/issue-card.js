// <sg-issue-card>: a sealed public document, drawn from JSON. Built for printing, forwarding as an image, and
// price verification, so it stays plain, exact, legible, and fair with no radius, shadow, or motion.
//
//   <sg-issue-card demo forbid="Persona,Other name">
//     <span slot="title">Cost card</span>                 <!-- the publication's name, in tracked capitals between two rules -->
//     <svg slot="rule" ...></svg>                           <!-- artwork between sections (default: a hairline) -->
//     <svg slot="border" ...></svg>                         <!-- artwork under the foot (default: a hairline) -->
//     <sg-seal slot="seal" ...></sg-seal>                   <!-- the seal, bottom right (default: a QR code of the verify address) -->
//     <script type="application/json">{ ... }</script>     <!-- the data contract: see issue-card.docs.md -->
//   </sg-issue-card>
//
//   card.data = await (await fetch('/issue.json')).json();      // or the `src` attribute, or the script child
//
// Slots are light DOM: the card copies each slot element's contents into its own markup and hides the originals.
// Artwork is decoration (aria-hidden); the words of every slot are linted with the rest of the card.
// Attributes: src (a JSON address), forbid (words that may never appear, comma-separated, checked like "you" and "we"),
// data-render="png" (a 1080 x 1350 picture), data-dev (see below), demo (placeholder figures are marked in words), register.
// The second person and the forbidden words are refused (rulings P7). In production the host gets data-invalid
// ("second-person" or "forbidden-word") and shows one plain line, "This card could not be shown.", with none of the card: no
// word, no field. In development (data-dev on the card or an ancestor, or ?dev in the page address) the error, which does name
// the word and where it sits, goes to the console and nothing is drawn. A card of the wrong shape is refused the same way,
// data-invalid="shape", and its first fault goes to the console or the event, never the page.
// Property: data (set or get the object), forbid (a list), lint. Events: sg-issue-card { state } after every draw;
// sg-issue-card-refused { reason, words, hits, errors, detail } (the word and the place are here).

import { SgElement, defineComponent } from '../../core/component.js';
import '../hand/hand.js';
import '../qr/qr.js';
import { validateIssue, lintIssue, issueModel, issueHtml, refusalDetail, parseForbid, textOfHtml, REFUSED } from './issue-card.core.js';

let count = 0;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export class SecondPersonError extends Error {
  constructor(message, hits) { super(message); this.name = 'SecondPersonError'; this.hits = hits; }
}

export class SgIssueCard extends SgElement {
  static observedAttributes = ['register', 'src', 'demo', 'data-render', 'forbid'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #id = `sg-ic${++count}`;
  #data;
  #state = 'empty';
  #fetching = 0;
  #mo = null;
  #slotsMo = null;
  #lint = null;

  get data() { return this.#data; }
  set data(v) {
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch { v = null; } }
    this.#data = v; this.#draw();
  }
  /** 'drawn', 'refused' (second person), 'invalid' (wrong shape), 'empty' (no data yet). */
  get cardState() { return this.#state; }
  /** The last lint: { ok, hits, read }. */
  get lint() { return this.#lint; }
  /** The words kept off the card, from the forbid attribute. Set a list or a comma-separated string. */
  get forbid() { return parseForbid(this.getAttribute('forbid')); }
  set forbid(v) { const l = parseForbid(v); if (l.length) this.setAttribute('forbid', l.join(',')); else this.removeAttribute('forbid'); }

  connected() {
    const script = this.querySelector(':scope > script[type="application/json"]');
    if (this.#data === undefined && script) {
      try { this.#data = JSON.parse(script.textContent); } catch { this.#data = null; }
    }
    if (script) {
      this.#mo = new MutationObserver(() => { try { this.data = JSON.parse(script.textContent); } catch { this.data = null; } });
      this.#mo.observe(script, { childList: true, characterData: true, subtree: true });
    }
    // a slot element added or taken away after the first draw: draw again (our own markup is not a change)
    this.#slotsMo = new MutationObserver(records => {
      const ours = n => n.nodeType !== 1 || n.matches('.sg-ic, .sg-ic-refused');
      if (records.some(r => [...r.addedNodes, ...r.removedNodes].some(n => !ours(n)))) this.#draw();
    });
    this.#slotsMo.observe(this, { childList: true });
    if (this.hasAttribute('src') && this.#data === undefined) this.#fetch();
    else this.#draw();
  }
  disconnected() { this.#mo?.disconnect(); this.#mo = null; this.#slotsMo?.disconnect(); this.#slotsMo = null; }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old === now || !this.isConnected) return;
    if (name === 'src' && now) this.#fetch();
    else if (name === 'demo' || name === 'data-render' || name === 'forbid') this.#draw();
  }

  async #fetch() {
    const n = ++this.#fetching;
    try {
      const res = await fetch(this.getAttribute('src'));
      if (!res.ok) throw new Error(`${res.status}`);
      const json = await res.json();
      if (n === this.#fetching) this.data = json;
    } catch (err) {
      if (n === this.#fetching) { this.#data = null; this.#draw(); console.warn(`sg-issue-card: the data at ${this.getAttribute('src')} could not be read (${err.message}).`); }
    }
  }

  #dev() {
    try { if (this.closest('[data-dev]')) return true; return new URLSearchParams(globalThis.location?.search ?? '').has('dev'); }
    catch { return false; }
  }

  #clear() { this.querySelectorAll(':scope > .sg-ic, :scope > .sg-ic-refused').forEach(n => n.remove()); }

  /** The card's slot elements, by name: direct children with slot="title", "rule", "border" or "seal". */
  #slots() {
    const out = {};
    for (const n of ['title', 'rule', 'border', 'seal']) { const el = this.querySelector(`:scope > [slot="${n}"]`); if (el) out[n] = el; }
    return out;
  }

  /** Shown to the public: one plain line, no word and no field. The word, the place and the faults go to the event and, in development, the console. */
  #refuse(kind, detail, words, extra = {}) {
    this.#clear();
    this.dataset.invalid = kind;
    this.#state = kind === 'shape' ? 'invalid' : 'refused';
    this.dataset.state = this.#state;
    if (this.#dev()) {
      // development: the console, and an empty element. reportError keeps the page script that set the data alive.
      const err = kind === 'shape' ? new Error(detail) : new SecondPersonError(detail, this.#lint?.hits ?? []);
      if (typeof reportError === 'function') reportError(err); else console.error(err);
    } else {
      this.insertAdjacentHTML('beforeend', `<div class="sg-ic-refused"><p>${esc(REFUSED)}</p></div>`);
    }
    this.emit('sg-issue-card-refused', { reason: kind, words: words ?? [], detail, hits: this.#lint?.hits ?? [], errors: [], ...extra });
    this.emit('sg-issue-card', { state: this.#state });
    this.update();
  }

  #draw() {
    if (!this.isConnected) return;
    const d = this.#data;
    this.#lint = null;
    if (d === undefined) { this.#clear(); this.#state = 'empty'; this.dataset.state = 'empty'; delete this.dataset.invalid; return; }
    const v = validateIssue(d);
    if (!v.ok) return this.#refuse('shape', `This card could not be drawn. ${v.errors[0]}`, [], { errors: v.errors });
    const slots = this.#slots();
    const model = issueModel(d);
    const html = issueHtml(model, { demo: this.hasAttribute('demo'), id: this.#id, titleSlot: !!slots.title });
    // everything the page puts on the card is read, with the card's own words: the finished markup, and each slot's text
    const extra = Object.entries(slots).map(([n, el]) => [`the ${n} slot`, textOfHtml(el.innerHTML)]);
    const lint = this.#lint = lintIssue(d, { forbid: this.forbid, extraStrings: extra, html });
    if (!lint.ok) {
      const kind = lint.hits.some(h => h.kind === 'second-person') ? 'second-person' : 'forbidden-word';
      return this.#refuse(kind, refusalDetail(lint), [...new Set(lint.hits.map(h => h.word))]);
    }
    this.#clear();
    delete this.dataset.invalid;
    this.insertAdjacentHTML('beforeend', html);
    this.#fill(slots);
    this.#state = 'drawn';
    this.dataset.state = 'drawn';
    if (this.getAttribute('data-render') === 'png') this.#fit();
    this.emit('sg-issue-card', { state: 'drawn' });
    this.update();
  }

  /** Put the page's artwork where the plain defaults are. A section rule repeats, so each place gets its own copy. */
  #fill(slots) {
    const art = this.querySelector(':scope > .sg-ic');
    if (!art) return;
    for (const [name, el] of Object.entries(slots)) {
      for (const place of art.querySelectorAll(`[data-slot="${name}"]`)) {
        place.replaceChildren(...[...el.cloneNode(true).childNodes]);
      }
    }
  }

  /** The picture has a fixed frame: shrink the type a pixel at a time until the card sits inside it. */
  #fit() {
    const art = this.querySelector(':scope > .sg-ic');
    if (!art) return;
    const run = () => {
      let px = 33;
      art.style.setProperty('--sg-ic-png-size', `${px}px`);
      while (px > 14 && art.scrollHeight > art.clientHeight + 1) art.style.setProperty('--sg-ic-png-size', `${--px}px`);
      this.dataset.pngSize = String(px);
    };
    run();
    globalThis.document?.fonts?.ready.then(() => { if (art.isConnected) run(); });
  }

  state() { return { state: this.#state, register: this.register }; }
}

defineComponent('sg-issue-card', SgIssueCard);
