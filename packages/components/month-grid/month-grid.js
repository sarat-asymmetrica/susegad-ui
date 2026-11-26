// <sg-month-grid>: counts by month across years, as a real table.
//
//   <sg-month-grid>                                    the markup is the table: with JavaScript off it reads as written
//     <table>…</table>                                 (gridMarkup() in the core writes it; a server can share it)
//   </sg-month-grid>
//
//   grid.data = { years: [{ year: 2026, months: [3, 3, 7, null] }], label: 'Bookings by month' }
//
// The grid shows the numbers it was given and nothing computed from them: no total, no average, no shade, no trend, no
// caption of its own. `label`, when the consumer gives one, becomes a visually hidden caption that names the table for
// assistive technology. `names`, `yearLabel` and `blank` let a consumer say the months, the year column and a blank in
// its own words.
//
// If the table is wider than its box (large numbers, or text at 200% on a phone) the element scrolls sideways inside itself
// and becomes keyboard focusable, with a region name when the table has a caption. The page never scrolls sideways.
//
// Property: data. Event: sg-month-grid-invalid { reason } for data that is refused.

import { SgElement, defineComponent } from '../../core/component.js';
import { gridModel, gridMarkup } from './month-grid.core.js';

export class SgMonthGrid extends SgElement {
  static observedAttributes = ['register'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #data = null; #ro = null;

  get data() { return this.#data; }
  set data(v) { this.#data = v ?? null; if (this.isConnected) this.#render(); }

  connected() {
    if (this.#data) this.#render();
    if (typeof ResizeObserver === 'function') {
      this.#ro = new ResizeObserver(() => this.#fit());
      this.#ro.observe(this);
      const t = this.querySelector('table');
      if (t) this.#ro.observe(t);
    }
    this.#fit();
  }
  disconnected() { this.#ro?.disconnect(); this.#ro = null; }

  #render() {
    const m = gridModel(this.#data);
    this.innerHTML = gridMarkup(m);
    if (!m.ok) { this.emit('sg-month-grid-invalid', { reason: m.reason }); return; }
    const t = this.querySelector('table');
    if (t) this.#ro?.observe(t);
    this.#fit();
    this.update();
  }

  /** Wider than its box: reachable by keyboard, and named when the table has a caption. */
  #fit() {
    const over = this.scrollWidth > this.clientWidth + 1;
    if (over) {
      if (!this.hasAttribute('tabindex')) this.setAttribute('tabindex', '0');
      const name = this.querySelector('table > caption')?.textContent.trim();
      if (name) { this.setAttribute('role', 'region'); this.setAttribute('aria-label', name); }
      this.dataset.scrolls = '';
    } else if ('scrolls' in this.dataset) {
      delete this.dataset.scrolls;
      this.removeAttribute('tabindex'); this.removeAttribute('role'); this.removeAttribute('aria-label');
    }
  }

  state() { return { rows: this.querySelectorAll('tbody tr').length, blanks: this.querySelectorAll('td.sg-mg-blank').length }; }
}

defineComponent('sg-month-grid', SgMonthGrid);
