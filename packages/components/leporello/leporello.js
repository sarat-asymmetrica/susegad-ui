// <sg-leporello>: physically connected concertina Z-fold brochure and panoramic map.
// Powered by packages/paper/pleat.core.js (leporelloState) and ./leporello.core.js.

import { SgElement, defineComponent } from '../../core/component.js';
import { announce } from '../../core/announce.js';
import {
  leporelloState,
  clampOpen,
  handleLeporelloKey,
  pleatLabel,
  foldGeometry,
  panoramaSliceBox,
  sawtoothPoints,
  stepLeporello,
  flickLeporello,
} from './leporello.core.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
let instanceUid = 0;

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined) node.setAttribute(k, String(v));
  }
  return node;
}

/**
 * Clone an inline panoramic SVG for panel `index` of `total`, rewriting local
 * defs IDs to avoid duplicate IDs and slicing viewBox cleanly across the seam.
 */
function cloneSvgSlice(sourceSvg, index, total) {
  const clone = sourceSvg.cloneNode(true);
  const suffix = `-sgp${++instanceUid}-${index}`;
  const idMap = new Map();

  for (const el of clone.querySelectorAll('[id]')) {
    const oldId = el.getAttribute('id');
    if (!oldId) continue;
    const nextId = `${oldId}${suffix}`;
    idMap.set(oldId, nextId);
    el.setAttribute('id', nextId);
  }

  if (idMap.size > 0) {
    const rewriteRefs = val => {
      let out = val;
      for (const [oldId, nextId] of idMap) {
        if (out.includes(`#${oldId}`)) {
          out = out.replaceAll(`url(#${oldId})`, `url(#${nextId})`);
          if (out === `#${oldId}`) out = `#${nextId}`;
        }
      }
      return out;
    };
    const all = [clone, ...clone.querySelectorAll('*')];
    for (const el of all) {
      for (const attr of [...el.attributes]) {
        if (attr.value.includes('#')) {
          const next = rewriteRefs(attr.value);
          if (next !== attr.value) el.setAttribute(attr.name, next);
        }
      }
    }
  }

  const rawVb = sourceSvg.getAttribute('viewBox') || '0 0 1600 360';
  const slice = panoramaSliceBox(rawVb, index, total);
  clone.setAttribute('viewBox', slice.viewBox);
  clone.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  clone.removeAttribute('width');
  clone.removeAttribute('height');
  clone.classList.add('sg-leporello-pano-svg');
  clone.setAttribute('aria-hidden', 'true');
  return { node: clone, aspectRatio: `${slice.width} / ${slice.height}` };
}

/** Build a continuous cartographic latitude / compass-tick footer border slice. */
function buildRulerSvg(index, total) {
  const segW = 250;
  const x0 = index * segW;
  const svg = svgEl('svg', {
    class: 'sg-leporello-ruler-svg',
    viewBox: `${x0} 0 ${segW} 20`,
    preserveAspectRatio: 'none',
    'aria-hidden': 'true',
  });

  // Top and bottom continuous survey rule lines
  svg.append(
    svgEl('line', { x1: x0, y1: 1.5, x2: x0 + segW, y2: 1.5, class: 'sg-ruler-line' }),
    svgEl('line', { x1: x0, y1: 18.5, x2: x0 + segW, y2: 18.5, class: 'sg-ruler-line' }),
  );

  // Alternating longitude bar blocks & fine compass degree ticks
  const blocks = 5;
  const bw = segW / blocks;
  for (let b = 0; b < blocks; b++) {
    const bx = x0 + b * bw;
    if ((index * blocks + b) % 2 === 0) {
      svg.append(svgEl('rect', { x: bx, y: 1.5, width: bw, height: 3.5, class: 'sg-ruler-fill' }));
    }
    svg.append(svgEl('line', { x1: bx, y1: 1.5, x2: bx, y2: 13.5, class: 'sg-ruler-major' }));
    for (let t = 1; t < 5; t++) {
      const tx = bx + (bw * t) / 5;
      svg.append(svgEl('line', { x1: tx, y1: 1.5, x2: tx, y2: 7.5, class: 'sg-ruler-minor' }));
    }
  }

  // Seam registration diamond markers at panel edges
  if (index > 0) {
    svg.append(svgEl('polygon', { points: `${x0},5 ${x0 + 4.5},10 ${x0},15 ${x0 - 4.5},10`, class: 'sg-ruler-diamond' }));
  }
  if (index < total - 1) {
    const xr = x0 + segW;
    svg.append(svgEl('polygon', { points: `${xr},5 ${xr + 4.5},10 ${xr},15 ${xr - 4.5},10`, class: 'sg-ruler-diamond' }));
  }

  return svg;
}

