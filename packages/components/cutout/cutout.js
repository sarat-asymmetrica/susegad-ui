// <sg-cutout>: die-cut paper pop-up wrapper for transparent PNG/WebP/SVG silhouettes.
// Adds a 16-direction handmade cotton-paper margin, layered cardstock pulp bevel,
// dynamic directional cast shadow, glued hinge flap with scored crease, and pop-up lift.

import { SgElement, defineComponent } from '../../core/component.js';
import { cutoutFilter, hingeTransform, shadowProjection } from './cutout.core.js';

export class SgCutout extends SgElement {
  static observedAttributes = ['register', 'margin', 'edge', 'folded', 'foldable', 'reveal', 'revealed'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #built = false;
  #stage = null;
  #card = null;
  #shadow = null;
  #flap = null;
  #toggle = null;
  #folded = false;
  #revealed = true;
  #tilt = { x: 0, y: 0 };

  get folded() { return this.#folded; }
  set folded(v) {
    const on = Boolean(v);
    if (on === this.#folded) return;
    this.#folded = on;
    delete this.dataset.tilting;
    if (on) this.setAttribute('folded', '');
    else this.removeAttribute('folded');
    this.#sync();
  }

  get stageEl() { return this.#stage; }

  setTilt(x, y, { immediate = false } = {}) {
    this.#tilt = { x, y };
    if (immediate) this.dataset.tilting = 'true';
    else delete this.dataset.tilting;
    this.#sync();
  }

  sync() {
    this.#sync();
  }

  connected() {
    if (!this.#built) this.#build();
    this.#folded = this.hasAttribute('folded');
    const inkMode = this.getAttribute('reveal') === 'ink';
    this.#revealed = !inkMode || this.hasAttribute('revealed') || this.register === 'quiet' || this.motion === 'still';
    this.#sync();
  }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old === now || !this.#built) return;
    if (name === 'folded') this.#folded = this.hasAttribute('folded');
    if (name === 'revealed') this.#revealed = this.hasAttribute('revealed');
    this.#sync();
  }

  #build() {
    this.#built = true;
    const media = this.querySelector('img, svg');
    if (!media) return;

    const stage = document.createElement('div');
    stage.className = 'sg-cutout-stage';

    const card = document.createElement('div');
    card.className = 'sg-cutout-card';
    media.parentNode.insertBefore(stage, media);
    card.append(media);

    const shadow = document.createElement('div');
    shadow.className = 'sg-cutout-hinge-shadow';
    shadow.setAttribute('aria-hidden', 'true');

    const flap = document.createElement('div');
    flap.className = 'sg-cutout-flap';
    flap.setAttribute('aria-hidden', 'true');
    const crease = document.createElement('span');
    crease.className = 'sg-cutout-flap-crease';
    flap.append(crease);

    stage.append(shadow, flap, card);
    this.#stage = stage;
    this.#card = card;
    this.#shadow = shadow;
    this.#flap = flap;

    if (this.hasAttribute('foldable')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sg-cutout-toggle';
      btn.addEventListener('click', () => {
        delete this.dataset.tilting;
        this.folded = !this.#folded;
        if (!this.#folded) this.#revealed = true;
        this.emit('sg-cutout-toggle', { folded: this.#folded });
      });
      this.append(btn);
      this.#toggle = btn;
    }
  }

  #sync() {
    if (!this.#built || !this.#card) return;
    const reg = this.register;
    const still = this.motion === 'still' || reg === 'quiet';
    const lift = still ? 1 : (this.#folded ? 0 : 1);
    const reveal = still || this.#revealed ? 1 : 0;
    const rootTheme = document.documentElement.dataset.theme;
    const dark = rootTheme === 'dark' || (!rootTheme && Boolean(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches));
    const margin = reg === 'quiet' ? 0 : Number(this.getAttribute('margin') ?? 5);
    const edge = reg === 'quiet' ? 0 : Number(this.getAttribute('edge') ?? 2);
    const tiltX = still || this.#folded ? 0 : this.#tilt.x;
    const tiltY = still || this.#folded ? 0 : this.#tilt.y;

    this.dataset.folded = String(this.#folded);
    this.dataset.mode = still ? 'flat' : 'popup';

    this.#card.style.filter = cutoutFilter({ margin, edge, lift, reveal, dark, tiltX, tiltY });
    this.#card.style.transform = still
      ? 'none'
      : hingeTransform({ lift, tiltX, tiltY });

    const proj = shadowProjection({ lift, tiltX, tiltY });
    if (this.#shadow) {
      this.#shadow.style.opacity = still ? '0' : String(proj.opacity);
      this.#shadow.style.transform = `translateX(${proj.shiftX}px) scaleX(${proj.scaleX}) scaleY(${proj.scaleY})`;
    }
    if (this.#flap) {
      this.#flap.hidden = still;
      this.#flap.style.setProperty('--sg-crease-opacity', String(proj.creaseOpacity));
    }
    if (this.#toggle) {
      this.#toggle.hidden = reg === 'quiet';
      this.#toggle.setAttribute('aria-pressed', String(!this.#folded));
      this.#toggle.textContent = this.#folded ? 'Pop up cutout' : 'Fold cutout flat';
    }
  }

  state() {
    return {
      register: this.register,
      motion: this.motion,
      folded: this.#folded,
      stageEl: this.#stage,
    };
  }
}

defineComponent('sg-cutout', SgCutout);
