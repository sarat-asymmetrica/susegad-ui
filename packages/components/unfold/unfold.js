// <sg-unfold>: a hand-drawn carousel pop-up book hosting live Susegad scenes.
// Lineage: after Dakshi Goel's `unfold` (https://github.com/Dksie09/unfold, MIT License).
//
// Authored as semantic light-DOM <section data-spread> children with real headings,
// captions, and optional close-up content:
//
//   <sg-unfold open layout="corner" register="warm">
//     <section data-spread data-scene="taverna" data-title="The Taverna" data-spot="Bar notes">
//       <h3>The Taverna</h3>
//       <p>Rain sweeps down the cobblestone alley while bottles catch the warm bulb.</p>
//       <div data-spot-content>...interactive or reading content in the close-up dialog...</div>
//     </section>
//   </sg-unfold>
//
// In warm and playful with WebGL and motion allowed, renders an interactive 3D
// carousel pop-up book (fanning walls, diagonally creased self-folding floor,
// ink-to-wash shader, live <sg-scene> texture on the active spread).
// In quiet, under prefers-reduced-motion, or without WebGL/JS, renders a crisp
// accessible chapter-card book with each scene's still and full keyboard navigation.

import { SgElement, defineComponent } from '../../core/component.js';
import { announce } from '../../core/announce.js';
import { clampSpread, handleKey, normalizeSpreads } from './unfold.core.js';

let uid = 0;

