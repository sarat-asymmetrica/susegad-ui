// <sg-thumb-dock>: up to two primary actions kept at the thumb on a phone while the page scrolls.
//
//   <main> … the page …
//     <sg-thumb-dock label="Booking">
//       <button type="button" data-tone="accent">Request these dates</button>
//       <button type="button">Ask a question</button>
//     </sg-thumb-dock>
//   </main>
//
// Attributes: label (names the group for assistive technology), register.
// Put it last in the page, where the buttons should sit in the flow.
// On a phone-width screen (under 640 px) with script running it is docked: fixed to the bottom of the screen, its padding
// `calc(var(--sg-dock-offset, 0px) + env(safe-area-inset-bottom, 0px))` so it clears the consumer's bottom bar (the consumer
// sets --sg-dock-offset to that bar's height) and the home indicator. A spacer of its own height stays in the flow where the
// dock was put, so the last content is never covered. While docked it also sets --sg-dock-reserve on the root to those pixels, for
// the page's scroll-padding-block-end, so a focused field stops above the dock. On a wide screen, or with JavaScript off, it is simply part of the page.
// While the on-screen keyboard is up (read from visualViewport) it hides, and comes back when the keyboard has gone; it never
// rides above the keyboard, because iOS 26 can report a wrong visualViewport.offsetTop after the keyboard closes.
// Up to two buttons: a third is hidden and the console says so once.
// Nothing moves except a press: no transition, no animation, in any register.

import { SgElement, defineComponent } from '../../core/component.js';
import { dockState, slots } from './thumb-dock.core.js';

export class SgThumbDock extends SgElement {
  static observedAttributes = ['register', 'label'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #spacer = null; #ro = null; #mo = null; #raf = 0; #late = 0; #warned = false;
  #state = { mode: 'flow', keyboard: false, hidden: false, reserve: 0 };
  #off = [];

  /** 'dock' or 'flow'. */
  get mode() { return this.#state.mode; }
  /** True while docked and the on-screen keyboard is up, so the bar is hidden. */
  get hiddenByKeyboard() { return this.#state.hidden; }
  /** The pixels the page keeps for the bar. */
  get reserved() { return this.#state.reserve; }

  connected() {
    this.#aria();
    const on = (target, type, fn, opts) => { if (!target?.addEventListener) return; target.addEventListener(type, fn, opts); this.#off.push(() => target.removeEventListener(type, fn, opts)); };
    const queue = () => this.#queue();
    const settleLater = () => { clearTimeout(this.#late); this.#late = setTimeout(queue, 350); }; // a keyboard that closes after a field loses focus
    on(window, 'resize', queue, { passive: true });
    on(window.visualViewport, 'resize', queue);
    on(window.visualViewport, 'scroll', queue);
    on(navigator.virtualKeyboard, 'geometrychange', queue); // Chromium, and only when the page has opted in to overlaysContent; never switched on here
    on(document, 'focusin', settleLater);
    on(document, 'focusout', settleLater);
    if (typeof ResizeObserver !== 'undefined') { this.#ro = new ResizeObserver(queue); this.#ro.observe(this, { box: 'border-box' }); } // border-box: a change in the padding (the safe-area inset) is a change in the bar's height
    if (typeof MutationObserver !== 'undefined') { this.#mo = new MutationObserver(queue); this.#mo.observe(this, { childList: true }); }
    document.fonts?.ready.then(() => this.isConnected && queue());
    this.#sync();
  }
  disconnected() {
    this.#off.splice(0).forEach(f => f());
    this.#ro?.disconnect(); this.#ro = null; this.#mo?.disconnect(); this.#mo = null;
    cancelAnimationFrame(this.#raf); clearTimeout(this.#late);
    this.#spacer?.remove(); this.#spacer = null;
    document.documentElement.style.removeProperty('--sg-dock-reserve');
  }
  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old !== now && name === 'label' && this.isConnected) this.#aria();
  }

  #aria() {
    const label = this.getAttribute('label');
    if (label) { this.setAttribute('role', 'group'); this.setAttribute('aria-label', label); }
    else if (this.getAttribute('role') === 'group') { this.removeAttribute('role'); this.removeAttribute('aria-label'); }
  }

  #queue() { cancelAnimationFrame(this.#raf); this.#raf = requestAnimationFrame(() => this.#sync()); }

  #sync() {
    if (!this.isConnected) return;
    const vv = window.visualViewport;
    const read = height => dockState({
      viewport: document.documentElement.clientWidth, layout: window.innerHeight, visual: vv?.height, scale: vv?.scale ?? 1,
      virtual: navigator.virtualKeyboard?.boundingRect?.height ?? 0, was: this.#state.keyboard, height,
    });
    // the mode first, so the bar has its docked box before it is measured
    const first = read(0);
    this.dataset.mode = first.mode;
    this.toggleAttribute('data-keyboard', first.keyboard);
    const next = read(first.mode === 'dock' ? this.getBoundingClientRect().height : 0);
    this.#state = next;
    this.#space(next.reserve);

    const { refused } = slots(this.children.length);
    if (refused && !this.#warned) { this.#warned = true; console.warn(`sg-thumb-dock: it holds up to two buttons. ${refused} more ${refused === 1 ? 'is' : 'are'} hidden.`); }
    this.dataset.ready = '';
    this.update();
  }

  /** The spacer keeps the dock's height in the flow where the dock was put. Nothing at all when it is not docked. */
  #space(px) {
    // the same pixels on the root, for the page's scroll-padding-block-end (a focused field stops above the dock)
    if (px) document.documentElement.style.setProperty('--sg-dock-reserve', `${px}px`); else document.documentElement.style.removeProperty('--sg-dock-reserve');
    if (!px) { this.#spacer?.remove(); this.#spacer = null; return; }
    if (!this.#spacer) { this.#spacer = Object.assign(document.createElement('div'), { className: 'sg-td-spacer' }); this.#spacer.setAttribute('aria-hidden', 'true'); }
    if (this.#spacer.nextSibling !== this) this.before(this.#spacer);
    this.#spacer.style.blockSize = `${px}px`;
  }

  state() { return { mode: this.#state.mode, keyboard: this.#state.keyboard }; }
}

defineComponent('sg-thumb-dock', SgThumbDock);
