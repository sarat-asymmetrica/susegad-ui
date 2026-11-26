// <sg-ornament>: a rule, a border or a still mark that takes the consumer's own drawing. Decorative.
//
//   <sg-ornament kind="rule"><svg slot="art" viewBox="0 0 48 16">…</svg></sg-ornament>
//   <sg-ornament kind="border" src="/art/edge.svg"></sg-ornament>
//   <sg-ornament kind="still"></sg-ornament>
//
// Attributes: kind (rule | border | still, default rule), src (an address, used when no svg or img is inside),
// register. With neither drawing nor src the piece is a plain hairline. It is aria-hidden and never takes focus:
// whatever it stands for (a loading state, a calm state) must be said in text somewhere else on the page.
//
//   rule    a short motif centred on a hairline.
//   border  the motif repeated along a baseline: whole tiles only, first and last flush with the edges, the
//           slack shared out between them. It refits when the width or the tile changes.
//   still   one mark. It draws once on first view (a stroke reveal of at most 1.2 s, a wipe for a src image),
//           then the animation is cancelled and the mark stays. It never loops. Reduced motion and quiet show
//           it complete. A second still in the same view (the document, or the nearest [data-sg-view]) is a
//           plain static mark: one loading mark per view.
//
// Event: sg-ornament { kind, state } once a still has finished drawing. Method: reveal(profile) is for the skins.

import { SgElement, defineComponent } from '../../core/component.js';
import { kindOf, artOf, srcOf, repeatPlan, revealPlan, createViewGate, stillMode } from './ornament.core.js';

const NS = 'http://www.w3.org/2000/svg';
const GEO = 'path, line, polyline, polygon, circle, ellipse, rect';
const gate = createViewGate();
const noStroke = n => { const s = getComputedStyle(n).stroke; return !s || s === 'none'; };

