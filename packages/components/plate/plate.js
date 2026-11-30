// <sg-plate>: living photo/artwork plate with archival rag-paper mount,
// seeded deckled contour, debossed plate-mark, copperplate ink-to-wash reveal,
// and scene-over-photo atmosphere overlays (rain, steam, sunbeam).
//
// Authored around a semantic <img> (optionally inside a <figure> with <figcaption>):
//
//   <sg-plate register="warm" grade="paper" deckle reveal="ink" atmosphere="sunbeam">
//     <figure>
//       <img src="verandah.jpg" alt="Afternoon light on lime-washed verandah pillars">
//       <figcaption>Fontainhas verandah, late October.</figcaption>
//     </figure>
//   </sg-plate>

import { SgElement, defineComponent } from '../../core/component.js';
import {
  resolveAtmosphere,
  plateFilter,
  plateTintBackground,
  decklePolygon,
} from './plate.core.js';

export class SgPlate extends SgElement {
  static observedAttributes = [
    'register',
    'grade',
    'deckle',
    'reveal',
    'atmosphere',
    'seed',
    'revealed',
    'manual',
  ];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #built = false;
  #mount = null;
  #sheet = null;
  #frame = null;
  #img = null;
  #tint = null;
  #hatch = null;
  #grain = null;
  #toggle = null;
  #revealed = true;
  #io = null;

  get revealed() { return this.#revealed; }
  set revealed(v) {
    const on = Boolean(v);
    this.#io?.disconnect();
    this.#io = null;
    if (on === this.#revealed) return;
    this.#revealed = on;
    if (on) this.setAttribute('revealed', '');
    else this.removeAttribute('revealed');
    this.#sync();
  }

  get frameEl() { return this.#frame; }
  get sheetEl() { return this.#sheet; }
  get mountEl() { return this.#mount; }

  connected() {
    if (!this.#built) this.#build();
    const inkMode = this.getAttribute('reveal') === 'ink';
    this.#revealed = !inkMode || this.hasAttribute('revealed') || this.register === 'quiet' || this.motion === 'still';
    this.#sync();
    if (inkMode && !this.#revealed && !this.hasAttribute('manual') && typeof IntersectionObserver === 'function') {
      this.#io?.disconnect();
      this.#io = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) {
          this.#revealed = true;
          this.setAttribute('revealed', '');
          this.#sync();
          this.#io?.disconnect();
          this.#io = null;
        }
      }, { threshold: 0.35 });
      this.#io.observe(this);
    }
  }

  disconnected() {
    this.#io?.disconnect();
    this.#io = null;
  }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old === now || !this.#built) return;
    if (name === 'revealed') this.#revealed = this.hasAttribute('revealed');
    this.#sync();
  }

  #build() {
    this.#built = true;
    const img = this.querySelector('img');
    this.#img = img;
    if (!img) return;

    const mount = document.createElement('div');
    mount.className = 'sg-plate-mount';

    const sheet = document.createElement('div');
    sheet.className = 'sg-plate-sheet';

    const frame = document.createElement('div');
    frame.className = 'sg-plate-frame';

    img.parentNode.insertBefore(mount, img);
    mount.append(sheet);
    sheet.append(frame);
    frame.append(img);

    const tint = document.createElement('span');
    tint.className = 'sg-plate-tint';
    tint.setAttribute('aria-hidden', 'true');

    const hatch = document.createElement('span');
    hatch.className = 'sg-plate-hatch';
    hatch.setAttribute('aria-hidden', 'true');

    const grain = document.createElement('span');
    grain.className = 'sg-plate-grain';
    grain.setAttribute('aria-hidden', 'true');

    frame.append(tint, hatch, grain);

    this.#mount = mount;
    this.#sheet = sheet;
    this.#frame = frame;
    this.#tint = tint;
    this.#hatch = hatch;
    this.#grain = grain;

    if (this.getAttribute('reveal') === 'ink') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sg-plate-toggle';
      btn.addEventListener('click', () => {
        this.revealed = !this.#revealed;
        this.emit('sg-plate-reveal', { revealed: this.#revealed });
      });
      this.append(btn);
      this.#toggle = btn;
    }

    this.addEventListener('sg-skin', () => this.#sync());
  }

  #sync() {
    if (!this.#built || !this.#frame || !this.#img) return;
    const reg = this.register;
    const quiet = reg === 'quiet';
    const grade = quiet ? 'raw' : (this.getAttribute('grade') || 'paper');
    const isRevealed = quiet || this.motion === 'still' || this.#revealed;
    const seed = this.getAttribute('seed') || this.#img.getAttribute('alt') || 'plate';

    this.dataset.mode = quiet ? 'quiet' : reg;
    this.dataset.motion = this.motion;
    this.dataset.revealed = isRevealed ? 'true' : 'false';
    this.dataset.atmosphere = quiet ? 'none' : resolveAtmosphere(this.getAttribute('atmosphere'));

    this.#img.style.filter = quiet ? 'none' : plateFilter(isRevealed ? 1 : 0, grade);
    if (this.#tint) {
      this.#tint.style.background = quiet ? 'transparent' : plateTintBackground(grade, isRevealed);
    }
    if (this.#sheet) {
      this.#sheet.style.clipPath = this.hasAttribute('deckle') && !quiet
        ? decklePolygon(seed, 28)
        : '';
    }

    if (this.#toggle) {
      this.#toggle.hidden = quiet;
      this.#toggle.setAttribute('aria-pressed', String(!isRevealed));
      this.#toggle.textContent = isRevealed ? 'View ink study' : 'Reveal wash colour';
    }
    this.update();
  }

  state() {
    const quiet = this.register === 'quiet';
    return {
      register: this.register,
      motion: this.motion,
      atmosphere: quiet ? 'none' : resolveAtmosphere(this.getAttribute('atmosphere')),
      seed: this.getAttribute('seed') || this.#img?.getAttribute('alt') || 'plate',
      revealed: this.#revealed,
      frameEl: this.#frame,
      sheetEl: this.#sheet,
    };
  }
}

defineComponent('sg-plate', SgPlate);
