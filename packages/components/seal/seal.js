// <sg-seal>: a date-stamp ring that marks a sealed document. Pure SVG drawn by
// seal.core.js, inline, with role="img" and the facts as its accessible name.
// Still in every register: nothing moves, reduced motion or not.
//
//   <sg-seal name="Casa Exemplo" date="2026-12-02" number="0042" hash="a1b2c3d4e5f60718"></sg-seal>
//
// Attributes: name, date (ISO), number, hash (hex; the first 8 characters show), seed, register.
// Methods: icon({ size, maskable }) returns an SVG string of the same seal as a square picture (transparent corners, or solid cream).

import { SgElement, defineComponent } from '../../core/component.js';
import { sealSvg, toIcon } from './seal.core.js';

let count = 0;
const FIELDS = ['name', 'date', 'number', 'hash'];

export class SgSeal extends SgElement {
  static observedAttributes = ['register', ...FIELDS, 'seed', 'forbid'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #uid = `sgs${++count}`;
  #drawn = '';

  get fields() { return Object.fromEntries(FIELDS.map(k => [k, this.getAttribute(k)])); }

  /** Draw the seal in a register. The skins call this; so does the first paint, in quiet, before any skin has loaded. */
  draw(register = 'quiet') {
    const key = `${register}|${FIELDS.map(k => this.getAttribute(k)).join('|')}|${this.getAttribute('seed')}|${this.getAttribute('forbid')}`;
    if (key === this.#drawn) return;
    this.#drawn = key;
    try {
      this.innerHTML = sealSvg(this.fields, {
        register,
        seed: this.getAttribute('seed') ?? undefined,
        forbid: this.getAttribute('forbid') ?? undefined,
        ink: 'var(--sg-seal-ink, #A3482C)',
        idPrefix: this.#uid,
      });
      this.removeAttribute('data-invalid');
    } catch (err) {
      this.replaceChildren();
      this.setAttribute('data-invalid', '');
      console.warn(`sg-seal: not drawn. ${err.message}`);
    }
  }

  /** The same seal as a square picture: an SVG string at `size` px; `maskable` fills the square and keeps the ring in the safe circle. */
  icon({ size = 512, maskable = false } = {}) {
    return toIcon({ ...this.fields, size, maskable, seed: this.getAttribute('seed') ?? undefined });
  }

  connected() { this.draw('quiet'); }

  state() { return { register: this.register }; }
}

defineComponent('sg-seal', SgSeal);