export class SgOrnament extends SgElement {
  static observedAttributes = ['register', 'kind', 'src'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #template = null; #kind = 'rule'; #track = null; #claimed = false; #scope = null;
  #drawn = false; #running = false; #inView = false; #failed = false;
  #anims = []; #ro = null; #io = null; #timer = 0; #width = -1; #tileW = -1;

  /** True once a still has finished its one reveal (or was shown complete). */
  get drawn() { return this.#drawn; }
  /** How many tiles are on the page (a border's repeat count). */
  get tiles() { return this.#track?.querySelectorAll('.sg-ornament-tile').length ?? 0; }
  state() { return { kind: this.#kind, claimed: this.#claimed, drawn: this.#drawn, inView: this.#inView, register: this.register }; }

  connected() {
    this.setAttribute('aria-hidden', 'true');
    this.removeAttribute('tabindex');
    if (!this.#template) {
      const art = this.querySelector(':scope > svg, :scope > img, :scope > [slot="art"]');
      if (art) {
        this.#template = art.cloneNode(true);
        this.#template.removeAttribute('slot');
        this.#template.removeAttribute('tabindex');
        this.#template.querySelectorAll('title, desc').forEach(n => n.remove());
      }
    }
    this.#ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.#fit());
    this.#build();
  }

  disconnected() {
    gate.release(this.#scope, this);
    this.#stop();
    this.#ro?.disconnect(); this.#ro = null;
    clearTimeout(this.#timer);
    this.#track = null; this.#width = this.#tileW = -1;
  }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if ((name === 'kind' || name === 'src') && old !== now && this.isConnected && this.#track) {
      if (name === 'src') this.#failed = false;
      gate.release(this.#scope, this); this.#stop();
      this.#build();
    }
  }

  #tile(art) {
    if (art.mode === 'slot') return this.#template.cloneNode(true);
    if (art.mode === 'src') {
      const img = document.createElement('img');
      img.alt = ''; img.decoding = 'async';
      img.addEventListener('load', () => this.#fit(true), { once: true });
      img.addEventListener('error', () => { this.#failed = true; this.#build(); }, { once: true });
      img.src = srcOf(this.getAttribute('src'));
      return img;
    }
    if (this.#kind !== 'still') return null;
    const svg = document.createElementNS(NS, 'svg'), line = document.createElementNS(NS, 'line');
    svg.setAttribute('viewBox', '0 0 64 1');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.classList.add('sg-ornament-default');
    for (const [k, v] of Object.entries({ x1: 0.5, y1: 0.5, x2: 63.5, y2: 0.5, stroke: 'currentColor', 'stroke-width': 1, 'stroke-linecap': 'round' })) line.setAttribute(k, v);
    svg.append(line);
    return svg;
  }

  #build() {
    const kind = this.#kind = kindOf(this.getAttribute('kind'));
    const art = artOf({ slot: !!this.#template, src: this.getAttribute('src'), failed: this.#failed });
    const tile = this.#tile(art);
    const track = this.#track = document.createElement('span');
    track.className = 'sg-ornament-track';
    if (tile) { tile.classList.add('sg-ornament-tile'); track.append(tile); }
    this.replaceChildren(track);
    this.dataset.kind = kind;
    this.dataset.art = art.mode;
    this.dataset.ready = '';
    this.#width = this.#tileW = -1;
    this.#ro?.disconnect(); this.#ro?.observe(this);
    if (tile && kind === 'border') { this.#ro?.observe(tile); this.#fit(true); }

    this.#scope = this.closest('[data-sg-view]') ?? document;
    this.#claimed = kind === 'still' && gate.claim(this.#scope, this, o => o.isConnected);
    if (kind !== 'still') { delete this.dataset.state; return; }
    if (!this.#claimed) { this.dataset.state = 'static'; return; }
    // Hidden until it draws, so a mark that is about to be revealed never flashes complete first.
    if (this.#drawn || this.motion === 'still' || this.register === 'quiet') { this.dataset.state = 'complete'; return; }
    this.dataset.state = 'waiting';
    this.#watchView();
    // If the register's skin never loads there is nobody to start the reveal: show the mark rather than hide it.
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => { if (this.dataset.state === 'waiting' && this.#inView) this.#complete(); }, 3000);
  }

  /** A border's repeat: whole tiles, edges flush, the slack in the gaps. */
  #fit(force) {
    const track = this.#track;
    if (this.#kind !== 'border' || !track?.isConnected) return;
    const first = track.querySelector('.sg-ornament-tile');
    if (!first) return;
    const width = this.clientWidth, tileW = first.getBoundingClientRect().width;
    if (!width || !tileW || (!force && width === this.#width && tileW === this.#tileW)) return;
    this.#width = width; this.#tileW = tileW;
    track.style.removeProperty('--ol-gap');
    const min = parseFloat(getComputedStyle(track).columnGap) || 0;
    const { count, gap } = repeatPlan(width, tileW, min);
    const tiles = count ? [first] : [];
    for (let i = 1; i < count; i++) {
      const c = first.cloneNode(true);
      c.removeAttribute('id'); c.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      tiles.push(c);
    }
    track.replaceChildren(...tiles);
    track.style.setProperty('--ol-gap', `${gap}px`);
    track.dataset.count = String(count);
  }

  #watchView() {
    if (this.#io || this.#inView) return;
    if (typeof IntersectionObserver === 'undefined') { this.#inView = true; this.update(); return; }
    this.#io = new IntersectionObserver(list => {
      if (!list.some(e => e.isIntersecting)) return;
      this.#inView = true; this.#io.disconnect(); this.#io = null; // seen once: nothing left to watch
      this.update();
    });
    this.#io.observe(this);
  }

  /** The skins call this on every update with their register's profile ({ total, easing, rise }) or null. */
  reveal(profile) {
    if (this.#kind !== 'still' || this.#running) return;
    const mode = stillMode({ claimed: this.#claimed, motion: this.motion, profile, visible: this.#inView, drawn: this.#drawn });
    if (mode === 'static') this.dataset.state = 'static';
    else if (mode === 'complete') this.#complete();
    else if (mode === 'draw') this.#draw(profile);
    else this.#watchView();
  }

  #draw(profile) {
    const track = this.#track, tile = track?.firstElementChild;
    if (!tile) return this.#complete();
    clearTimeout(this.#timer);
    const geo = [...tile.querySelectorAll(GEO)].filter(n => !n.closest('defs, clipPath, mask, pattern, symbol, marker'));
    const ease = profile.easing ?? 'cubic-bezier(0.45, 0.05, 0.25, 1)';
    const total = Math.min(profile.total ?? 1200, 1200);
    if (tile instanceof SVGElement && geo.length) {
      const plan = revealPlan(geo.length, { total });
      geo.forEach((n, i) => {
        const { delay, duration } = plan[i], opts = { delay, duration, easing: ease, fill: 'both' };
        let len = 0;
        try { len = noStroke(n) ? 0 : n.getTotalLength(); } catch { len = 0; }
        if (len > 0) {
          const w = parseFloat(getComputedStyle(n).strokeWidth) || 1, dash = `${len} ${len + w}`; // start a stroke width back so a round cap leaves no dot, and make the gap long enough that no second dash shows at the far end
          this.#anims.push(n.animate([{ strokeDasharray: dash, strokeDashoffset: len + w }, { strokeDasharray: dash, strokeDashoffset: 0 }], opts));
        } else this.#anims.push(n.animate([{ opacity: 0 }, { opacity: 1 }], opts)); // filled shapes fade in on their stroke's beat
      });
    } else {
      const rtl = getComputedStyle(this).direction === 'rtl';
      this.#anims.push(tile.animate([{ clipPath: rtl ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: total, easing: ease, fill: 'both' }));
    }
    if (profile.rise) this.#anims.push(track.animate([{ translate: `0 ${profile.rise.px}px` }, { translate: '0 0' }], { duration: total, easing: profile.rise.easing ?? ease, fill: 'both' }));
    this.#running = true;
    this.dataset.state = 'drawing';
    Promise.all(this.#anims.map(a => a.finished)).then(() => this.#complete(true), () => {});
  }

  #stop() {
    this.#anims.splice(0).forEach(a => a.cancel()); // a cancelled finished animation leaves the page's own style: the complete mark
    this.#running = false;
    this.#io?.disconnect(); this.#io = null;
  }

  #complete(drew = false) {
    if (this.#kind !== 'still' || !this.#claimed) return;
    this.#stop();
    clearTimeout(this.#timer);
    const first = !this.#drawn;
    this.#drawn = true;
    this.dataset.state = 'complete';
    if (drew && first) this.emit('sg-ornament', { kind: 'still', state: 'drawn' });
  }
}

defineComponent('sg-ornament', SgOrnament);
