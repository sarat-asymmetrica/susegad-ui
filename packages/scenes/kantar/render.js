// Kantar: the canvas renderer.
//
// Draws the tiatr stage: proscenium arch with gold-fringed pelmet, footlights,
// orchestra pit silhouettes, three painted backdrops (church square, dusk beach,
// and balcão at night), heavy red velvet curtain with vertical folds and damped
// ripple wave on landing, and spotlight with singer silhouette.
//
// Pure canvas rendering: no text inside the canvas! Lyrics and scene titles are
// rendered into DOM elements and polite live regions for accessibility.

import {
  stage,
  ink,
  ellipse,
  N,
  rng,
  lerp,
  clamp,
  TAU,
  boil,
} from '../../engine/index.js';
import { house, pelmet, micStand, paintSet } from '../../curtain/painters.js';
import { readColors } from '../../core/colors.js';
import { drawCurtain, hemBreath } from '../../curtain/curtain.js';
import {
  W,
  H,
  OPEN,
  APRON,
  SCENES,
  SONGS,
  nextPhase,
  heroNext,
} from './model.js';


// ── Velvet Curtain, Pelmet, Footlights & Singer ───────────────────────────

function curtain(g, data, t) {
  drawCurtain(g, OPEN, {
    drop: data.curtain,
    t,
    hem: (x, bottom) => bottom + data.rippleAmp * Math.sin((x - OPEN.x0) * 0.03 - Math.max(0, data.landed) * 9) + hemBreath(x, t),
  });
}

function footlights(g, data, t) {
  const warm = (0.7 + 0.3 * (1 - (data.song >= 0 ? 0.6 : 0))) * (1 + data.flicker);
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 11; k++) {
    const x = lerp(OPEN.x0 + 30, OPEN.x1 - 30, k / 10);
    const y = APRON + 14;
    const f = warm * (0.85 + 0.15 * N(t * 2 + k, 3));
    const gr = g.createRadialGradient(x, y, 1, x, y - 30, 90);
    gr.addColorStop(0, `rgba(255,214,140,${0.3 * f})`);
    gr.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = gr;
    g.fillRect(x - 90, y - 120, 180, 150);
  }
  g.restore();
}

/**
 * The singer.
 *
 * She is a gown rather than a statue. The hem swings a beat behind the body,
 * the hips shift on the pulse, and on the refrain the free arm goes out toward
 * the house and the head comes back on the held note. Every value is a pure
 * function of the performance clock, so the same moment always draws the same
 * woman, and every value is zero when the spotlight is off, so quiet and warm
 * are exactly as still as they were.
 */