/** Build the grounded tabletop sawtooth accordion shadow SVG. */
function buildGroundShadowSvg(panels, uid) {
  const svg = svgEl('svg', {
    class: 'sg-leporello-ground-shadow',
    viewBox: '0 0 1000 84',
    preserveAspectRatio: 'none',
    'aria-hidden': 'true',
  });

  const defs = svgEl('defs');
  const blurCast = svgEl('filter', { id: `sg-lep-cast-${uid}`, x: '-8%', y: '-30%', width: '116%', height: '190%' });
  blurCast.append(svgEl('feGaussianBlur', { stdDeviation: '5.5' }));

  const blurWedge = svgEl('filter', { id: `sg-lep-wedge-${uid}`, x: '-8%', y: '-20%', width: '116%', height: '160%' });
  blurWedge.append(svgEl('feGaussianBlur', { stdDeviation: '2.4' }));

  const grad = svgEl('linearGradient', { id: `sg-lep-grad-${uid}`, x1: '0', y1: '0', x2: '0', y2: '1' });
  grad.append(
    svgEl('stop', { offset: '0%', 'stop-color': 'var(--sg-leporello-table-shadow)', 'stop-opacity': '0.92' }),
    svgEl('stop', { offset: '62%', 'stop-color': 'var(--sg-leporello-table-shadow)', 'stop-opacity': '0.38' }),
    svgEl('stop', { offset: '100%', 'stop-color': 'var(--sg-leporello-table-shadow)', 'stop-opacity': '0' }),
  );

  defs.append(blurCast, blurWedge, grad);
  svg.append(defs);

  const castPoly = svgEl('polygon', {
    class: 'sg-leporello-shadow-cast',
    fill: `url(#sg-lep-grad-${uid})`,
    filter: `url(#sg-lep-cast-${uid})`,
  });

  const wedgesGroup = svgEl('g', {
    class: 'sg-leporello-shadow-wedges',
    filter: `url(#sg-lep-wedge-${uid})`,
  });
  const wedgeEls = [];
  for (let i = 0; i < panels; i++) {
    const poly = svgEl('polygon', {
      fill: 'var(--sg-leporello-table-shadow)',
      opacity: i % 2 === 0 ? '0.42' : '0.26',
    });
    wedgesGroup.append(poly);
    wedgeEls.push(poly);
  }

  const footLine = svgEl('polyline', {
    class: 'sg-leporello-shadow-foot',
    fill: 'none',
    stroke: 'var(--sg-leporello-table-shadow)',
    'stroke-width': '1.8',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });

  svg.append(castPoly, wedgesGroup, footLine);
  return { svg, castPoly, wedgeEls, footLine };
}