export class SgUnfold extends SgElement {
  static observedAttributes = ['register', 'open', 'spread', 'layout', 'label'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #id = `sguf-${++uid}`;
  #open = false;
  #index = 0;
  #spreads = [];
  #sections = [];
  #stage = null;
  #nav = null;
  #status = null;
  #dialog = null;
  #dialogTitle = null;
  #dialogBody = null;
  #btnPrev = null;
  #btnNext = null;
  #btnToggle = null;
  #btnSpot = null;
  #built = false;

  get open() { return this.#open; }
  set open(v) {
    const on = Boolean(v);
    if (on === this.#open) return;
    this.#open = on;
    if (on) this.setAttribute('open', '');
    else this.removeAttribute('open');
    this.#sync();
  }

  get spread() { return this.#index; }
  set spread(v) {
    const next = clampSpread(v, this.#spreads.length);
    if (next === this.#index) return;
    this.#index = next;
    this.setAttribute('spread', String(next));
    this.#sync();
  }

  get spreads() { return this.#spreads; }
  get stageEl() { return this.#stage; }

  connected() {
    this.#open = this.hasAttribute('open');
    if (!this.#built) this.#build();
    this.#index = clampSpread(this.getAttribute('spread') ?? 0, this.#spreads.length);
    this.#sync();
  }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old === now || !this.#built) return;
    if (name === 'open') this.#open = this.hasAttribute('open');
    else if (name === 'spread') this.#index = clampSpread(now ?? 0, this.#spreads.length);
    this.#sync();
  }

  #build() {
    this.#built = true;
    this.#sections = [...this.querySelectorAll(':scope > section[data-spread], :scope > [data-spread]')];
    this.#spreads = normalizeSpreads(this.#sections.map((sec, i) => ({
      id: sec.id || `${this.#id}-s${i + 1}`,
      title: sec.dataset.title || sec.querySelector('h2, h3, h4')?.textContent || `Spread ${i + 1}`,
      caption: sec.dataset.caption || sec.querySelector('p')?.textContent || '',
      scene: sec.dataset.scene || '',
      floor: sec.dataset.floor || '',
      cutout: sec.dataset.cutout || '',
      spotLabel: sec.dataset.spot || 'Read closer',
      hasSpot: Boolean(sec.querySelector('[data-spot-content]') || sec.dataset.spot),
    })));

    this.setAttribute('role', 'region');
    if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', this.getAttribute('label') || 'Pop-up book');

    // Stage container (hosts either the 3D WebGL pop-up canvas or the accessible flat deck)
    const stage = document.createElement('div');
    stage.className = 'sg-unfold-stage';
    stage.tabIndex = 0;
    stage.setAttribute('aria-roledescription', 'pop-up book');
    stage.addEventListener('keydown', e => {
      const next = handleKey(e.key, {
        index: this.#index,
        count: this.#spreads.length,
        open: this.#open,
        closeup: Boolean(this.#dialog?.open),
      });
      if (!next) return;
      e.preventDefault();
      if (!next.closeup && this.#dialog?.open) this.#dialog.close();
      this.#applyState(next.index, next.open, true);
    });
    this.#stage = stage;

    // Flat deck (authored sections sit here: visible in quiet/reduced/no-WebGL, SR-readable always)
    const deck = document.createElement('div');
    deck.className = 'sg-unfold-deck';
    for (const [i, sec] of this.#sections.entries()) {
      sec.classList.add('sg-unfold-panel');
      sec.dataset.index = String(i);
      const sp = this.#spreads[i];
      if (sp?.scene && !sec.querySelector('.sg-unfold-poster')) {
        const fig = document.createElement('figure');
        fig.className = 'sg-unfold-poster';
        const img = document.createElement('img');
        img.alt = '';
        img.decoding = 'async';
        img.dataset.scene = sp.scene;
        if (sec.dataset.poster) img.dataset.poster = sec.dataset.poster;
        if (sec.dataset.posterDark) img.dataset.posterDark = sec.dataset.posterDark;
        img.addEventListener('error', () => { fig.hidden = true; });
        img.addEventListener('load', () => { fig.hidden = false; });
        fig.append(img);
        sec.prepend(fig);
      }
      deck.append(sec);
    }
    stage.append(deck);
    this.syncPosters();

    // Controls bar (native buttons, keyboard accessible)
    const nav = document.createElement('div');
    nav.className = 'sg-unfold-controls';
    const mkBtn = (cls, text, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.textContent = text;
      b.addEventListener('click', onClick);
      return b;
    };
    this.#btnToggle = mkBtn('sg-unfold-btn sg-unfold-toggle', 'Open book', () => this.#applyState(this.#index, !this.#open, true));
    this.#btnPrev = mkBtn('sg-unfold-btn sg-unfold-prev', 'Previous spread', () => {
      if (!this.#open) return this.#applyState(0, true, true);
      if (this.#index === 0) return this.#applyState(0, false, true);
      this.#applyState(this.#index - 1, true, true);
    });
    this.#status = document.createElement('span');
    this.#status.className = 'sg-unfold-status';
    this.#status.setAttribute('aria-live', 'polite');
    this.#btnNext = mkBtn('sg-unfold-btn sg-unfold-next', 'Next spread', () => {
      if (!this.#open) return this.#applyState(0, true, true);
      this.#applyState(Math.min(this.#spreads.length - 1, this.#index + 1), true, true);
    });
    this.#btnSpot = mkBtn('sg-unfold-btn sg-unfold-spot', 'Read closer', () => this.openCloseup());
    nav.append(this.#btnToggle, this.#btnPrev, this.#status, this.#btnNext, this.#btnSpot);
    this.#nav = nav;

    // Native <dialog> for close-up notes / interactive spot
    const dlg = document.createElement('dialog');
    dlg.className = 'sg-unfold-dialog';
    const head = document.createElement('div');
    head.className = 'sg-unfold-dialog-head';
    const title = document.createElement('h3');
    title.className = 'sg-unfold-dialog-title';
    const closeBtn = mkBtn('sg-unfold-btn sg-unfold-close', 'Close', () => dlg.close());
    head.append(title, closeBtn);
    const body = document.createElement('div');
    body.className = 'sg-unfold-dialog-body';
    dlg.append(head, body);
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => this.#sync());
    this.#dialog = dlg;
    this.#dialogTitle = title;
    this.#dialogBody = body;

    this.append(stage, nav, dlg);
  }

  #applyState(index, open, announceChange = false) {
    const nextIdx = clampSpread(index, this.#spreads.length);
    const changed = nextIdx !== this.#index || open !== this.#open;
    this.#index = nextIdx;
    this.#open = open;
    if (open) this.setAttribute('open', '');
    else this.removeAttribute('open');
    this.setAttribute('spread', String(nextIdx));
    this.#sync();
    if (changed) {
      const cur = this.#spreads[nextIdx];
      this.emit('sg-unfold-change', { index: nextIdx, open, spread: cur });
      if (announceChange && cur) {
        announce(open ? `${cur.title}, spread ${nextIdx + 1} of ${this.#spreads.length}` : 'Book closed', { from: this });
      }
    }
  }

  /** Step to the previous or next spread (called by skins on swipe/click). */
  step(delta) {
    if (!this.#open && delta > 0) return this.#applyState(0, true, true);
    if (this.#open && this.#index === 0 && delta < 0) return this.#applyState(0, false, true);
    this.#applyState(this.#index + delta, true, true);
  }

  /** Open the native close-up dialog for the current spread's interactive spot. */
  openCloseup() {
    const cur = this.#spreads[this.#index];
    const sec = this.#sections[this.#index];
    if (!cur || !sec || !this.#dialog) return;
    this.#dialogTitle.textContent = cur.title;
    this.#dialogBody.replaceChildren();
    const spot = sec.querySelector('[data-spot-content]');
    if (spot) {
      this.#dialogBody.append(spot.cloneNode(true));
      this.#dialogBody.querySelector('[data-spot-content]')?.removeAttribute('hidden');
    } else {
      const p = document.createElement('p');
      p.textContent = cur.caption || cur.title;
      this.#dialogBody.append(p);
    }
    if (typeof this.#dialog.showModal === 'function') this.#dialog.showModal();
    else this.#dialog.setAttribute('open', '');
    this.#sync();
  }

  /** Keep framed fallback poster thumbnails synced with the active light/dark theme. */
  syncPosters() {
    const dark = document.documentElement?.dataset?.theme === 'dark'
      || (typeof getComputedStyle === 'function' && getComputedStyle(this).colorScheme === 'dark');
    for (const img of this.querySelectorAll('.sg-unfold-poster img[data-scene]')) {
      const safe = String(img.dataset.scene || '').replace(/[^a-z0-9-]/gi, '');
      if (!safe) continue;
      const custom = dark ? (img.dataset.posterDark || img.dataset.poster) : img.dataset.poster;
      const nextSrc = custom || posterDataUri(safe, dark);
      if (img.getAttribute('src') !== nextSrc) img.src = nextSrc;
    }
  }

  #sync() {
    if (!this.#built) return;
    const cur = this.#spreads[this.#index];
    this.dataset.open = this.#open ? 'true' : 'false';
    this.dataset.spread = String(this.#index);
    this.syncPosters();
    for (const [i, sec] of this.#sections.entries()) {
      const active = this.#open && i === this.#index;
      sec.dataset.active = active ? 'true' : 'false';
      sec.hidden = !active && (this.#open || i !== 0);
    }
    if (this.#btnToggle) this.#btnToggle.textContent = this.#open ? 'Close book' : 'Open book';
    if (this.#btnPrev) this.#btnPrev.disabled = !this.#open;
    if (this.#btnNext) this.#btnNext.disabled = this.#open && this.#index >= this.#spreads.length - 1;
    if (this.#btnSpot) {
      this.#btnSpot.hidden = !this.#open || !cur;
      if (cur) this.#btnSpot.textContent = cur.spotLabel;
    }
    if (this.#status) {
      this.#status.textContent = this.#open && cur
        ? `${cur.title} (${this.#index + 1} / ${this.#spreads.length})`
        : `Closed cover (${this.#spreads.length} spreads)`;
    }
    this.update();
  }

  state() {
    return {
      register: this.register,
      open: this.#open,
      index: this.#index,
      closeup: Boolean(this.#dialog?.open),
      layout: this.getAttribute('layout') === 'spread' ? 'spread' : 'corner',
      spreads: this.#spreads,
      stageEl: this.#stage,
    };
  }
}

function posterDataUri(scene, dark) {
  const pal = {
    taverna: dark ? ['#1b2333', '#2e221b', '#d99b4e', '#4d6143'] : ['#dbe1dc', '#5b3a24', '#c98838', '#4e6b48'],
    posta: dark ? ['#231e2c', '#3d241c', '#d8553b', '#e2b25c'] : ['#f1e7d2', '#7a4a2b', '#c63d2d', '#d8a642'],
    khazan: dark ? ['#18233a', '#1e3647', '#eab664', '#5b3629'] : ['#d5e0df', '#567880', '#e5b258', '#8d4c36'],
    mosaico: dark ? ['#1f2536', '#2c3d57', '#d29c46', '#9a4d3a'] : ['#f0e5cd', '#334d76', '#d49d3e', '#b3563a'],
  }[scene] || (dark ? ['#1c2233', '#2c3648', '#d49b4e', '#557054'] : ['#efe6d3', '#526878', '#c67e3b', '#5d7c52']);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="${pal[0]}"/><rect y="116" width="320" height="84" fill="${pal[1]}" opacity="0.88"/><circle cx="234" cy="68" r="24" fill="${pal[2]}" opacity="0.85"/><path d="M0 124 Q90 98 180 118 T320 112 L320 200 L0 200 Z" fill="${pal[3]}" opacity="0.72"/><rect x="8" y="8" width="304" height="184" fill="none" stroke="${pal[2]}" stroke-opacity="0.35" stroke-width="1.5"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

defineComponent('sg-unfold', SgUnfold);
