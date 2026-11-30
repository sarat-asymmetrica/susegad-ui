// <sg-pata>: unrolling painted narrative scroll (Patachitra / Emakimono) between
// turned-teak wooden rollers whose wound thicknesses transfer physically as the strip unrolls.
// Powered by packages/paper/roller.core.js (pataState).

import { SgElement, defineComponent } from '../../core/component.js';
import { announce } from '../../core/announce.js';
import {
  pataState,
  clampProgress,
  handlePataKey,
  scrollStatus,
  rollerWidth,
  stripOffset,
  stepPata,
  flickPata,
} from './pata.core.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
let uidCounter = 0;

function el(tag, className, attrs) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  }
  return node;
}

function svgEl(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  }
  return node;
}

/** Build continuous hand-ruled Patachitra lotus-vine border SVG strip. */
function createBorderBand(position, patternId) {
  const wrap = el('div', `sg-pata-border sg-pata-border-${position}`, { 'aria-hidden': 'true' });
  const svg = svgEl('svg', {
    class: 'sg-pata-border-svg',
    viewBox: '0 0 1200 18',
    preserveAspectRatio: 'none',
    'aria-hidden': 'true',
  });
  const defs = svgEl('defs');
  const pat = svgEl('pattern', {
    id: patternId,
    width: '48',
    height: '18',
    patternUnits: 'userSpaceOnUse',
  });

  // Undulating creeper vine + lotus-dot buds + alternating vermilion & ochre beads
  pat.append(
    svgEl('path', {
      d: 'M0 9 Q 12 3, 24 9 T 48 9',
      fill: 'none',
      class: 'sg-pata-vine-stroke',
      'stroke-width': '1.35',
      'stroke-linecap': 'round',
    }),
    svgEl('path', {
      d: 'M12 5.5 C 14.5 2.5, 17.5 2.5, 19.5 5.5 C 17 7.2, 14 7.2, 12 5.5 Z',
      class: 'sg-pata-petal-fill',
    }),
    svgEl('path', {
      d: 'M36 12.5 C 38.5 15.5, 41.5 15.5, 43.5 12.5 C 41 10.8, 38 10.8, 36 12.5 Z',
      class: 'sg-pata-petal-fill',
    }),
    svgEl('circle', { cx: '24', cy: '9', r: '2.5', class: 'sg-pata-bud-fill' }),
    svgEl('circle', { cx: '24', cy: '9', r: '1.0', class: 'sg-pata-dot-fill' }),
    svgEl('circle', { cx: '0', cy: '9', r: '1.6', class: 'sg-pata-dot-fill' }),
    svgEl('circle', { cx: '48', cy: '9', r: '1.6', class: 'sg-pata-dot-fill' }),
  );

  defs.append(pat);
  svg.append(
    defs,
    svgEl('rect', { x: '0', y: '0', width: '1200', height: '18', fill: `url(#${patternId})` }),
  );
  wrap.append(svg);
  return wrap;
}