export class SgLeporello extends SgElement {
  static observedAttributes = ['register', 'open', 'label', 'data-panorama'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #built = false;
  #syncing = false;
  #open = 0.68;
  #animOpen = 0.68;
  #vel = 0;
  #raf = 0;
  #lastTs = 0;
  #panels = [];
  #scene = null;
  #track = null;
  #ground = null;
  #range = null;
  #btnToggle = null;
  #status = null;

  get open() { return this.#open; }
  set open(v) {
    const next = clampOpen(v);
    if (Math.abs(next - this.#open) < 1e-4) return;
    this.#open = next;
    this.setAttribute('open', next.toFixed(2));
    this.#sync();
  }

  state() {
    if (this.#built && !this.#syncing) this.#renderFrame();
    return { open: this.#open, mode: this.dataset.mode || 'pleat', register: this.register };
  }

  connected() {
    if (!this.#built) this.#build();
    if (this.hasAttribute('open')) {
      const raw = this.getAttribute('open');
      this.#open = raw === '' ? 1 : clampOpen(raw);
    }
    this.#animOpen = this.#open;
    this.#vel = 0;
    this.#renderFrame();
  }

  disconnected() {
    if (this.#raf) { cancelAnimationFrame(this.#raf); this.#raf = 0; }
    delete this.dataset.springing;
  }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old === now || !this.#built) return;
    if (name === 'open') {
      const next = now === '' || now === null ? 1 : clampOpen(now);
      if (Math.abs(next - this.#open) < 1e-4) return;
      this.#open = next;
    }
    if (name === 'label') {
      this.setAttribute('aria-label', now || 'Leporello pleated fold');
    }
    this.#sync();
  }

  #build() {
    this.#built = true;
    const uid = ++instanceUid;
    const rawPanels = [...this.querySelectorAll(':scope > section[data-panel], :scope > [data-panel]')];
    const panoHost = this.querySelector(':scope > [data-panorama]');
    const panoUrl = this.getAttribute('data-panorama');
    let panoSvg = null;
    let panoImg = null;
    if (panoHost) {
      panoSvg = panoHost.matches('svg') ? panoHost : panoHost.querySelector('svg');
      panoImg = panoHost.matches('img') ? panoHost : panoHost.querySelector('img');
      panoHost.hidden = true;
      panoHost.setAttribute('aria-hidden', 'true');
    }

    this.setAttribute('role', 'region');
    if (!this.hasAttribute('aria-label')) {
      this.setAttribute('aria-label', this.getAttribute('label') || 'Leporello pleated fold');
    }

    const stage = document.createElement('div');
    stage.className = 'sg-leporello-stage';
    stage.tabIndex = 0;
    stage.setAttribute('aria-roledescription', 'concertina fold');
    stage.addEventListener('keydown', e => {
      const next = handleLeporelloKey(e.key, this.#open);
      if (next === null) return;
      e.preventDefault();
      this.#apply(next, true);
    });

    const scene = document.createElement('div');
    scene.className = 'sg-leporello-scene';
    this.#scene = scene;

    const track = document.createElement('div');
    track.className = 'sg-leporello-track';
    const total = Math.max(1, rawPanels.length);
    track.style.setProperty('--sg-leporello-count', String(total));

    this.#panels = rawPanels.map((el, i) => {
      const slot = document.createElement('div');
      slot.className = 'sg-leporello-slot';
      slot.style.setProperty('--sg-leporello-index', String(i));

      const isEven = i % 2 === 0;
      const leftFold = i === 0 ? 'cover' : (isEven ? 'mountain' : 'valley');
      const rightFold = i === total - 1 ? 'cover' : (isEven ? 'valley' : 'mountain');

      const leaf = document.createElement('div');
      leaf.className = `sg-leporello-leaf sg-leporello-${isEven ? 'mountain' : 'valley'}`;
      if (i === 0) leaf.classList.add('sg-leporello-cover-start');
      if (i === total - 1) leaf.classList.add('sg-leporello-cover-end');
      leaf.dataset.leftFold = leftFold;
      leaf.dataset.rightFold = rightFold;

      // Continuous panoramic illustration slice
      if (panoSvg || panoImg || panoUrl) {
        const art = document.createElement('div');
        art.className = 'sg-leporello-art';
        art.setAttribute('aria-hidden', 'true');
        if (panoSvg) {
          const { node, aspectRatio } = cloneSvgSlice(panoSvg, i, total);
          art.style.aspectRatio = aspectRatio;
          art.append(node);
        } else {
          const img = document.createElement('img');
          img.alt = '';
          img.src = panoImg ? panoImg.currentSrc || panoImg.src : panoUrl;
          img.className = 'sg-leporello-pano-img';
          img.style.width = `${total * 100}%`;
          img.style.transform = `translateX(-${(i * 100) / total}%)`;
          art.append(img);
        }
        leaf.append(art);
      }

      el.classList.add('sg-leporello-card');
      leaf.append(el);

      // Continuous cartographic latitude/compass-tick footer border
      const ruler = document.createElement('div');
      ruler.className = 'sg-leporello-ruler';
      ruler.setAttribute('aria-hidden', 'true');
      ruler.append(buildRulerSvg(i, total));
      leaf.append(ruler);

      // Physical mountain ridge highlight + valley crease occlusion overlays
      const valleyShade = document.createElement('span');
      valleyShade.className = 'sg-leporello-shade sg-leporello-shade-valley';
      valleyShade.setAttribute('aria-hidden', 'true');

      const ridgeShade = document.createElement('span');
      ridgeShade.className = 'sg-leporello-shade sg-leporello-shade-ridge';
      ridgeShade.setAttribute('aria-hidden', 'true');

      leaf.append(valleyShade, ridgeShade);
      slot.append(leaf);
      track.append(slot);
      return { slot, leaf, valleyShade, ridgeShade, el };
    });

    scene.append(track);
    this.#track = track;

    const ground = buildGroundShadowSvg(Math.max(2, total), uid);
    this.#ground = ground;
    stage.append(scene, ground.svg);

    // Horizontal drag-to-unfold with weighted concertina detent flick
    let startX = null;
    let lastX = 0;
    let lastT = 0;
    let velO = 0;
    let startOpen = 0;
    let moved = false;
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('button, a, input, summary')) return;
      startX = e.clientX;
      lastX = e.clientX;
      lastT = performance.now();
      velO = 0;
      startOpen = this.#animOpen;
      moved = false;
      if (this.#raf) { cancelAnimationFrame(this.#raf); this.#raf = 0; }
      this.#vel = 0;
      this.dataset.springing = 'true';
      stage.setPointerCapture?.(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
      if (startX === null) return;
      if (Math.abs(e.clientX - startX) > 3) moved = true;
      const now = performance.now();
      const dtS = Math.max(0.004, (now - lastT) / 1000);
      const instV = ((e.clientX - lastX) / 260) / dtS;
      velO = velO * 0.45 + instV * 0.55;
      lastX = e.clientX;
      lastT = now;
      this.#apply(startOpen + (e.clientX - startX) / 260, false, true);
    });
    const endDrag = () => {
      if (startX === null) return;
      const stale = performance.now() - lastT > 90;
      const v = stale ? 0 : Math.max(-4, Math.min(4, velO));
      startX = null;
      if (!moved) {
        delete this.dataset.springing;
        return;
      }
      const target = flickLeporello(this.#animOpen, v);
      this.#vel = v;
      this.#apply(target, true, false);
    };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    // Controls
    const nav = document.createElement('div');
    nav.className = 'sg-leporello-controls';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sg-leporello-btn';
    btn.addEventListener('click', () => this.#apply(this.#open > 0.5 ? 0.15 : 1, true));
    this.#btnToggle = btn;

    const range = document.createElement('input');
    range.type = 'range';
    range.className = 'sg-leporello-range';
    range.min = '0';
    range.max = '1';
    range.step = '0.02';
    range.setAttribute('aria-label', 'Concertina unfold amount');
    range.addEventListener('input', () => this.#apply(Number(range.value), false, true));
    this.#range = range;

    const status = document.createElement('span');
    status.className = 'sg-leporello-status';
    status.setAttribute('aria-live', 'polite');
    this.#status = status;

    nav.append(btn, range, status);
    this.append(stage, nav);
  }

  #apply(next, speak, snapVisual = false) {
    const val = clampOpen(next);
    const changed = Math.abs(val - this.#open) > 1e-4;
    this.#open = val;
    this.setAttribute('open', val.toFixed(2));
    if (snapVisual) {
      this.#animOpen = val;
      this.#vel = 0;
      this.#renderFrame();
    } else {
      this.#sync();
    }
    if (changed) {
      this.emit('sg-leporello-change', { open: val });
      if (speak) announce(pleatLabel(val, this.#panels.length), { from: this });
    }
  }

  #tick = now => {
    this.#raf = 0;
    const still = this.motion === 'still' || this.register === 'quiet';
    if (!this.isConnected || still) {
      this.#animOpen = this.#open;
      this.#vel = 0;
      delete this.dataset.springing;
      this.#renderFrame();
      return;
    }
    const dt = Math.min(0.1, Math.max(0, (now - this.#lastTs) / 1000));
    this.#lastTs = now;
    const next = stepLeporello(
      { value: this.#animOpen, velocity: this.#vel },
      this.#open,
      dt,
      { register: this.register, still },
    );
    this.#animOpen = next.value;
    this.#vel = next.velocity;
    this.#renderFrame();
    if (!next.settled) {
      this.dataset.springing = 'true';
      this.#raf = requestAnimationFrame(this.#tick);
    } else {
      delete this.dataset.springing;
    }
  };

  #sync() {
    if (!this.#built) return;
    const still = this.motion === 'still' || this.register === 'quiet';
    if (still || typeof requestAnimationFrame !== 'function') {
      if (this.#raf) { cancelAnimationFrame(this.#raf); this.#raf = 0; }
      this.#animOpen = this.#open;
      this.#vel = 0;
      delete this.dataset.springing;
      this.#renderFrame();
      return;
    }
    this.#renderFrame();
    if (Math.abs(this.#open - this.#animOpen) > 5e-4 || Math.abs(this.#vel) > 3e-3) {
      this.dataset.springing = 'true';
      if (!this.#raf) {
        this.#lastTs = performance.now();
        this.#raf = requestAnimationFrame(this.#tick);
      }
    }
  }

  #renderFrame() {
    if (!this.#built) return;
    this.#syncing = true;
    try {
      const reg = this.register;
      const still = this.motion === 'still' || reg === 'quiet';
      const effOpen = still ? 1 : this.#animOpen;
      const n = Math.max(2, this.#panels.length);
      const st = leporelloState({ panels: n, open: effOpen, panelW: 240 });
      const maxDeg = reg === 'playful' ? 72 : 68;
      const geom = foldGeometry(effOpen, { maxDeg });

      this.dataset.mode = still ? 'flat' : 'pleat';
      this.dataset.open = effOpen.toFixed(2);

      const cosVal = still ? 1 : geom.cos;
      const invCosVal = still ? 1 : geom.invCos;

      if (this.#scene) {
        this.#scene.style.setProperty('--sg-leporello-cos', cosVal.toFixed(5));
        this.#scene.style.setProperty('--sg-leporello-inv-cos', invCosVal.toFixed(5));
        this.#scene.style.setProperty('--sg-leporello-valley', still ? '0' : geom.valleyShadow.toFixed(3));
        this.#scene.style.setProperty('--sg-leporello-ridge', still ? '0' : geom.mountainHighlight.toFixed(3));
      }

      for (let i = 0; i < this.#panels.length; i++) {
        const ui = this.#panels[i];
        const item = st.items[i];
        const sign = i % 2 === 0 ? 1 : -1;
        const deg = still ? 0 : sign * geom.deg;
        ui.leaf.style.setProperty('--sg-leporello-deg', `${deg.toFixed(3)}deg`);
        if (still) {
          ui.valleyShade.style.opacity = '0';
          ui.ridgeShade.style.opacity = '0';
        } else {
          // Even panels face slightly away from upper-left light, odd panels catch more direct sun
          const facetDarken = item && item.fold === 'mountain' ? 1 : 0.88;
          ui.valleyShade.style.opacity = (geom.valleyShadow * facetDarken).toFixed(3);
          ui.ridgeShade.style.opacity = geom.mountainHighlight.toFixed(3);
        }
      }

      if (this.#ground) {
        this.#ground.svg.style.setProperty('--sg-leporello-cos', cosVal.toFixed(5));
        if (still) {
          this.#ground.svg.style.opacity = '0';
        } else {
          const saw = sawtoothPoints(n, geom.fold);
          const toPts = arr => arr.map(([x, y]) => `${x},${y}`).join(' ');
          this.#ground.svg.style.opacity = geom.shadowDepth.toFixed(3);
          this.#ground.castPoly.setAttribute('points', toPts(saw.castPolygon));
          this.#ground.footLine.setAttribute('points', toPts(saw.footprint));
          this.#ground.footLine.style.opacity = (0.18 + 0.52 * geom.fold).toFixed(3);
          for (let i = 0; i < this.#ground.wedgeEls.length; i++) {
            const w = saw.wedges[i];
            if (w) this.#ground.wedgeEls[i].setAttribute('points', toPts(w));
          }
        }
      }

      if (this.#range) this.#range.value = String(this.#open);
      if (this.#btnToggle) this.#btnToggle.textContent = this.#open > 0.5 ? 'Fold pleats' : 'Unfold flat';
      if (this.#status) this.#status.textContent = pleatLabel(effOpen, this.#panels.length);
    } finally {
      this.#syncing = false;
    }
  }
}

defineComponent('sg-leporello', SgLeporello);