function singer(g, x, feet, h, t, on, perf) {
  if (on <= 0.001) return;
  const p = perf || {};
  const k = h / 240;
  const swing = (p.hem || 0) * 1.7;
  const lean = (p.lean || 0) * 2;
  const hip = p.hip || 0;
  const waist = 15 + (p.chest || 0) * 26;
  const HEM_W = 54;

  // Model units: dy is height above the feet, dx is offset from her centre.
  const P = (dx, dy) => [x + (dx + hip * (1 - dy / 175) + lean * (1 - dy / 250)) * k, feet - dy * k];

  const path = new Path2D();
  const hemY = 6;
  path.moveTo(...P(-HEM_W + swing, hemY));
  for (let i = 1; i <= 10; i++) {
    const u = i / 10;
    // The hem is a shallow arc, deepest in the middle where the cloth hangs.
    path.lineTo(...P(lerp(-HEM_W, HEM_W, u) + swing, hemY + Math.sin(u * Math.PI) * 9));
  }
  path.lineTo(...P(32 - swing * 0.6, 72));
  path.lineTo(...P(waist, 152));
  path.lineTo(...P(26, 190));
  path.lineTo(...P(17, 202));
  path.lineTo(...P(0, 206));
  path.lineTo(...P(-17, 202));
  path.lineTo(...P(-26, 190));
  path.lineTo(...P(-waist, 152));
  path.lineTo(...P(-32 + swing * 0.6, 72));
  path.closePath();

  const head = P(0, 219);
  const tilt = p.tilt || 0;
  path.ellipse(head[0], head[1], 12 * k, 15 * k, tilt, 0, TAU);
  path.ellipse(
    head[0] - 11 * k * Math.cos(tilt),
    head[1] - 12 * k * Math.sin(tilt),
    6 * k,
    5 * k,
    tilt,
    0,
    TAU
  );

  // Soft shadow cast onto the curtain behind
  g.save();
  g.globalAlpha = 0.28 * on;
  if (g.filter !== undefined) g.filter = 'blur(6px)';
  g.translate(x, feet);
  g.scale(1.25, 1.2);
  g.translate(-x - 30, -feet + 26);
  g.fillStyle = '#2a0508';
  g.fill(path);
  g.restore();

  // The mic stand itself is drawn in every phase, so the singer does not draw it.

  // Singer silhouette with warm rim lighting
  g.save();
  g.globalAlpha = on;
  g.fillStyle = '#1c1420';
  g.fill(path);
  g.clip(path);
  g.globalCompositeOperation = 'lighter';
  const rim = g.createRadialGradient(x + 20, feet - h * 0.7, 10, x + 20, feet - h * 0.7, h * 0.9);
  rim.addColorStop(0, 'rgba(255,200,140,0.25)');
  rim.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = rim;
  g.fillRect(x - h, feet - h * 1.2, h * 2, h * 1.3);
  g.restore();

  // The free arm, out of the gown and toward the house on the refrain.
  const a = p.armOut || 0;
  const shoulder = P(-25, 184);
  const rest = P(-50, 112);
  const out = P(-98, 212);
  const elbow = [
    lerp(lerp(shoulder[0], rest[0], 0.55), lerp(shoulder[0], out[0], 0.4) - 13 * k, a),
    lerp(lerp(shoulder[1], rest[1], 0.5) + 9 * k, shoulder[1] + 5 * k, a),
  ];
  const hand = [lerp(rest[0], out[0], a), lerp(rest[1], out[1], a)];

  g.save();
  g.globalAlpha = on;
  g.strokeStyle = '#1c1420';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 11 * k;
  g.beginPath();
  g.moveTo(shoulder[0], shoulder[1]);
  g.lineTo(elbow[0], elbow[1]);
  g.stroke();
  g.lineWidth = 7.5 * k;
  g.beginPath();
  g.moveTo(elbow[0], elbow[1]);
  g.lineTo(hand[0], hand[1]);
  g.stroke();
  g.restore();

  // The edge of the gown catching the beam, and a bangle at the wrist.
  g.save();
  g.globalAlpha = on * 0.8;
  ink(g, [P(-HEM_W + swing, hemY), P(-32 + swing * 0.6, 72)], {
    width: 1.6,
    color: '#ffcf8a',
    jitter: 0.3,
    seed: boil(t, 6),
    taper: 10,
  });
  g.restore();

  g.fillStyle = `rgba(255,230,170,${0.8 * on})`;
  g.beginPath();
  g.arc(x + 30, feet - h * 0.8, 3, 0, TAU);
  g.fill();
  g.beginPath();
  g.arc(hand[0], hand[1], 3.4 * k, 0, TAU);
  g.fill();
}
/**
 * Dust in the air of a tiatr house: the haze a hall full of footlights and
 * powder leaves behind, and the only reason a beam of light is ever visible.
 */
const HAZE = (() => {
  const r = rng('kantar-haze');
  return Array.from({ length: 26 }, () => ({
    u: r(),
    v: r() * 2 - 1,
    rr: 0.55 + r() * 0.95,
    drift: r() * TAU,
  }));
})();

/**
 * The follow spot.
 *
 * It is aimed from the singer's lagged position, so it trails her the way a spot
 * operator's hand trails a dancer. The lamp is visible up in the bars, and there
 * is haze in the air for the beam to land on.
 */