/** Build fallback painterly frieze SVG if author does not slot [data-frieze]. */
function createFallbackFrieze(stopsCount) {
  const w = Math.max(800, stopsCount * 400);
  const svg = svgEl('svg', {
    class: 'sg-pata-frieze-svg sg-pata-frieze-fallback',
    viewBox: `0 0 ${w} 140`,
    preserveAspectRatio: 'xMidYMid slice',
    'aria-hidden': 'true',
  });
  const defs = svgEl('defs');
  const sky = svgEl('linearGradient', { id: `pata-fb-sky-${++uidCounter}`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
  sky.append(
    svgEl('stop', { offset: '0%', 'stop-color': '#d8c9a8', 'stop-opacity': '0.55' }),
    svgEl('stop', { offset: '50%', 'stop-color': '#e7d7b6', 'stop-opacity': '0.38' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#d9b98c', 'stop-opacity': '0.52' }),
  );
  defs.append(sky);
  svg.append(defs);

  svg.append(svgEl('rect', { x: '0', y: '0', width: w, height: '140', fill: `url(#${sky.id})` }));

  // Soft rolling Western Ghats wash and lotus-scallop horizon
  let hillD = `M 0 112 `;
  for (let x = 0; x <= w; x += 200) {
    hillD += `Q ${x + 100} 64, ${x + 200} 108 `;
  }
  hillD += `L ${w} 140 L 0 140 Z`;
  svg.append(svgEl('path', { d: hillD, fill: '#6c7c74', 'fill-opacity': '0.28' }));

  let bandD = `M 0 124 `;
  for (let x = 0; x <= w; x += 160) {
    bandD += `Q ${x + 80} 96, ${x + 160} 122 `;
  }
  bandD += `L ${w} 140 L 0 140 Z`;
  svg.append(svgEl('path', { d: bandD, fill: '#9f4e34', 'fill-opacity': '0.22' }));

  return svg;
}

/** Build sculptural turned-teak roller with finials, brass ferrules, coiled paper edges, brocade, and optional tassel. */
function createRoller(side) {
  const roller = el('div', `sg-pata-roller sg-pata-roller-${side}`, { 'aria-hidden': 'true' });

  const topFinial = el('span', 'sg-pata-finial sg-pata-finial-top');
  topFinial.append(el('span', 'sg-pata-finial-knob'), el('span', 'sg-pata-ferrule'));

  const topRollEdge = el('span', 'sg-pata-roll-edge sg-pata-roll-edge-top');

  const core = el('span', 'sg-pata-roller-core');
  core.append(el('span', 'sg-pata-wood'), el('span', 'sg-pata-brocade'));

  const bottomRollEdge = el('span', 'sg-pata-roll-edge sg-pata-roll-edge-bottom');

  const bottomFinial = el('span', 'sg-pata-finial sg-pata-finial-bottom');
  bottomFinial.append(el('span', 'sg-pata-ferrule'), el('span', 'sg-pata-finial-knob'));

  roller.append(topFinial, topRollEdge, core, bottomRollEdge, bottomFinial);

  if (side === 'right') {
    const tassel = el('span', 'sg-pata-tassel');
    tassel.append(
      el('span', 'sg-pata-tassel-cord'),
      el('span', 'sg-pata-tassel-cap'),
      el('span', 'sg-pata-tassel-fringe'),
    );
    roller.append(tassel);
  }

  return roller;
}

export class SgPata extends SgElement {
  static observedAttributes = ['register', 'progress', 'label'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #built = false;
  #progress = 0;
  #animProgress = 0;
  #vel = 0;
  #raf = 0;
  #lastTs = 0;
  #stops = [];
  #strip = null;
  #viewport = null;
  #leftRoller = null;
  #rightRoller = null;
  #leftShadow = null;
  #rightShadow = null;
  #range = null;
  #btnPrev = null;
  #btnNext = null;
  #status = null;
  #ro = null;

  get progress() { return this.#progress; }
  set progress(v) {
    const next = clampProgress(v);
    if (Math.abs(next - this.#progress) < 1e-4) return;
    this.#progress = next;
    this.setAttribute('progress', next.toFixed(3));
    this.#sync();
  }

  state() {
    this.#renderFrame();
    return {
      progress: this.#progress,
      register: this.register,
      motion: this.motion,
    };
  }

  connected() {
    if (!this.#built) this.#build();
    if (this.hasAttribute('progress')) this.#progress = clampProgress(this.getAttribute('progress'));
    this.#animProgress = this.#progress;
    this.#vel = 0;
    this.#observeSize();
    this.#renderFrame();
  }

  disconnected() {
    if (this.#raf) { cancelAnimationFrame(this.#raf); this.#raf = 0; }
    delete this.dataset.springing;
    this.#ro?.disconnect();
    this.#ro = null;
  }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old === now || !this.#built) return;
    if (name === 'progress') {
      const next = clampProgress(now ?? 0);
      if (Math.abs(next - this.#progress) < 1e-4) return;
      this.#progress = next;
    }
    this.#sync();
  }

  #observeSize() {
    if (this.#ro || !this.#viewport || typeof ResizeObserver === 'undefined') return;
    this.#ro = new ResizeObserver(() => this.#sync());
    this.#ro.observe(this.#viewport);
  }

  #build() {
    this.#built = true;
    const idBase = ++uidCounter;
    const rawFrieze = this.querySelector(':scope > [data-frieze]');
    const rawStops = [...this.querySelectorAll(':scope > section[data-stop], :scope > [data-stop]')];

    this.setAttribute('role', 'region');
    if (!this.hasAttribute('aria-label')) {
      this.setAttribute('aria-label', this.getAttribute('label') || 'Pata painted scroll');
    }

    const stage = el('div', 'sg-pata-stage', {
      tabindex: '0',
      'aria-roledescription': 'painted scroll',
    });
    stage.addEventListener('keydown', e => {
      const next = handlePataKey(e.key, { progress: this.#progress, stops: this.#stops.length });
      if (next === null) return;
      e.preventDefault();
      this.#apply(next, true);
    });

    const tableShadow = el('div', 'sg-pata-table-shadow', { 'aria-hidden': 'true' });
    const leftRoller = createRoller('left');
    const rightRoller = createRoller('right');

    const viewport = el('div', 'sg-pata-viewport');
    const leftShadow = el('span', 'sg-pata-curl sg-pata-curl-left', { 'aria-hidden': 'true' });
    const rightShadow = el('span', 'sg-pata-curl sg-pata-curl-right', { 'aria-hidden': 'true' });

    const strip = el('div', 'sg-pata-strip');
    strip.style.setProperty('--sg-pata-stops', String(Math.max(1, rawStops.length)));

    const borderTop = createBorderBand('top', `pata-pat-top-${idBase}`);
    const friezeWrap = el('div', 'sg-pata-frieze', { 'aria-hidden': 'true' });
    if (rawFrieze) {
      rawFrieze.classList.add('sg-pata-frieze-content');
      friezeWrap.append(rawFrieze);
    } else {
      friezeWrap.append(createFallbackFrieze(rawStops.length));
    }

    const stopsRow = el('div', 'sg-pata-stops');
    this.#stops = rawStops.map((stopEl, i) => {
      stopEl.classList.add('sg-pata-stop');
      const title = stopEl.dataset.title || stopEl.querySelector('h2, h3, h4')?.textContent?.trim() || `Chapter ${i + 1}`;

      const medal = el('span', 'sg-pata-medallion', { 'aria-hidden': 'true' });
      const medalNum = el('span', 'sg-pata-medallion-num');
      medalNum.textContent = String(i + 1);
      medal.append(medalNum);
      stopEl.prepend(medal);

      if (i < rawStops.length - 1) {
        const pillar = el('span', 'sg-pata-pillar', { 'aria-hidden': 'true' });
        pillar.append(
          el('span', 'sg-pata-pillar-cap sg-pata-pillar-cap-top'),
          el('span', 'sg-pata-pillar-shaft'),
          el('span', 'sg-pata-pillar-cap sg-pata-pillar-cap-bottom'),
        );
        stopEl.append(pillar);
      }

      stopsRow.append(stopEl);
      return {
        id: stopEl.id || `stop-${i + 1}`,
        title,
        at: rawStops.length > 1 ? i / (rawStops.length - 1) : 0,
        el: stopEl,
      };
    });

    const borderBottom = createBorderBand('bottom', `pata-pat-bot-${idBase}`);

    strip.append(borderTop, friezeWrap, stopsRow, borderBottom);
    viewport.append(strip, leftShadow, rightShadow);
    stage.append(tableShadow, leftRoller, viewport, rightRoller);

    this.#strip = strip;
    this.#viewport = viewport;
    this.#leftRoller = leftRoller;
    this.#rightRoller = rightRoller;
    this.#leftShadow = leftShadow;
    this.#rightShadow = rightShadow;

    // Drag-to-unroll on the parchment viewport with roller momentum release
    let dragX = null;
    let lastX = 0;
    let lastT = 0;
    let velP = 0;
    let startP = 0;
    viewport.addEventListener('pointerdown', e => {
      if (this.dataset.mode === 'flat') return;
      dragX = e.clientX;
      lastX = e.clientX;
      lastT = performance.now();
      velP = 0;
      startP = this.#animProgress;
      if (this.#raf) { cancelAnimationFrame(this.#raf); this.#raf = 0; }
      this.#vel = 0;
      this.dataset.springing = 'true';
      viewport.setPointerCapture?.(e.pointerId);
    });
    viewport.addEventListener('pointermove', e => {
      if (dragX === null) return;
      const travel = Math.max(220, (this.#strip?.scrollWidth || 0) - (this.#viewport?.clientWidth || 0));
      const now = performance.now();
      const dtS = Math.max(0.004, (now - lastT) / 1000);
      const instV = ((lastX - e.clientX) / travel) / dtS;
      velP = velP * 0.45 + instV * 0.55;
      lastX = e.clientX;
      lastT = now;
      this.#apply(startP + (dragX - e.clientX) / travel, false, true);
    });
    const endDrag = () => {
      if (dragX === null) return;
      const stale = performance.now() - lastT > 90;
      const v = stale ? 0 : Math.max(-4, Math.min(4, velP));
      dragX = null;
      const target = flickPata(this.#animProgress, v);
      this.#vel = v;
      this.#apply(target, false, false);
    };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);

    // Controls
    const nav = el('div', 'sg-pata-controls');
    const mkBtn = (text, fn) => {
      const b = el('button', 'sg-pata-btn', { type: 'button' });
      b.textContent = text;
      b.addEventListener('click', fn);
      return b;
    };
    const step = 1 / Math.max(1, this.#stops.length - 1);
    this.#btnPrev = mkBtn('Roll back', () => this.#apply(this.#progress - step, true));
    this.#range = el('input', 'sg-pata-range', {
      type: 'range',
      min: '0',
      max: '1',
      step: '0.01',
      'aria-label': 'Scroll progress',
    });
    this.#range.addEventListener('input', () => this.#apply(Number(this.#range.value), false));
    this.#btnNext = mkBtn('Unroll forward', () => this.#apply(this.#progress + step, true));
    this.#status = el('span', 'sg-pata-status', { 'aria-live': 'polite' });

    nav.append(this.#btnPrev, this.#range, this.#btnNext, this.#status);
    this.append(stage, nav);
  }

  #apply(next, speak, snapVisual = false) {
    const val = clampProgress(next);
    const changed = Math.abs(val - this.#progress) > 1e-4;
    this.#progress = val;
    this.setAttribute('progress', val.toFixed(3));
    if (snapVisual) {
      this.#animProgress = val;
      this.#vel = 0;
      this.#renderFrame();
    } else {
      this.#sync();
    }
    if (changed) {
      this.emit('sg-pata-change', { progress: val });
      if (speak) announce(scrollStatus(val, this.#stops), { from: this });
      this.update();
    }
  }

  #tick = now => {
    this.#raf = 0;
    const still = this.motion === 'still' || this.register === 'quiet';
    if (!this.isConnected || still) {
      this.#animProgress = this.#progress;
      this.#vel = 0;
      delete this.dataset.springing;
      this.#renderFrame();
      return;
    }
    const dt = Math.min(0.1, Math.max(0, (now - this.#lastTs) / 1000));
    this.#lastTs = now;
    const next = stepPata(
      { value: this.#animProgress, velocity: this.#vel },
      this.#progress,
      dt,
      { register: this.register, still },
    );
    this.#animProgress = next.value;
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
      this.#animProgress = this.#progress;
      this.#vel = 0;
      delete this.dataset.springing;
      this.#renderFrame();
      return;
    }
    this.#renderFrame();
    if (Math.abs(this.#progress - this.#animProgress) > 5e-4 || Math.abs(this.#vel) > 3e-3) {
      this.dataset.springing = 'true';
      if (!this.#raf) {
        this.#lastTs = performance.now();
        this.#raf = requestAnimationFrame(this.#tick);
      }
    }
  }

  #renderFrame() {
    if (!this.#built) return;
    const reg = this.register;
    const still = this.motion === 'still' || reg === 'quiet';
    const visP = still ? this.#progress : this.#animProgress;
    const vw = Math.max(240, this.#viewport?.clientWidth || 720);
    const stripW = this.#strip?.scrollWidth || 0;
    const totalLen = Math.max(vw * 2.5, this.#stops.length * 1200);
    const st = pataState({
      progress: visP,
      length: totalLen,
      viewport: vw,
      landmarks: this.#stops,
      coreRadius: 12,
    });

    this.dataset.mode = still ? 'flat' : 'scroll';
    this.dataset.progress = this.#progress.toFixed(2);

    if (this.#strip && !still) {
      if (stripW > vw) {
        const tx = -stripOffset(visP, stripW, vw);
        this.#strip.style.transform = `translateX(${tx.toFixed(2)}px)`;
      } else {
        const pct = this.#stops.length > 1 ? visP * (100 - 100 / this.#stops.length) : 0;
        this.#strip.style.transform = `translateX(${(-pct).toFixed(2)}%)`;
      }
    } else if (this.#strip) {
      this.#strip.style.transform = 'none';
    }

    if (this.#leftRoller) {
      const lw = rollerWidth(st.leftRoller.radius);
      this.#leftRoller.style.setProperty('--sg-roller-w', `${lw}px`);
    }
    if (this.#rightRoller) {
      const rw = rollerWidth(st.rightRoller.radius);
      this.#rightRoller.style.setProperty('--sg-roller-w', `${rw}px`);
    }

    if (this.#leftShadow) {
      this.#leftShadow.style.opacity = st.leftRoller.curlShade.toFixed(2);
    }
    if (this.#rightShadow) {
      this.#rightShadow.style.opacity = st.rightRoller.curlShade.toFixed(2);
    }

    if (this.#range) this.#range.value = String(this.#progress);
    if (this.#btnPrev) this.#btnPrev.disabled = this.#progress <= 0.005;
    if (this.#btnNext) this.#btnNext.disabled = this.#progress >= 0.995;
    if (this.#status) this.#status.textContent = scrollStatus(this.#progress, this.#stops);
  }
}

defineComponent('sg-pata', SgPata);
