// <sg-notice>: dated slips on a tray, each with the reason it reached the reader below a perforation.
//
//   <sg-notice label="Notices">            the markup is the slip: with JavaScript off it reads as written
//     <ul class="sg-notice-tray"> … </ul>   (trayMarkup() in notice.core.js writes it, in Node or a server)
//   </sg-notice>
//
//   tray.data = [ { id, issued, inForceFrom, title, body, source: { name, date, url }, why: [...], status: 'live' | 'withdrawn',
//                   correctionOf, correctedBy, correctionNote, withdrawnAt } ]       (one notice, a list, or { notices: [...] })
//
// A withdrawn slip is never hidden or shrunk; it is drawn directly beneath the correction that withdraws it, struck, with the
// library's stamp saying "Withdrawn" and the date. The correction carries a ruled note on what was wrong (`correctionNote`).
//
// Announced once. A notice ARRIVES when it is added to a tray that is already showing: by `data`, by a swap that adds a slip
// (a mutation of the tray's markup is read), or by a tray marked `arrival` the first time the page sees its notices. The
// first notices a tray shows are the page, not news, and are recorded without a word. An arrival is told once per page, in
// one sentence for the batch, through announce() (a polite role=status region, or ariaNotify). Not arrivals: a redraw of
// the same notices, a change to register, label, level or zone, a slip turning withdrawn, the same slips swapped in again.
// A correction that lands is a new slip, so it is told once and names what it withdraws.
//
// Attributes: label (the tray's name, "Notices"), level (the title's heading level, 2 to 6, default 3), zone (an IANA zone the
// dates are read in, default UTC), arrival, register. Property: data. Events: sg-notice { count }, sg-notice-arrival { text },
// sg-notice-invalid { items } for notices that were incomplete or too long (each is listed in the tray as one plain line).

import { SgElement, defineComponent } from '../../core/component.js';
import { announce } from '../../core/announce.js';
import { arrange, trayMarkup, createArrivals, summary, STRINGS } from './notice.core.js';
import '../stamp/stamp.js';

/** Everything told on this page, by key: a tray swapped out and back in does not say it again. */
const told = new Set();
let count = 0;

/** The words an announcement needs, read back from a slip's markup (the markup carries them as data attributes). */
const read = a => ({
  key: a.dataset.noticeKey, status: a.dataset.status, title: a.querySelector('.sg-notice-title')?.textContent.trim() ?? '',
  correction: a.hasAttribute('data-correction'), inForce: a.dataset.inforce ?? '', withdraws: a.dataset.withdraws ?? '',
  withdrawnOn: a.dataset.withdrawnOn ?? '', replacedBy: a.dataset.replacedBy ?? null,
});

export class SgNotice extends SgElement {
  static observedAttributes = ['register', 'label', 'level', 'zone'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #data = null; #arranged = null; #shown = false; #uid = `sgn${++count}-`; #mo = null; #warned = new Set();
  #arrivals = createArrivals(told);

  get data() { return this.#data; }
  set data(v) { this.#data = v ?? null; if (this.isConnected) this.#render(); }
  /** The last tray drawn: { rows, flat, invalid }, for tests and tools. */
  get arranged() { return this.#arranged; }

  connected() {
    if (this.#data) this.#render();
    else { this.#sync(); if (this.querySelector('.sg-notice-tray')) this.#shown = true; } // an empty tray the server wrote is showing: what is added to it later arrives
    this.#watch();
  }
  disconnected() { this.#mo?.disconnect(); this.#mo = null; }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old === now || !this.isConnected || !this.#data) return;
    if (name === 'label' || name === 'level' || name === 'zone') this.#render();
  }

  #list() { const d = this.#data; return Array.isArray(d?.notices) ? d.notices : d; }

  /** Watch the tray's own markup: a swap that adds a slip is an arrival. */
  #watch() {
    if (this.#mo) return;
    this.#mo = new MutationObserver(() => { this.#stamps(); this.#sync(); });
    this.#mo.observe(this, { childList: true, subtree: true });
  }

  /** Read the slips now in the markup, and tell any that have never been seen. The first reading of a tray is the page (seen, silently) unless `arrival` is set. */
  #sync() {
    const slips = [...this.querySelectorAll('.sg-notice-slip')].filter(a => a.dataset.noticeKey).map(read);
    this.#stamps();
    if (!slips.length) return;
    this.#tell(slips);
  }

  #tell(items) {
    if (!this.#shown) {
      this.#shown = true;
      if (!this.hasAttribute('arrival')) { this.#arrivals.seed(items); return; } // the first notices a tray shows are the page
    }
    const text = this.#arrivals.offer(items);
    if (!text) return;
    announce(text, { from: this });
    this.emit('sg-notice-arrival', { text });
  }

  /** The stamp lands with a fade or a press when it is added after the page loads. A slip is paper: cancel it in the task it starts in. */
  #stamps() {
    for (const s of this.querySelectorAll('sg-stamp')) {
      if (s.__sgNotice) continue;
      s.__sgNotice = true;
      const stop = () => s.getAnimations({ subtree: true }).forEach(a => a.cancel());
      s.addEventListener('sg-skin', stop);
      s.addEventListener('sg-stamp', stop);
      stop();
    }
  }

  #render() {
    const list = this.#list();
    const a = this.#arranged = arrange(list, { zone: this.getAttribute('zone') || undefined });
    this.innerHTML = trayMarkup(a, { label: this.getAttribute('label') || STRINGS.tray, level: this.getAttribute('level'), idPrefix: this.#uid });
    for (const m of a.flat) if (m.view.isCorrection && !m.view.note && !this.#warned.has(m.key)) { this.#warned.add(m.key); console.warn(`sg-notice: the correction "${m.view.title}" has no correctionNote, so nothing says what was wrong.`); }
    if (a.invalid.length) this.emit('sg-notice-invalid', { items: a.invalid });
    this.#stamps();
    this.#tell(a.flat.map(summary));
    this.update();
    this.emit('sg-notice', { count: a.flat.length });
  }

  state() { return { slips: this.querySelectorAll('.sg-notice-slip').length, withdrawn: this.querySelectorAll('.sg-notice-slip[data-status="withdrawn"]').length }; }
}

defineComponent('sg-notice', SgNotice);