function spotlight(g, on, x = 600, t = 0) {
  if (on <= 0.001) return;
  const top = 40;
  const poolY = 470;
  const spread = 150;

  g.save();
  // The lamp in the bars.
  g.fillStyle = '#15111a';
  g.fillRect(x - 15, 6, 30, 24);
  g.beginPath();
  g.ellipse(x, 32, 14, 9, 0, 0, TAU);
  g.fill();

  g.globalCompositeOperation = 'lighter';

  // The cone, narrowing from the lamp.
  const cone = g.createLinearGradient(0, top, 0, poolY);
  cone.addColorStop(0, `rgba(255,245,210,${0.2 * on})`);
  cone.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = cone;
  g.beginPath();
  g.moveTo(x - 14, top);
  g.lineTo(x - spread, poolY);
  g.lineTo(x + spread, poolY);
  g.lineTo(x + 14, top);
  g.closePath();
  g.fill();

  // The pool where she is standing.
  const sp = g.createRadialGradient(x, poolY, 20, x, poolY, 200);
  sp.addColorStop(0, `rgba(255,236,190,${0.42 * on})`);
  sp.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = sp;
  g.fillRect(x - 200, poolY - 200, 400, 400);

  // Haze inside the beam only, brightest where the cone is tightest.
  for (const m of HAZE) {
    const w = lerp(14, spread, m.u);
    const px = x + m.v * w;
    const py = lerp(top, poolY, m.u) + Math.sin(t * 0.35 + m.drift) * 5;
    const fade = Math.sin(m.u * Math.PI) * (1 - Math.abs(m.v) * 0.7);
    g.fillStyle = `rgba(255,246,218,${0.22 * on * fade})`;
    g.beginPath();
    g.arc(px, py, m.rr, 0, TAU);
    g.fill();
  }
  g.restore();
}

// ── The house, seen from the back of the auditorium ────────────────────────

/**
 * The front row, seen from behind.
 *
 * Without this the scene is a painting of a stage with nobody in the room to
 * watch it. Each head is on its own phase, because an audience is never in
 * unison, and each one takes a thin rim of stage light along the top.
 */
const FRONT_ROW = [
  { x: 58, y: 818, r: 46, hat: 0, phase: 0.0 },
  { x: 206, y: 806, r: 40, hat: 1, phase: 0.7 },
  { x: 372, y: 824, r: 50, hat: 0, phase: 1.5 },
  { x: 560, y: 800, r: 38, hat: 2, phase: 2.4 },
  { x: 762, y: 820, r: 48, hat: 0, phase: 3.2 },
  { x: 946, y: 808, r: 42, hat: 1, phase: 4.1 },
  { x: 1124, y: 822, r: 46, hat: 0, phase: 4.9 },
];

