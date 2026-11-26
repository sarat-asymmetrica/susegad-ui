// <sg-holdup>: full-screen presentation modal for a document.
//
//   <sg-holdup label="Show full screen">
//     <sg-slip>...</sg-slip>          <!-- any child: a card, a slip, a paragraph of figures -->
//   </sg-holdup>
//
// With JavaScript this adds a button after the child. The button opens a native <dialog> with showModal(), painted
// edge to edge, that holds the child. A tap anywhere (but on a link, button or field the child brings) or Escape
// closes it, and so do Enter and Space when focus is on the dialog; focus goes back to the button.
//
// The child is MOVED into the dialog and moved back, never cloned. A clone would repeat every id, lose what script
// had set on the child (a slip's data, a card's drawn canvas) and run its connected code twice. Moving keeps the very
// same element. Where the browser has Node.moveBefore() the move does not even disconnect it. A spacer as tall as the
// child marks its place, so the page behind does not jump; it is removed on close, and the markup, the attributes of
// the host and of the root, and the scroll position are what they were (holdup.check.mjs compares). No inline style is
// written on the host or the root: Chromium keeps an empty style="" on an element whose style object has been touched.
// The scroll lock is an attribute on the root that holdup.css turns into overflow: hidden.
//
// While open: the page scroll is locked, media in the child is paused (nothing here ever starts a sound), and the
// child is zoomed, if it needs it, so its smallest numeral is 24 px on screen. Without JavaScript nothing is built:
// no button, no dialog, and the child stays readable where it is.
//
// Attributes: label (the button's words), dialog-label (the dialog's name), register. Property: open (read only).
// Methods: show(), hide(). Events: sg-holdup-open, sg-holdup-close (bubbling).

import { SgElement, defineComponent } from '../../core/component.js';
import { labels, numeralScale, hasNumeral, dismissesOnClick, dismissesOnKey } from './holdup.core.js';

const move = (parent, node, before = null) => (parent.moveBefore ? parent.moveBefore(node, before) : parent.insertBefore(node, before));
const EDITABLE = '[contenteditable=""],[contenteditable="true"]';
const INTERACTIVE = 'a[href],button,input,select,textarea,summary,label,audio[controls],video[controls]';

export class SgHoldup extends SgElement {
  static observedAttributes = ['register', 'label', 'dialog-label'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #button = null; #dialog = null; #stage = null;
  #spacer = null; #held = null; #off = [];

  get open() { return !!this.#dialog?.open; }

  connected() {
    if (this.#button) return;
    // the child is whatever is inside when it opens; the button and the dialog are added after it
    const words = labels({ label: this.getAttribute('label'), dialogLabel: this.getAttribute('dialog-label') });
    const button = this.#button = document.createElement('button');
    button.type = 'button';
    button.className = 'sg-holdup-open';
    button.setAttribute('aria-haspopup', 'dialog');
    button.textContent = words.open;
    const dialog = this.#dialog = document.createElement('dialog');
    dialog.className = 'sg-holdup-dialog';
    dialog.tabIndex = -1;
    dialog.setAttribute('aria-label', words.dialog);
    const stage = this.#stage = document.createElement('div');
    stage.className = 'sg-holdup-stage';
    dialog.append(stage);
    this.append(button, dialog);

    const onOpen = () => this.show();
    const onClick = e => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const insideInteractive = !!t.closest(INTERACTIVE) && t !== dialog;
      if (dismissesOnClick({ tag: t.localName, insideInteractive, editable: !!t.closest(EDITABLE) })) this.hide();
    };
    const onKey = e => { if (dismissesOnKey({ key: e.key, onDialog: e.target === dialog, repeat: e.repeat, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey, shift: e.shiftKey })) { e.preventDefault(); this.hide(); } };
    const onClose = () => this.#restore();
    button.addEventListener('click', onOpen);
    dialog.addEventListener('click', onClick);
    dialog.addEventListener('keydown', onKey);
    dialog.addEventListener('close', onClose);
    this.#off.push(() => { button.removeEventListener('click', onOpen); dialog.removeEventListener('click', onClick); dialog.removeEventListener('keydown', onKey); dialog.removeEventListener('close', onClose); });
  }

  disconnected() {
    // taken out of the page while open: put the child back first, so it is not lost inside a dialog that leaves with us
    if (this.#held) { this.#dialog.close(); this.#restore(); }
  }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old === now || !this.#button) return;
    if (name === 'label') this.#button.textContent = labels({ label: now }).open;
    if (name === 'dialog-label') this.#dialog.setAttribute('aria-label', labels({ dialogLabel: now }).dialog);
  }

  /** Open it. The child moves in, the page stops scrolling, the dialog takes focus. */
  show() {
    const dialog = this.#dialog;
    if (!dialog || dialog.open || !this.isConnected) return;
    const content = [...this.childNodes].filter(n => n !== this.#button && n !== this.#dialog);
    this.#held = { content };
    // a spacer as tall as the child keeps its place, so the page behind does not jump
    const was = this.getBoundingClientRect().height;
    const spacer = this.#spacer = document.createElement('div');
    spacer.className = 'sg-holdup-spacer';
    spacer.setAttribute('aria-hidden', 'true');
    this.insertBefore(spacer, content[0] ?? this.#button);
    for (const n of content) move(this.#stage, n);
    spacer.style.blockSize = `${Math.max(0, was - this.getBoundingClientRect().height + spacer.getBoundingClientRect().height)}px`;
    for (const m of this.#stage.querySelectorAll('audio,video')) m.pause();
    dialog.showModal();
    document.documentElement.setAttribute('data-sg-holdup-open', '');
    this.#zoom();
    dialog.focus({ preventScroll: true });
    this.emit('sg-holdup-open');
  }

  /** Close it. The browser returns focus to the button; restore() does the rest. */
  hide() { if (this.#dialog?.open) this.#dialog.close(); }

  /** Zoom the stage so the smallest numeral on screen is 24 px. Measured with the dialog open, at zoom 1. */
  #zoom() {
    const stage = this.#stage;
    stage.removeAttribute('style');
    let smallest = Infinity;
    const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    for (let t; (t = walker.nextNode());) {
      const el = t.parentElement;
      if (!el || !hasNumeral(t.textContent)) continue;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || r.width < 2 || r.height < 2) continue; // spoken-only text
      smallest = Math.min(smallest, parseFloat(cs.fontSize));
    }
    const k = numeralScale(smallest);
    if (k > 1) stage.setAttribute('style', `zoom: ${k}`);
  }

  #restore() {
    const h = this.#held;
    if (!h) return;
    this.#held = null;
    const spacer = this.#spacer;
    this.#spacer = null;
    if (spacer?.parentNode) {
      for (const n of h.content) move(this, n, spacer);
      spacer.remove();
    }
    this.#stage.removeAttribute('style');
    document.documentElement.removeAttribute('data-sg-holdup-open');
    // the platform returns focus to the opener; where it does not (it has been seen to drop it), do it here
    const back = this.#button;
    if (back?.isConnected && document.activeElement !== back) back.focus({ preventScroll: true });
    this.emit('sg-holdup-close');
  }
}

defineComponent('sg-holdup', SgHoldup);
