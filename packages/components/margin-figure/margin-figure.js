// <sg-margin-figure>: one small drawing beside one line of text, standing in the page's margin.
//
//   <p id="opening">We keep the kettle on until ten.</p>
//   <sg-margin-figure for="opening" src="teapot.svg" alt="">
//     <span slot="line">Tea is always on.</span>
//   </sg-margin-figure>
//
// Attributes: src, alt, for (the id of the block it stands beside), absent (boolean), register.
// Wide screens: the figure stands in the margin, level with the top of the block named by `for`, one gap clear of
// its edge. It is taken out of the flow there, so it never moves the text. When there is no room beside the block
// (a phone, a narrow window) or no block to stand beside, it is a strip in the flow, where you put it. It never overlays content.
// `absent` renders nothing at all: display none, no box, no reserved space.
// A page holds one (W3): a second instance renders nothing and logs one console warning; the first stays.
// The image is decorative (alt="" and aria-hidden) unless `alt` names it. There is no motion in any register,
// and no blend mode anywhere: supply artwork with a real alpha channel.
// Without script the line stays readable as a strip; the picture needs script, and it is decoration.

import { SgElement, defineComponent } from '../../core/component.js';
import { DEFAULTS, placement, offsets, newSlot, release, standing, warned, imageModel } from './margin-figure.core.js';

const slot = newSlot(); // the page's one

export class SgMarginFigure extends SgElement {
  static observedAttributes = ['register', 'src', 'alt', 'for', 'absent'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #ro = null; #raf = 0; #state = 'strip'; #img = null;

  /** 'left' or 'right' (in the margin), 'strip', 'absent' or 'refused'. */
  get placement() { return this.#state; }

  connected() {
    this.style.setProperty('--sg-mf-column', `${DEFAULTS.column}px`);
    this.#sync();
    if (typeof ResizeObserver !== 'undefined') {
      this.#ro = new ResizeObserver(() => { cancelAnimationFrame(this.#raf); this.#raf = requestAnimationFrame(() => this.#sync()); });
      this.#ro.observe(document.documentElement);
    }
    document.fonts?.ready.then(() => this.isConnected && this.#sync());
  }
  disconnected() {
    this.#ro?.disconnect(); this.#ro = null; cancelAnimationFrame(this.#raf);
    release(slot, this);
  }
  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old !== now && this.isConnected && name !== 'register') this.#sync();
  }

  #target() { const id = this.getAttribute('for'); return id ? this.getRootNode().getElementById?.(id) ?? null : null; }

  #setState(s) { this.#state = s; this.dataset.state = s; }

  #sync() {
    const first = !warned(slot, this);
    const what = standing({ absent: this.hasAttribute('absent'), slot, self: this });
    if (what !== 'show') {
      release(slot, this); // an absent instance holds nothing; a refused one never held
      this.#img?.remove(); this.#img = null;
      this.#setState(what);
      if (what === 'refused' && first) console.warn('sg-margin-figure: a page holds one. This second one renders nothing; the first stays.');
      return;
    }
    // the picture
    const m = imageModel({ src: this.getAttribute('src'), alt: this.getAttribute('alt') });
    if (!m.src) { this.#img?.remove(); this.#img = null; }
    else {
      const img = this.#img ??= Object.assign(document.createElement('img'), { className: 'sg-mf-img', decoding: 'async' });
      if (img.getAttribute('src') !== m.src) img.setAttribute('src', m.src);
      img.setAttribute('alt', m.alt);
      if (m.hidden) img.setAttribute('aria-hidden', 'true'); else img.removeAttribute('aria-hidden');
      if (img.parentNode !== this) this.prepend(img);
    }
    this.querySelector(':scope > [slot="line"]')?.classList.add('sg-mf-line');

    // where it stands: measure the block with the figure in the flow, decide, then measure again once it has left it
    this.style.removeProperty('--sg-mf-top'); this.style.removeProperty('--sg-mf-left');
    this.#setState('strip');
    const block = this.#target();
    const read = () => { const r = block.getBoundingClientRect(); return { top: r.top, left: r.left, right: r.right }; };
    const side = block ? placement({ viewport: document.documentElement.clientWidth, target: read(), dir: getComputedStyle(block).direction }) : 'strip';
    if (side !== 'strip') {
      this.#setState(side);
      this.style.setProperty('--sg-mf-top', '0px'); this.style.setProperty('--sg-mf-left', '0px');
      const origin = this.getBoundingClientRect(); // the containing block's corner: the figure sits at 0, 0 in it
      const o = offsets({ side, target: read(), container: { top: origin.top, left: origin.left } });
      this.style.setProperty('--sg-mf-top', `${o.top}px`); this.style.setProperty('--sg-mf-left', `${o.left}px`);
    }
    this.dataset.ready = '';
    this.update();
  }

  state() { return { placement: this.#state }; }
}

defineComponent('sg-margin-figure', SgMarginFigure);