function audience(g, perf, on) {
  if (on <= 0.001) return;
  const beat = perf.beat || 0;
  const bob = perf.bob || 0;
  const clap = perf.clap || 0;

  FRONT_ROW.forEach((h, i) => {
    const y = h.y + Math.sin((beat + h.phase) * Math.PI) * bob;
    g.save();
    g.fillStyle = '#0b0810';
    g.beginPath();
    g.ellipse(h.x, y, h.r, h.r * 1.02, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(h.x, y + h.r * 1.9, h.r * 1.75, h.r * 1.1, 0, Math.PI, TAU);
    g.fill();
    if (h.hat === 1) {
      g.beginPath();
      g.ellipse(h.x, y - h.r * 0.55, h.r * 1.32, h.r * 0.26, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.ellipse(h.x, y - h.r * 0.88, h.r * 0.54, h.r * 0.4, 0, 0, TAU);
      g.fill();
    }

    // The rim of stage light along the top of the head.
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = `rgba(255,206,138,${0.4 * on})`;
    g.lineWidth = 2.4;
    g.beginPath();
    g.ellipse(h.x, y, h.r, h.r * 1.02, 0, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();

    // A hand going up on the refrain, from one seat only.
    if (h.hat === 2 && clap > 0.02) {
      g.fillStyle = `rgba(255,224,176,${0.45 * on * clap})`;
      const hx = h.x + (i % 2 ? 1 : -1) * (h.r + 14);
      g.beginPath();
      g.ellipse(hx, y - h.r * (0.5 + 1.6 * clap), 7, 9.5, 0, 0, TAU);
      g.fill();
    }
    g.restore();
  });
}

/**
 * The pit, in the same time as the singer: a bow that travels, a cymbal that
 * shivers on the off beat, and a conductor's arm that comes down on one.
 */
function pitMoves(g, perf, on) {
  if (on <= 0.001) return;
  const beat = perf.beat || 0;
  const drive = perf.pitDrive || 0;
  if (drive <= 0.001) return;

  ink(g, [[518, 708], [518 + Math.sin(beat * Math.PI) * 28 * drive, 701]], {
    width: 1.6,
    color: '#c8a25a',
    alpha: 0.5 * on,
    jitter: 0.2,
    seed: 3,
    taper: 4,
  });

  const shiver = Math.max(0, (perf.pit || 0) - 0.8) * 5 * drive;
  g.save();
  g.globalAlpha = 0.5 + 0.4 * shiver;
  g.fillStyle = '#b98a3e';
  g.beginPath();
  g.ellipse(880, 706, 26 + shiver * 3, 5 + shiver, -0.1, 0, TAU);
  g.fill();
  g.restore();

  ink(g, [[640, 702], [640 + Math.sin(beat * Math.PI) * 18 * drive, 662]], {
    width: 2.2,
    color: '#3a3040',
    alpha: 0.85 * on,
    jitter: 0.2,
    seed: 5,
    taper: 3,
  });
}

// ── Main Renderer Factory ─────────────────────────────────────────────────

/**
 * Creates the Kantar canvas renderer under Scene Contract v2.
 *
 * @param {HTMLElement|HTMLCanvasElement} canvasOrHost
 * @param {object} [options={}]
 * @returns {object} Renderer interface
 */
export function createRenderer(canvasOrHost, options = {}) {
  let st;
  const isDirectCanvas = typeof HTMLCanvasElement !== 'undefined' && canvasOrHost instanceof HTMLCanvasElement;

  if (isDirectCanvas) {
    const canvas = canvasOrHost;
    const ctx = canvas.getContext('2d');
    const memo = new Map();
    st = {
      el: canvas.parentElement || canvas,
      canvas,
      ctx,
      W,
      H,
      px: (canvas.width || W) / W,
      memo,
      begin() {
        ctx.setTransform(this.px, 0, 0, this.px, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        return ctx;
      },
      cached(key, draw) {
        if (!memo.has(key)) {
          const c = document.createElement('canvas');
          c.width = canvas.width || W;
          c.height = canvas.height || H;
          const g = c.getContext('2d');
          g.setTransform(this.px, 0, 0, this.px, 0, 0);
          draw(g, this);
          memo.set(key, c);
        }
        return memo.get(key);
      },
      blit(layer, g = ctx) {
        g.drawImage(layer, 0, 0, W, H);
      },
      destroy() {
        memo.clear();
      },
    };
  } else {
    st = stage(canvasOrHost, { W, H });
  }

  const host = canvasOrHost;
  let colors = null;
  let lastKey = '';
  let currentTime = 0;
  let currentRegister = options.register || 'warm';

  // Live accessibility region in DOM for screen readers and subtitles
  let liveRegion = null;
  if (typeof document !== 'undefined') {
    liveRegion = document.createElement('div');
    liveRegion.className = 'vh';
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.setAttribute('role', 'status');
    if (host.appendChild && !isDirectCanvas) {
      host.appendChild(liveRegion);
    }
  }

  function palette() {
    return (colors ??= readColors(host, {
      dark: 'light-dark(#000000, #ffffff)',
    }));
  }
  const isDark = () => palette().dark !== '#000000';

  // Interactive skip on click or Enter in playful
  function skipToNext() {
    if (currentRegister !== 'playful') return;
    const el = options.scene;
    if (el?.params?.hero) {
      // The hero never plays by itself: a click strikes one act, and a click during an act moves it on.
      const { cue, acts } = el.params;
      const next = cue == null ? null : heroNext(currentTime - cue);
      if (next === null) el.set({ cue: currentTime, acts: (acts ?? 0) + 1 });
      else if (typeof options.advance === 'function') options.advance(cue + next - currentTime);
      return;
    }
    const next = nextPhase(currentTime);
    if (typeof options.advance === 'function') {
      options.advance(next - currentTime);
    }
    if (typeof options.invalidate === 'function') {
      options.invalidate();
    }
  }

  const onPointerDown = () => skipToNext();
  // Inside <sg-scene> a click reaches activate() (below); a pointerdown as well would skip two phases per click.
  if (isDirectCanvas) st.canvas.addEventListener('pointerdown', onPointerDown);
  st.canvas.style.cursor = currentRegister === 'playful' ? 'pointer' : 'default';

  // The first paint is the house and the first set, about 100 ms together. Inside <sg-scene> they are painted
  // one slice at a time, each followed by a 1x1 read so the rasteriser works inside its own slice, and
  // sg-ready waits for them; until then render() draws nothing. A bare canvas still paints at once.
  const layerKeys = () => {
    const dark = isDark();
    return [[`house|${dark}`, gg => house(gg, dark)], [`set0|${dark}`, gg => paintSet(gg, 0)]];
  };
  let destroyed = false;
  let warmed = !options.scene;
  const warming = warmed ? Promise.resolve() : (async () => {
    const yieldMain = () => new Promise(r => setTimeout(r, 0));
    for (const [key, draw] of layerKeys()) {
      await yieldMain();
      if (destroyed) return;
      st.cached(key, draw).getContext('2d').getImageData(0, 0, 1, 1);
    }
    warmed = true;
    if (typeof options.invalidate === 'function') options.invalidate();
  })();

  function render(data, frame = {}) {
    if (!warmed) return;
    currentTime = frame.time ?? data.time;
    currentRegister = frame.register ?? data.register;
    st.canvas.style.cursor = currentRegister === 'playful' ? 'pointer' : 'default';

    const t = currentTime;
    const dark = isDark();
    const b = boil(t, 6);
    const perf = data.performance || {};

    // Skip redundant frames when settled
    const key = `${data.curtain.toFixed(3)}|${data.set}|${data.spot.toFixed(2)}|${dark}|${data.settled ? 'settled' : b}`;
    if (key === lastKey && data.settled) return;
    lastKey = key;

    const g = st.begin();

    // 1. Auditorium, Proscenium Arch & Orchestra Pit (cached)
    st.blit(st.cached(`house|${dark}`, gg => house(gg, dark)));

    // 2. Painted Backdrop (cached per set)
    const setIdx = clamp(data.set, 0, SCENES.length - 1);
    st.blit(st.cached(`set${setIdx}|${dark}`, gg => paintSet(gg, setIdx)));

    // 3. Velvet Curtain
    curtain(g, data, t);

    // 4. Gold-fringed Pelmet
    pelmet(g, b);

    // 5. Footlights, breathing with the beat
    footlights(g, data, t);

    // 6. The pit, in the same time as everything else
    pitMoves(g, perf, 1);

    // 7. The empty stand, waiting, whether or not anyone is at it
    micStand(g, 600, APRON + 16, 250, data.curtain > 0.99 ? 0 : 1);

    // 8. Spotlight, aimed from the singer's lagged position, with haze in it
    const spotX = 600 + (perf.hem || 0) * 1.2 * (250 / 240);
    spotlight(g, data.spot, spotX, t);

    // 9. The singer
    if (data.singer) {
      singer(g, 600, APRON + 16, 250, t, data.spot, perf);
    }

    // 10. The front row, nearest the camera, catching the light off the stage
    audience(g, perf, data.curtain > 0.99 ? 0 : 1);

    // 10. Accessible DOM text update (lyrics and scene announcements)
    if (liveRegion) {
      let announcedText = data.sceneTitle;
      if (data.song >= 0 && data.songText) {
        announcedText = `Kantar: ${data.songText}`;
      }
      if (liveRegion.textContent !== announcedText) {
        liveRegion.textContent = announcedText;
      }
    }
  }

  return {
    render,
    ready: warming,
    setRegister(register) {
      currentRegister = register;
      st.canvas.style.cursor = register === 'playful' ? 'pointer' : 'default';
      lastKey = '';
    },
    restyle() {
      colors = null;
      st.memo.clear();
      lastKey = '';
    },
    activate() {
      skipToNext();
    },
    destroy() {
      destroyed = true;
      st.canvas.removeEventListener('pointerdown', onPointerDown);
      liveRegion?.remove();
      st.destroy();
    },
  };
}
