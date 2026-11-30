// Nod: the canvas renderer. Owns every side effect.
//
// quiet    a hairline still: the glass on its saucer, and the phone with a
//          message, a drafted reply and an empty tick
// warm     steam rises from the glass; one exchange plays through: a message,
//          the helper typing, the draft, a finger's nod, sent; then only the
//          steam moves
// playful  the draft waits for you: a click, Enter or Space is the nod; then
//          the next message comes, and the next draft waits
//
// The café, the marble table, the glass's tea and the phone's body are
// painted once into a cached layer. A frame is one blit, the glass's boiling
// outline, the curled steam ribbons, the screen and, when needed, a finger.

import { stage, rng, lerp, TAU, smoothstep, hexToRgb, makeNoise, ink, hatch, ellipse, toPath, grainPattern, N, boil } from '../../engine/index.js';
import { readColors } from '../../core/colors.js';
import { W, H, GLASS, PHONE, SCREEN, BACK, TABLE, thread, fingerAt, streamline } from './model.js';

const mixHex = (a, b, t) => {
  const A = hexToRgb(a), B = hexToRgb(b);
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join('');
};
const half = y => lerp(GLASS.rt, GLASS.rb, (y - GLASS.top) / (GLASS.bottom - GLASS.top));
const trace = (g, pts, close = true) => {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  if (close) g.closePath();
};
const lin = (g, x0, y0, x1, y1, stops) => {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
};
const rad = (g, x0, y0, r0, x1, y1, r1, stops) => {
  const gr = g.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
};

/** Smooth low-res noise wash stretched up: plaster clouding without grainy static. */
function noiseWash(g, x, y, w, h, fn, res = 8) {
  const cw = Math.max(2, Math.round(w / res)), ch = Math.max(2, Math.round(h / res));
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const cg = c.getContext('2d'), img = cg.createImageData(cw, ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const [r, gg, b, a] = fn(x + (i / (cw - 1)) * w, y + (j / (ch - 1)) * h);
    const k = (j * cw + i) * 4;
    img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b;
    img.data[k + 3] = Math.max(0, Math.min(255, Math.round(a * 255)));
  }
  cg.putImageData(img, 0, 0);
  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, x, y, w, h);
  g.restore();
}

/** Soft-edged morning window sunbeam & bar shadow mask, upscaled 4x for penumbra. */
function sunbeamMask() {
  const s = 4, mw = Math.ceil(W / s), mh = Math.ceil(H / s);
  const c = document.createElement('canvas');
  c.width = mw; c.height = mh;
  const g = c.getContext('2d');
  g.scale(1 / s, 1 / s);
  const along = (u, v) => {
    const top = [lerp(30, 390, u), -40];
    const bot = [lerp(180, 620, u), TABLE + 30];
    return [lerp(top[0], bot[0], v), lerp(top[1], bot[1], v)];
  };
  const quad = (u0, u1, v0, v1) => {
    g.beginPath();
    [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].forEach(([u, v], i) => {
      const p = along(u, v);
      i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
    });
    g.closePath();
    g.fill();
  };
  g.fillStyle = '#fff';
  quad(0, 1, 0, 1);
  g.fillStyle = '#000';
  quad(0.32, 0.36, 0, 1);
  quad(0.68, 0.72, 0, 1);
  quad(0, 1, 0.44, 0.48);
  const out = document.createElement('canvas');
  out.width = mw; out.height = mh;
  const og = out.getContext('2d');
  og.filter = 'blur(5px)';
  og.drawImage(c, 0, 0);
  return out;
}

/** Scribble lines standing in for words: humps along a baseline. */
function scribbleLine(x, y, len, h, seed) {
  const r = rng(`s:${seed}`), words = [];
  let cx = x;
  while (cx < x + len - 6) {
    const wl = Math.min(x + len - cx, r.range(12, 34)), seg = [], ph = r() * TAU;
    for (let u = 0; u <= wl; u += 1.4) {
      seg.push([cx + u, y - Math.abs(Math.sin(u * 0.55 + ph)) * h * (0.5 + 0.5 * N(u * 0.1, seed, 2))]);
    }
    words.push(seg);
    cx += wl + r.range(4, 8);
  }
  return words;
}

export function createRenderer(host, { register, invalidate }) {
  const st = stage(host, { W, H });
  let reg = register, colors = null, lastKey = '', epoch = -1, nods = [], pending = false;
  st.onresize = () => { lastKey = ''; invalidate(); };

  function palette() {
    return (colors ??= readColors(host, {
      paper: 'var(--sg-paper, light-dark(#f1ede4, #151a2b))',
      ink: 'var(--sg-ink, light-dark(#1d2742, #ebe5d6))',
      pencil: 'var(--sg-pencil, light-dark(#8e93a6, #6e6a5e))',
      indigo: 'var(--sg-indigo, #2b3a6b)',
      laterite: 'var(--sg-laterite, #b3563a)',
      mango: 'var(--sg-mango, #e4b24c)',
      paddy: 'var(--sg-paddy, #5b8b3b)',
      sea: 'var(--sg-sea, #6f98a8)',
      wall: 'var(--sg-nod-wall, #cfe0d6)',
      tea: 'var(--sg-nod-tea, #c28550)',
      dark: 'light-dark(#000000, #ffffff)',
    }));
  }
  const isDark = () => palette().dark !== '#000000';
  const hair = () => (1.1 * W) / (st.canvas.clientWidth || W);
  const INK = () => (isDark() ? '#e6e2d6' : '#1d2742');
  const tone = (hex, k = 0.45) => (isDark() ? mixHex(hex, palette().paper, k) : hex);

  // ── the café wall, verandah depth & marble table ───────────────────────
  function drawWall(g, dark) {
    const nz = makeNoise(19);
    // Upper lime-washed plaster wall
    g.fillStyle = lin(g, 0, 0, 0, 400, dark
      ? [[0, '#131724'], [0.65, '#191f2f'], [1, '#1f2638']]
      : [[0, '#ece8dc'], [0.55, '#dde5dc'], [1, '#cedad1']]);
    g.fillRect(0, 0, W, 400);
    noiseWash(g, 0, 0, W, 400, (x, y) => {
      const v = nz.fbm(x * 0.004, y * 0.006, 0.4, 3);
      if (dark) return v > 0 ? [48, 58, 82, v * 0.16] : [8, 10, 18, -v * 0.22];
      return v > 0 ? [255, 252, 242, v * 0.24] : [142, 162, 152, -v * 0.14];
    }, 10);

    // Soft corner depth on far right (no hard vertical seam behind the phone)
    g.fillStyle = lin(g, 880, 0, W, 0, [
      [0, 'rgba(0,0,0,0)'],
      [1, dark ? 'rgba(6,8,14,0.34)' : 'rgba(110,126,118,0.14)'],
    ]);
    g.fillRect(880, 0, W - 880, 400);

    // Lower Goan sage-verdigris dado + wainscoting panel recesses
    g.fillStyle = lin(g, 0, 400, 0, BACK, dark
      ? [[0, '#1d2b2e'], [0.5, '#172326'], [1, '#121b1e']]
      : [[0, '#8ba79c'], [0.5, '#7c988d'], [1, '#6c877c']]);
    g.fillRect(0, 400, W, BACK - 400);
    // Subtle plaster/brush modulation on dado
    noiseWash(g, 0, 400, W, BACK - 400, (x, y) => {
      const v = nz.fbm(x * 0.007, y * 0.014, 1.7, 3);
      return v > 0
        ? [255, 250, 238, v * (dark ? 0.05 : 0.10)]
        : [20, 38, 36, -v * (dark ? 0.18 : 0.12)];
    }, 8);

    // Recessed dado wainscoting panels
    for (const [px, pw] of [[36, 460], [526, 424], [980, 184]]) {
      const py = 424, ph = 78;
      g.fillStyle = dark ? 'rgba(0,0,0,0.16)' : 'rgba(42,68,62,0.12)';
      g.fillRect(px, py, pw, ph);
      g.strokeStyle = dark ? 'rgba(255,235,200,0.06)' : 'rgba(255,252,244,0.28)';
      g.lineWidth = 1.1;
      g.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    }

    // Moulded dado rail (y = 392..404) with lit top bevel and underside AO shadow
    g.fillStyle = dark ? '#2b383c' : '#a9bfb5';
    g.fillRect(0, 392, W, 12);
    g.fillStyle = dark ? 'rgba(255,215,155,0.14)' : 'rgba(255,252,244,0.65)';
    g.fillRect(0, 392, W, 2.5);
    g.fillStyle = lin(g, 0, 404, 0, 416, [
      [0, dark ? 'rgba(0,0,0,0.45)' : 'rgba(32,52,48,0.22)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    g.fillRect(0, 404, W, 12);
    ink(g, [[0, 392], [W, 392]], { width: 0.9, color: INK(), alpha: 0.35, jitter: 0.4, seed: 3, taper: 0 });
    ink(g, [[0, 404], [W, 404]], { width: 1.1, color: INK(), alpha: 0.45, jitter: 0.5, seed: 4, taper: 0 });
  }

  function drawMarbleTable(g, dark) {
    // Tabletop plane (BACK..TABLE)
    g.fillStyle = lin(g, 0, BACK, W, TABLE, dark
      ? [[0, '#2a2e38'], [0.48, '#232731'], [1, '#191c25']]
      : [[0, '#f5f1e8'], [0.55, '#ece6da'], [1, '#ded7ca']]);
    g.fillRect(0, BACK, W, TABLE - BACK);

    // Subtle cloudy mineral depth in the stone
    const nz = makeNoise(47);
    noiseWash(g, 0, BACK, W, TABLE - BACK, (x, y) => {
      const v = nz.fbm(x * 0.008, y * 0.022, 0.7, 3);
      if (dark) return v > 0 ? [90, 96, 114, v * 0.14] : [10, 12, 18, -v * 0.18];
      return v > 0 ? [255, 253, 248, v * 0.25] : [165, 156, 142, -v * 0.12];
    }, 8);

    // Organic branching marble veins (foreshortened along perspective)
    const r = rng('veins');
    for (let i = 0; i < 20; i++) {
      const y0 = BACK + r.range(6, TABLE - BACK - 8);
      const xStart = r.range(-60, 420);
      const xEnd = Math.min(W + 20, xStart + r.range(260, 920));
      const pts = [];
      for (let x = xStart; x <= xEnd; x += 14) {
        const drift = N(x * 0.0085, i * 1.7, 3) * 14 + N(x * 0.024, i * 3.1, 2) * 3.5;
        pts.push([x, clampY(y0 + drift)]);
      }
      // Broad milky mineral shadow around primary veins
      if (i % 3 === 0) {
        ink(g, pts, {
          width: r.range(3.2, 5.5),
          color: dark ? '#4d5466' : '#cfc8ba',
          alpha: dark ? 0.10 : 0.16,
          jitter: 0.4, seed: i + 50, taper: 40,
        });
      }
      ink(g, pts, {
        width: r.range(0.45, 1.05),
        color: dark ? (i % 4 === 0 ? '#786b58' : '#656c7d') : (i % 4 === 0 ? '#a89b88' : '#8d8c89'),
        alpha: dark ? 0.26 : 0.34,
        jitter: 0.7, seed: i, taper: 28,
      });
    }

    // Wall-table ambient occlusion crease
    g.fillStyle = lin(g, 0, BACK, 0, BACK + 22, [
      [0, dark ? 'rgba(0,0,0,0.52)' : 'rgba(55,48,40,0.22)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    g.fillRect(0, BACK, W, 22);

    // Bullnose / bevelled marble front edge (TABLE..TABLE+26)
    g.fillStyle = lin(g, 0, TABLE, 0, TABLE + 26, dark
      ? [[0, '#3e4452'], [0.22, '#2a2f3a'], [0.8, '#1a1e26'], [1, '#10131a']]
      : [[0, '#fbf8f1'], [0.18, '#dcd6ca'], [0.78, '#c5beb0'], [1, '#a7a092']]);
    g.fillRect(0, TABLE, W, 26);
    hatch(g, [[0, TABLE + 5], [W, TABLE + 5], [W, TABLE + 26], [0, TABLE + 26]], {
      angle: -0.04, spacing: 3.4, width: 0.5,
      color: dark ? '#080a10' : '#4a4339',
      alpha: dark ? 0.22 : 0.14, seed: 7,
    });
    ink(g, [[0, BACK], [W, BACK]], { width: 1.0, color: INK(), alpha: 0.45, jitter: 0.5, seed: 8, taper: 0 });
    ink(g, [[0, TABLE], [W, TABLE]], { width: 1.2, color: INK(), alpha: 0.55, jitter: 0.4, seed: 9, taper: 0 });
    ink(g, [[0, TABLE + 26], [W, TABLE + 26]], { width: 1.3, color: INK(), alpha: 0.72, jitter: 0.4, seed: 10, taper: 0 });

    // Under-table shaded interior + subtle pedestal silhouette
    g.fillStyle = lin(g, 0, TABLE + 26, 0, H, dark
      ? [[0, '#07090f'], [0.4, '#0c0f18'], [1, '#090b12']]
      : [[0, '#4a3d31'], [0.35, '#625345'], [1, '#504236']]);
    g.fillRect(0, TABLE + 26, W, H - TABLE - 26);
    // Subtle cast-iron table apron & pedestal leg in deep shadow
    g.fillStyle = dark ? 'rgba(0,0,0,0.45)' : 'rgba(30,20,12,0.28)';
    g.fillRect(0, TABLE + 26, W, 10);
    g.beginPath();
    g.moveTo(548, TABLE + 26); g.lineTo(648, TABLE + 26);
    g.lineTo(632, H); g.lineTo(564, H);
    g.closePath();
    g.fill();
  }
  const clampY = y => Math.max(BACK + 3, Math.min(TABLE - 3, y));

  function drawLighting(g, dark) {
    if (!dark) {
      // Soft diagonal morning sunbeam from upper-left verandah window
      g.save();
      g.globalCompositeOperation = 'screen';
      g.globalAlpha = 0.26;
      const mask = sunbeamMask();
      g.drawImage(mask, 0, 0, W, H);
      g.restore();
      const lg = lin(g, 0, 0, W * 0.85, TABLE, [
        [0, 'rgba(255,248,225,0.24)'],
        [0.45, 'rgba(255,244,210,0.08)'],
        [1, 'rgba(255,244,210,0)'],
      ]);
      g.fillStyle = lg;
      g.fillRect(0, 0, W, TABLE);
    } else {
      // Genuine atmospheric evening café: warm amber pendant glow over the chai + cool twilight spill
      g.save();
      g.globalCompositeOperation = 'lighter';
      const lamp = rad(g, 310, -20, 20, 310, 260, 620, [
        [0, 'rgba(255,184,96,0.24)'],
        [0.42, 'rgba(240,150,70,0.11)'],
        [1, 'rgba(240,140,60,0)'],
      ]);
      g.fillStyle = lamp;
      g.fillRect(0, 0, W, TABLE);
      // Warm amber pool on the marble under the lamp & chai glass
      const pool = rad(g, GLASS.cx + 15, GLASS.bottom - 10, 12, GLASS.cx + 15, GLASS.bottom - 10, 270, [
        [0, 'rgba(255,185,105,0.16)'],
        [0.5, 'rgba(225,145,65,0.07)'],
        [1, 'rgba(225,145,65,0)'],
      ]);
      g.fillStyle = pool;
      g.fillRect(0, BACK, W, TABLE - BACK);
      // Soft cool-warm screen luminescence spilling onto the marble around the phone stand
      const glow = rad(g, PHONE.x + PHONE.w * 0.5, PHONE.y + PHONE.h, 10, PHONE.x + PHONE.w * 0.5, PHONE.y + PHONE.h + 10, 210, [
        [0, 'rgba(180,210,225,0.14)'],
        [0.55, 'rgba(140,175,195,0.05)'],
        [1, 'rgba(140,175,195,0)'],
      ]);
      g.fillStyle = glow;
      g.fillRect(PHONE.x - 160, BACK, PHONE.w + 320, TABLE - BACK);
      g.restore();
    }
  }

  function cafe(g, mode) {
    const c = palette(), dark = isDark(), hw = hair();
    if (mode === 'hair') {
      g.fillStyle = c.paper;
      g.fillRect(0, 0, W, H);
      g.strokeStyle = c.pencil;
      g.lineWidth = hw * 0.85;
      g.beginPath();
      g.moveTo(0, 392); g.lineTo(W, 392);
      g.moveTo(0, 404); g.lineTo(W, 404);
      g.moveTo(0, BACK); g.lineTo(W, BACK);
      g.moveTo(0, TABLE); g.lineTo(W, TABLE);
      g.moveTo(0, TABLE + 26); g.lineTo(W, TABLE + 26);
      g.stroke();
      saucer(g, mode);
      glassStill(g, mode);
      stand(g, mode);
      phoneBody(g, mode);
      return;
    }
    drawWall(g, dark);
    drawMarbleTable(g, dark);
    drawLighting(g, dark);
    saucer(g, mode);
    glassStill(g, mode);
    stand(g, mode);
    phoneBody(g, mode);
    // One subtle handmade paper tooth pass over the entire cached background
    g.save();
    g.globalAlpha = dark ? 0.045 : 0.05;
    g.fillStyle = grainPattern(g, dark ? '#080a10' : '#3a2f22', { lo: 0, hi: 0.85 });
    g.fillRect(0, 0, W, H);
    g.restore();
  }

  // ── ceramic saucer & fluted cutting-chai glass ─────────────────────────
  function saucer(g, mode) {
    const c = palette(), dark = isDark(), { cx, bottom } = GLASS;
    const sy = bottom + 2, rx = 96, ry = 16;
    if (mode === 'hair') {
      g.strokeStyle = c.ink;
      g.lineWidth = hair();
      g.beginPath(); g.ellipse(cx, sy, rx, ry, 0, 0, TAU); g.stroke();
      g.strokeStyle = c.pencil;
      g.beginPath(); g.ellipse(cx, sy - 1, 60, 9.5, 0, 0, TAU); g.stroke();
      return;
    }
    // Cast elliptical shadow extending down-right from upper-left light
    g.save();
    g.fillStyle = rad(g, cx + 22, sy + 6, 20, cx + 38, sy + 7, 130, [
      [0, dark ? 'rgba(0,0,0,0.58)' : 'rgba(42,32,22,0.28)'],
      [0.6, dark ? 'rgba(0,0,0,0.28)' : 'rgba(42,32,22,0.12)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    g.beginPath(); g.ellipse(cx + 38, sy + 7, 126, 15, 0, 0, TAU); g.fill();
    // Tight contact shadow directly beneath saucer foot
    g.fillStyle = dark ? 'rgba(0,0,0,0.72)' : 'rgba(30,22,14,0.34)';
    g.beginPath(); g.ellipse(cx + 4, sy + 9, 66, 7.5, 0, 0, TAU); g.fill();

    // Amber refracted tea caustic on the marble to the right of the saucer
    g.fillStyle = rad(g, cx + 108, sy + 5, 4, cx + 118, sy + 6, 46, [
      [0, dark ? 'rgba(235,148,62,0.26)' : 'rgba(225,148,64,0.22)'],
      [1, 'rgba(225,148,64,0)'],
    ]);
    g.beginPath(); g.ellipse(cx + 114, sy + 6, 44, 8, 0, 0, TAU); g.fill();

    // Saucer outer belly
    g.fillStyle = lin(g, cx - rx, sy, cx + rx, sy, dark
      ? [[0, '#625e58'], [0.45, '#434244'], [1, '#25262c']]
      : [[0, '#fbf8f1'], [0.55, '#dcd5c7'], [1, '#b7afa1']]);
    g.beginPath();
    g.ellipse(cx, sy, rx, ry, 0, 0, Math.PI);
    g.bezierCurveTo(cx - rx * 0.72, sy + 14, cx + rx * 0.72, sy + 14, cx + rx, sy);
    g.closePath();
    g.fill();

    // Saucer upper rim & glazed dish
    g.fillStyle = lin(g, cx - rx, sy - ry, cx + rx, sy + ry, dark
      ? [[0, '#726b62'], [0.4, '#4d4c4e'], [1, '#2d2f36']]
      : [[0, '#ffffff'], [0.45, '#f2ede3'], [1, '#d3cbbd']]);
    g.beginPath(); g.ellipse(cx, sy, rx, ry, 0, 0, TAU); g.fill();

    // Recessed inner well
    g.fillStyle = lin(g, cx - 58, sy, cx + 58, sy, dark
      ? [[0, '#37363a'], [0.6, '#484545'], [1, '#58524c']]
      : [[0, '#cec6b7'], [0.6, '#e5dfd3'], [1, '#f4efe5']]);
    g.beginPath(); g.ellipse(cx, sy + 0.5, 60, 9.5, 0, 0, TAU); g.fill();

    // Subtle tea ring stain inside the saucer well
    g.strokeStyle = dark ? 'rgba(185,115,52,0.24)' : 'rgba(155,95,42,0.20)';
    g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(cx + 8, sy + 1, 52, 7.5, 0, -0.3, 1.3); g.stroke();

    // Lit left ceramic rim specular & subtle glazed edge
    g.strokeStyle = dark ? 'rgba(255,235,205,0.24)' : 'rgba(255,255,255,0.85)';
    g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(cx, sy, rx - 1, ry - 0.5, 0, Math.PI * 0.65, Math.PI * 1.45); g.stroke();
    ink(g, ellipse(cx, sy, rx, ry, { n: 44 }), {
      width: 1.0,
      color: dark ? '#8d877e' : INK(),
      alpha: dark ? 0.32 : 0.42,
      closed: true, jitter: 0.3, seed: 22,
    });
    g.restore();
  }

  /** The glass's tea, heavy bottom and fluted refractions: painted once into cache. */
  function glassStill(g, mode) {
    const c = palette(), dark = isDark(), { cx, top, bottom, rt, rb, level } = GLASS;
    if (mode === 'hair') return;

    const glassBot = bottom - 2;
    const liqBot = bottom - 18;
    const rl = half(level) - 3;
    const rlb = half(liqBot) - 3;

    // Contact shadow of the glass foot in the saucer well
    g.fillStyle = dark ? 'rgba(0,0,0,0.65)' : 'rgba(42,26,12,0.32)';
    g.beginPath(); g.ellipse(cx + 3, glassBot + 1, rb + 2, 6.5, 0, 0, TAU); g.fill();

    // Heavy glass base refraction (bottom - 18 .. bottom - 2)
    const basePoly = [
      [cx - rlb - 1, liqBot], [cx + rlb + 1, liqBot],
      [cx + rb - 1, glassBot - 4],
      ...ellipse(cx, glassBot - 4, rb - 1, 6, { start: 0, end: Math.PI, n: 18 }).slice(1, -1),
      [cx - rb + 1, glassBot - 4],
    ];
    g.save();
    g.fillStyle = lin(g, cx - rb, 0, cx + rb, 0, dark
      ? [[0, 'rgba(255,205,140,0.36)'], [0.45, 'rgba(180,145,105,0.28)'], [1, 'rgba(70,78,94,0.42)']]
      : [[0, 'rgba(246,244,238,0.82)'], [0.45, 'rgba(218,224,224,0.65)'], [1, 'rgba(165,174,178,0.68)']]);
    trace(g, basePoly); g.fill();
    // Warm amber internal reflection at the bottom of the heavy base
    g.fillStyle = lin(g, 0, liqBot, 0, glassBot, [
      [0, dark ? 'rgba(220,130,52,0.52)' : 'rgba(195,125,58,0.38)'],
      [1, 'rgba(195,125,58,0)'],
    ]);
    g.beginPath(); g.ellipse(cx, liqBot + 3, rlb - 3, 5, 0, 0, TAU); g.fill();

    // Masala-chai liquid body (smooth multi-stop amber gradient, zero grainy static)
    const liqPoly = [
      [cx - rl, level], [cx + rl, level],
      [cx + rlb, liqBot],
      ...ellipse(cx, liqBot, rlb, 5.5, { start: 0, end: Math.PI, n: 18 }).slice(1, -1),
      [cx - rlb, liqBot],
    ];
    g.save();
    trace(g, liqPoly); g.clip();
    const teaBase = tone(c.tea, 0.25);
    g.fillStyle = lin(g, cx - rl, level, cx + rl, liqBot, dark
      ? [[0, '#de9348'], [0.42, '#a85e26'], [0.85, '#6e3814'], [1, '#4b240c']]
      : [[0, mixHex(teaBase, '#f0be82', 0.42)], [0.45, teaBase], [0.85, '#8a5226'], [1, '#683a19']]);
    g.fillRect(cx - rl - 4, level - 4, rl * 2 + 8, liqBot - level + 16);

    // Subtle vertical flute light-bands refracted through the warm chai
    const fluteTop = top + 74;
    for (let k = 1; k <= 7; k++) {
      const th = Math.PI * (k / 8);
      const xTop = cx - Math.cos(th) * (half(fluteTop) - 2);
      const xBot = cx - Math.cos(th) * (half(liqBot) - 2);
      g.strokeStyle = k <= 3
        ? (dark ? 'rgba(255,216,158,0.22)' : 'rgba(255,240,210,0.26)')
        : (dark ? 'rgba(30,12,4,0.22)' : 'rgba(84,42,14,0.16)');
      g.lineWidth = k <= 3 ? 4.5 : 3.5;
      g.beginPath();
      g.moveTo(xTop + 2, fluteTop);
      g.lineTo(xBot + 2, liqBot);
      g.stroke();
    }
    // Deep spiced-tea depth shading near bottom and right edge
    g.fillStyle = lin(g, 0, level + 40, 0, liqBot + 6, [
      [0, 'rgba(60,26,8,0)'],
      [1, dark ? 'rgba(28,10,2,0.45)' : 'rgba(72,34,10,0.28)'],
    ]);
    g.fillRect(cx - rl - 4, level, rl * 2 + 8, liqBot - level + 12);
    g.restore();

    // Meniscus & frothy cardamom-chai foam rim
    g.fillStyle = lin(g, cx - rl, level, cx + rl, level, dark
      ? [[0, '#ecc28b'], [0.55, '#c48f56'], [1, '#855830']]
      : [[0, '#f4dfc0'], [0.55, '#dfbe91'], [1, '#b88958']]);
    g.beginPath(); g.ellipse(cx, level, rl, 6.2, 0, 0, TAU); g.fill();
    // Thin creamy foam ring along the glass wall
    g.strokeStyle = dark ? 'rgba(255,232,195,0.48)' : 'rgba(255,248,236,0.72)';
    g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(cx, level, rl - 1, 5.4, 0, 0, TAU); g.stroke();

    // Upper empty glass wall tint + cool bounce highlight
    const upperGlass = [[cx - rt, top], [cx + rt, top], [cx + half(level), level], [cx - half(level), level]];
    g.fillStyle = lin(g, cx - rt, top, cx + rt, top, dark
      ? [[0, 'rgba(255,220,170,0.18)'], [0.3, 'rgba(200,215,230,0.06)'], [1, 'rgba(130,155,180,0.12)']]
      : [[0, 'rgba(255,255,255,0.34)'], [0.35, 'rgba(210,226,228,0.12)'], [1, 'rgba(165,185,190,0.20)']]);
    trace(g, upperGlass); g.fill();

    // Fluted glass ribs (highlight + bevel pair on each rib)
    for (let k = 1; k <= 7; k++) {
      const th = Math.PI * (k / 8);
      const pts = [], hiPts = [];
      for (let y = liqBot; y >= fluteTop; y -= 8) {
        const x = cx - Math.cos(th) * (half(y) - 2);
        const yy = y + Math.sin(th) * 4;
        pts.push([x, yy]);
        hiPts.push([x - 2.2, yy]);
      }
      ink(g, hiPts, {
        width: 1.5, color: dark ? '#ffe6c4' : '#ffffff',
        alpha: k <= 4 ? (dark ? 0.34 : 0.45) : 0.16, jitter: 0.2, seed: 30 + k, taper: 20,
      });
      ink(g, pts, {
        width: 0.9, color: INK(), alpha: dark ? 0.22 : 0.24, jitter: 0.3, seed: 50 + k, taper: 24,
      });
    }

    // Main sunlit specular reflection ribbon along left glass wall
    ink(g, [[cx - rt + 13, top + 16], [cx - rb + 10, glassBot - 16]], {
      width: 4.2, color: dark ? '#ffe8c8' : '#ffffff', alpha: dark ? 0.48 : 0.72, jitter: 0.25, seed: 40, taper: 18,
    });
    ink(g, [[cx - rt + 22, top + 20], [cx - rt + 20, top + 60]], {
      width: 1.8, color: dark ? '#ffe8c8' : '#ffffff', alpha: dark ? 0.36 : 0.58, jitter: 0.2, seed: 41, taper: 8,
    });
    // Soft right-rim cool bounce highlight
    ink(g, [[cx + rt - 10, top + 22], [cx + rb - 9, glassBot - 22]], {
      width: 2.0, color: dark ? '#9ab4cc' : '#f2f7f8', alpha: dark ? 0.22 : 0.36, jitter: 0.2, seed: 42, taper: 14,
    });
    g.restore();
  }

  /** The glass's ink outline, redrawn with a gentle paper-boil on twos. */
  function glassInk(g, b, mode) {
    const c = palette(), { cx, top, bottom, rt, rb } = GLASS;
    const glassBot = bottom - 2;
    if (mode === 'hair') {
      g.strokeStyle = c.ink;
      g.lineWidth = hair();
      g.beginPath();
      g.moveTo(cx - rt, top); g.lineTo(cx - rb, glassBot - 4);
      g.moveTo(cx + rt, top); g.lineTo(cx + rb, glassBot - 4);
      g.stroke();
      g.beginPath(); g.ellipse(cx, top, rt, 8, 0, 0, TAU); g.stroke();
      g.beginPath(); g.ellipse(cx, glassBot - 4, rb, 6, 0, 0, Math.PI); g.stroke();
      g.strokeStyle = c.pencil;
      g.beginPath(); g.ellipse(cx, GLASS.level, half(GLASS.level) - 2, 6, 0, 0, TAU); g.stroke();
      for (let k = 1; k <= 7; k++) {
        const th = Math.PI * (k / 8);
        g.beginPath();
        g.moveTo(cx - Math.cos(th) * (half(bottom - 18) - 2), bottom - 18);
        g.lineTo(cx - Math.cos(th) * (half(top + 74) - 2), top + 74);
        g.stroke();
      }
      return;
    }
    const o = { width: 1.85, color: INK(), alpha: 0.85, jitter: 0.55, seed: b };
    ink(g, [[cx - rt, top], [cx - rb, glassBot - 4]], { ...o, seed: b + 1 });
    ink(g, [[cx + rt, top], [cx + rb, glassBot - 4]], { ...o, seed: b + 2 });
    ink(g, ellipse(cx, glassBot - 4, rb, 6, { start: 0, end: Math.PI, n: 24 }), { ...o, seed: b + 3 });
    ink(g, ellipse(cx, top, rt, 8, { n: 48 }), { ...o, width: 1.5, closed: true, seed: b + 4 });
  }

  /** Soft, layered translucent curling vapour wisps (never harsh dashed wires). */
  function steam(g, wisps, t, calm) {
    const dark = isDark();
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const w of wisps) {
      const pts = streamline(w.x, GLASS.level - 6, t, w.i * 0.37, 110, 2.4, 0.6);
      const step = 2.4, head = Math.min(pts.length - 1, Math.floor((w.age * 42) / step));
      const tail = Math.max(0, head - Math.floor((86 * (0.7 + 0.5 * (w.age / w.life))) / step));
      const win = pts.slice(tail, head + 1);
      if (win.length < 4) continue;
      const [mx, my] = win[win.length >> 1];
      const quiet = calm.some(r => mx > r.x - 30 && mx < r.x + r.w + 30 && my > r.y - 30 && my < r.y + r.h + 30);
      const a = w.alpha * (quiet ? 0.15 : 1);
      // Draw soft multi-stop ribbon segments so ends feather cleanly to zero
      const n = win.length - 1;
      for (let i = 0; i < n; i += 2) {
        const u = (i + 1) / n;
        const env = Math.sin(Math.PI * u);
        const j = Math.min(n, i + 2);
        const [x0, y0] = win[i], [x1, y1] = win[j];
        // Outer soft vapour plume
        g.strokeStyle = dark ? `rgba(255,226,184,${(a * env * 0.24).toFixed(3)})` : `rgba(255,252,244,${(a * env * 0.48).toFixed(3)})`;
        g.lineWidth = 8.5 * (0.55 + 0.55 * u);
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        // Subtle cool-shadow filament for contrast against sunlit plaster
        g.strokeStyle = dark ? `rgba(255,244,220,${(a * env * 0.36).toFixed(3)})` : `rgba(98,112,128,${(a * env * 0.36).toFixed(3)})`;
        g.lineWidth = 2.1 * (0.6 + 0.4 * env);
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      }
    }
    g.restore();
  }

  // ── carved teak stand & bevelled dark-slate phone ────────────────────────
  function stand(g, mode) {
    const c = palette(), dark = isDark();
    const x0 = PHONE.x + 18, x1 = PHONE.x + PHONE.w - 18, base = PHONE.y + PHONE.h + 16;
    const block = [[x0 - 18, base], [x1 + 18, base], [x1 + 8, base - 46], [x0 - 8, base - 46]];
    if (mode === 'hair') {
      g.fillStyle = c.paper;
      trace(g, block); g.fill();
      g.strokeStyle = c.ink; g.lineWidth = hair(); g.stroke();
      return;
    }
    // Soft cast shadow onto marble to the right + tight contact shadow
    g.fillStyle = rad(g, (x0 + x1) / 2 + 26, base + 4, 20, (x0 + x1) / 2 + 28, base + 4, 155, [
      [0, dark ? 'rgba(0,0,0,0.62)' : 'rgba(38,24,12,0.28)'],
      [0.65, dark ? 'rgba(0,0,0,0.26)' : 'rgba(38,24,12,0.10)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    g.beginPath(); g.ellipse((x0 + x1) / 2 + 28, base + 4, 150, 12, 0, 0, TAU); g.fill();
    g.fillStyle = dark ? 'rgba(0,0,0,0.74)' : 'rgba(30,18,8,0.36)';
    g.fillRect(x0 - 14, base - 2, x1 - x0 + 32, 6);

    // Carved teak cradle body with directional wood shading
    g.fillStyle = lin(g, x0 - 18, base - 46, x1 + 18, base, dark
      ? [[0, '#5a3a22'], [0.45, '#3c2514'], [1, '#231409']]
      : [[0, '#a67142'], [0.45, '#82522c'], [1, '#583318']]);
    trace(g, block); g.fill();
    hatch(g, block, {
      angle: 0.04, spacing: 2.8, seg: [26, 70], width: 0.65,
      color: dark ? '#120804' : '#3a1e0c', alpha: 0.34, seed: 12,
    });
    // Chamfered sunlit top-left bevel catchlight
    ink(g, [[x0 - 8, base - 46], [x1 + 8, base - 46]], {
      width: 1.5, color: dark ? '#8a5d3b' : '#d6a472', alpha: 0.65, jitter: 0.2, seed: 14, taper: 8,
    });
    ink(g, [[x0 - 18, base], [x0 - 8, base - 46]], {
      width: 1.4, color: dark ? '#7e5435' : '#c6915f', alpha: 0.55, jitter: 0.2, seed: 15, taper: 6,
    });
    // Recessed cradle slot shadow
    g.fillStyle = dark ? 'rgba(0,0,0,0.55)' : 'rgba(30,14,4,0.38)';
    g.fillRect(PHONE.x + 8, base - 32, PHONE.w - 16, 12);
    ink(g, block, { width: 1.15, color: INK(), alpha: 0.65, closed: true, jitter: 0.35, seed: 13 });
  }

  function phoneBody(g, mode) {
    const c = palette(), dark = isDark(), { x, y, w, h, r } = PHONE;
    if (mode === 'hair') {
      g.fillStyle = c.paper; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
      g.strokeStyle = c.ink; g.lineWidth = hair(); g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
      g.beginPath(); g.roundRect(SCREEN.x, y + 12, SCREEN.w, h - 24, r - 10); g.stroke();
      return;
    }
    // Soft directional shadow cast to the lower-right onto the stand & wall
    g.fillStyle = dark ? 'rgba(0,0,0,0.45)' : 'rgba(28,20,12,0.22)';
    g.beginPath(); g.roundRect(x + 12, y + 12, w, h, r); g.fill();
    // Side hardware power button on the right edge
    g.fillStyle = '#383e49';
    g.beginPath(); g.roundRect(x + w - 1, y + 128, 4, 46, 2); g.fill();

    // Outer chamfered dark-slate metallic shell
    g.fillStyle = lin(g, x, y, x + w, y + h, [
      [0, '#444b57'],
      [0.18, '#282c34'],
      [0.82, '#1d2027'],
      [1, '#12141a'],
    ]);
    g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();

    // Inner matte bezel
    g.fillStyle = lin(g, x + 4, y + 4, x + w - 4, y + h - 4, [
      [0, '#2c313b'],
      [0.5, '#20242c'],
      [1, '#161920'],
    ]);
    g.beginPath(); g.roundRect(x + 3.5, y + 3.5, w - 7, h - 7, r - 3); g.fill();

    // Metallic rim catchlight on the upper-left bevel
    g.strokeStyle = 'rgba(215,225,240,0.34)';
    g.lineWidth = 1.3;
    g.beginPath(); g.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, r - 1.5); g.stroke();

    // Top speaker slot & camera lens glint
    const cx = x + w / 2;
    g.fillStyle = '#12151b';
    g.beginPath(); g.roundRect(cx - 22, y + 23, 44, 4.5, 2.25); g.fill();
    g.beginPath(); g.arc(cx + 34, y + 25.2, 3.2, 0, TAU); g.fill();
    g.fillStyle = 'rgba(130,170,210,0.45)';
    g.beginPath(); g.arc(cx + 33.3, y + 24.5, 1.1, 0, TAU); g.fill();

    // Warm paper screen backing (recessed slightly inside bezel)
    g.fillStyle = dark ? '#161a24' : '#f5f2ea';
    g.beginPath(); g.roundRect(SCREEN.x, y + 12, SCREEN.w, h - 24, r - 10); g.fill();
    g.strokeStyle = dark ? 'rgba(0,0,0,0.6)' : 'rgba(30,28,24,0.22)';
    g.lineWidth = 1;
    g.beginPath(); g.roundRect(SCREEN.x, y + 12, SCREEN.w, h - 24, r - 10); g.stroke();
  }

  // ── the screen ─────────────────────────────────────────────────────────
  function bubbleSize(b) { return { w: SCREEN.w * 0.74, h: 16 + b.lines * 14 }; }
  function layout(th, talk) {
    const items = [];
    for (const b of talk.history) items.push({ kind: b.who === 'them' ? 'ask' : 'reply', b, age: 99 });
    for (const q of th.bubbles) {
      const ex = talk.exchanges[q.ex % talk.exchanges.length];
      items.push({ kind: q.kind, b: q.kind === 'ask' ? ex.ask : ex.reply, age: q.age });
    }
    if (th.typing) items.push({ kind: 'typing', age: 0 });
    if (th.draft) {
      const ex = talk.exchanges[th.draft.ex % talk.exchanges.length];
      items.push({ kind: 'draft', b: ex.reply, age: th.draft.age, ticked: th.draft.ticked });
    }
    let y = SCREEN.y + SCREEN.h - 50;
    const out = [];
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      const h = it.kind === 'typing' ? 28 : bubbleSize(it.b).h + (it.kind === 'draft' ? 26 : 0);
      const slide = it.age < 0.35 ? (1 - smoothstep(0, 0.35, it.age)) * 18 : 0;
      y -= h;
      out.unshift({ ...it, y: y + slide, h, alpha: smoothstep(0, 0.3, it.age) });
      y -= 10;
    }
    return out;
  }
  const tickAt = it => ({ x: SCREEN.x + SCREEN.w - 30, y: it.y + it.h - 15 });

  function screen(g, th, talk, mode, tq) {
    const c = palette(), dark = isDark(), hairline = mode === 'hair', hw = hair();
    g.save();
    g.beginPath(); g.roundRect(SCREEN.x, PHONE.y + 12, SCREEN.w, PHONE.h - 24, PHONE.r - 10); g.clip();

    // Header bar + avatar portrait medallion
    if (!hairline) {
      g.fillStyle = dark ? '#202532' : '#eae4d7';
      g.fillRect(SCREEN.x, PHONE.y + 12, SCREEN.w, 50);
      g.fillStyle = dark ? 'rgba(0,0,0,0.35)' : 'rgba(40,32,22,0.08)';
      g.fillRect(SCREEN.x, PHONE.y + 61, SCREEN.w, 1.5);
    } else {
      g.strokeStyle = c.pencil; g.lineWidth = hw;
      g.beginPath(); g.moveTo(SCREEN.x, PHONE.y + 62); g.lineTo(SCREEN.x + SCREEN.w, PHONE.y + 62); g.stroke();
    }
    const ax = SCREEN.x + 28, ay = PHONE.y + 39;
    g.beginPath(); g.arc(ax, ay, 12.5, 0, TAU);
    if (hairline) {
      g.strokeStyle = c.ink; g.stroke();
    } else {
      g.fillStyle = tone(c.laterite, 0.25); g.fill();
      g.fillStyle = dark ? 'rgba(255,240,225,0.42)' : 'rgba(255,248,238,0.68)';
      g.beginPath(); g.arc(ax, ay - 2.5, 4.2, 0, TAU); g.fill();
      g.beginPath(); g.arc(ax, ay + 8, 7.2, Math.PI, TAU); g.fill();
    }
    for (const wd of scribbleLine(SCREEN.x + 50, PHONE.y + 42, 82, 7, 5)) {
      if (hairline) {
        g.strokeStyle = c.pencil;
        g.beginPath(); wd.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke();
      } else {
        ink(g, wd, { width: 1.3, color: dark ? '#dcd8cc' : '#2d3140', alpha: 0.85, jitter: 0.3, seed: 2, taper: 3 });
      }
    }

    // Message bubbles (preserving exact sent/draft/tick pixel classes inside SCREEN)
    const items = layout(th, talk);
    for (const it of items) {
      if (it.y + it.h < PHONE.y + 62) continue;
      g.globalAlpha = it.alpha;
      if (it.kind === 'typing') { typing(g, it, mode, tq); g.globalAlpha = 1; continue; }
      const { w, h } = bubbleSize(it.b), mine = it.kind !== 'ask';
      const x = mine ? SCREEN.x + SCREEN.w - w - 10 : SCREEN.x + 10;
      const bh = it.kind === 'draft' ? h + 26 : h;

      if (it.kind === 'draft') {
        if (!hairline) {
          g.fillStyle = dark ? 'rgba(0,0,0,0.28)' : 'rgba(40,32,20,0.08)';
          g.beginPath(); g.roundRect(x + 1, it.y + 2, w, bh, 12); g.fill();
        }
        g.fillStyle = hairline ? c.paper : dark ? '#3a3322' : '#fbf1d3';
        g.beginPath(); g.roundRect(x, it.y, w, bh, 12); g.fill();
        g.setLineDash([6, 4]);
        g.lineWidth = hairline ? hw : 1.6;
        g.strokeStyle = hairline ? c.ink : tone('#b8871f', 0.2);
        g.beginPath(); g.roundRect(x, it.y, w, bh, 12); g.stroke();
        g.setLineDash([]);

        const t = tickAt(it);
        g.lineWidth = hairline ? hw : 1.8;
        g.strokeStyle = hairline ? c.ink : tone(c.paddy, 0.2);
        if (it.ticked > 0 && !hairline) {
          g.fillStyle = tone(c.paddy, 0.2);
          g.globalAlpha = it.alpha * it.ticked;
          g.beginPath(); g.arc(t.x, t.y, 10, 0, TAU); g.fill();
          g.globalAlpha = it.alpha;
        }
        g.beginPath(); g.arc(t.x, t.y, 10, 0, TAU); g.stroke();
        if (it.ticked > 0) {
          g.strokeStyle = '#ffffff'; g.lineWidth = 2.2;
          g.beginPath(); g.moveTo(t.x - 4.5, t.y); g.lineTo(t.x - 1, t.y + 3.6); g.lineTo(t.x + 5, t.y - 3.6); g.stroke();
        }
        // Fountain-pen nib mark
        g.fillStyle = hairline ? c.pencil : tone('#b8871f', 0.2);
        g.beginPath();
        g.moveTo(x + 14, it.y + bh - 9); g.lineTo(x + 20, it.y + bh - 21);
        g.lineTo(x + 26, it.y + bh - 9); g.lineTo(x + 20, it.y + bh - 6);
        g.closePath();
        hairline ? g.stroke() : g.fill();
      } else {
        const fill = mine ? (dark ? '#2b4452' : '#d5e6ea') : (dark ? '#252a35' : '#ffffff');
        if (hairline) {
          g.strokeStyle = c.ink; g.lineWidth = hw;
          g.beginPath(); g.roundRect(x, it.y, w, h, 12); g.stroke();
        } else {
          g.fillStyle = dark ? 'rgba(0,0,0,0.24)' : 'rgba(38,32,22,0.06)';
          g.beginPath(); g.roundRect(x + 1, it.y + 2, w, h, 12); g.fill();
          g.fillStyle = fill;
          g.beginPath(); g.roundRect(x, it.y, w, h, 12); g.fill();
          g.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(40,40,60,0.12)';
          g.lineWidth = 1; g.stroke();
        }
      }
      for (let l = 0; l < it.b.lines; l++) {
        const len = (w - 28) * it.b.widths[l % 3];
        for (const wd of scribbleLine(x + 14, it.y + 22 + l * 14, len, 6, it.b.seed + l)) {
          if (hairline) {
            g.strokeStyle = c.pencil; g.lineWidth = hw * 0.8;
            g.beginPath(); wd.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke();
          } else {
            ink(g, wd, { width: 1.15, color: dark ? '#dcd8cc' : '#2d3140', alpha: 0.8, jitter: 0.25, seed: l, taper: 3 });
          }
        }
      }
      g.globalAlpha = 1;
    }

    // Input bar + subtle send glyph
    const iy = SCREEN.y + SCREEN.h - 40, ix = SCREEN.x + 10, iw = SCREEN.w - 20;
    if (hairline) {
      g.strokeStyle = c.pencil; g.lineWidth = hw;
      g.beginPath(); g.roundRect(ix, iy, iw, 30, 15); g.stroke();
    } else {
      g.fillStyle = dark ? '#202532' : '#eae4d7';
      g.beginPath(); g.roundRect(ix, iy, iw, 30, 15); g.fill();
      g.strokeStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(60,52,40,0.10)';
      g.lineWidth = 1; g.stroke();
      g.fillStyle = dark ? '#4d606e' : '#8da8b4';
      g.beginPath(); g.arc(ix + iw - 15, iy + 15, 9, 0, TAU); g.fill();
    }

    // Gentle glass screen sheen diagonally across top-left corner
    if (!hairline) {
      g.fillStyle = lin(g, SCREEN.x, PHONE.y + 12, SCREEN.x + SCREEN.w * 0.7, PHONE.y + 210, [
        [0, dark ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.16)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      g.beginPath();
      g.moveTo(SCREEN.x, PHONE.y + 12);
      g.lineTo(SCREEN.x + SCREEN.w * 0.78, PHONE.y + 12);
      g.lineTo(SCREEN.x, PHONE.y + 220);
      g.closePath();
      g.fill();
    }
    g.restore();
    return items;
  }

  function typing(g, it, mode, tq) {
    const x = SCREEN.x + SCREEN.w - 74, y = it.y, dark = isDark();
    if (mode === 'hair') return;
    g.fillStyle = dark ? '#2b4452' : '#d5e6ea';
    g.beginPath(); g.roundRect(x, y, 62, 28, 14); g.fill();
    for (let i = 0; i < 3; i++) {
      const up = Math.max(0, Math.sin(tq * 7 - i * 0.9)) * 3;
      g.fillStyle = dark ? '#9fb4c0' : '#5a6b78';
      g.beginPath(); g.arc(x + 17 + i * 14, y + 14 - up, 3.6, 0, TAU); g.fill();
    }
  }

  // ── warm foreshortened right hand & tactile tap physics ────────────────
  function finger(g, u, at) {
    if (u <= 0.001 || !at) return;
    const dark = isDark(), e = 1 - (1 - u) * (1 - 3 * u * u * (u - 0.4));
    const hover = Math.pow(1 - smoothstep(0.18, 0.96, u), 1.35), contact = 1 - hover;
    const arc = Math.sin(Math.PI * Math.min(1, Math.max(0, e)));
    const tx = at.x + 5 + lerp(185, 0, e) - arc * 12, ty = at.y + 6 + lerp(245, 0, e) + arc * 5 - hover * 7;
    const rot = Math.atan2(1.12, 0.78) - Math.PI / 2, scale = 1 + hover * 0.032;

    if (u > 0.75) {
      const p = smoothstep(0.75, 1, u);
      g.save();
      g.strokeStyle = dark ? `rgba(140,210,110,${(0.45 * p).toFixed(3)})` : `rgba(91,139,59,${(0.35 * p).toFixed(3)})`;
      g.lineWidth = 2.2;
      g.beginPath(); g.arc(at.x, at.y, 12 + (1 - p) * 8, 0, TAU); g.stroke();
      g.restore();
    }

    const R = [[10,0,17.5,6,17.5,18],[18,32,18.5,44,19.5,56],[20.5,68,21,78,21.5,88],[34,79,48,76,58,86],[65,95,64,108,57,116],[70,103,82,104,89,116],[95,126,93,137,86,143],[96,131,105,134,109,146],[113,158,111,174,106,196],[100,228,93,275,94,440]];
    const L = [[-36,300,-40,245,-48,206],[-63,178,-60,146,-48,135],[-36,124,-24,105,-20.5,88],[-20,74,-19.5,62,-18.5,50],[-18,38,-17.5,28,-17.5,18],[-17.5,6,-10,0,0,0]];
    const traceHand = gg => {
      gg.beginPath(); gg.moveTo(0, 0);
      for (const c of R) gg.bezierCurveTo(...c);
      gg.lineTo(-34, 440);
      for (const c of L) gg.bezierCurveTo(...c);
      gg.closePath();
    };
    const sx = 3 + hover * 17, sy = 4 + hover * 21;
    for (const [ox, oy, a] of [[sx + 2 + hover * 4, sy + 2 + hover * 5, (dark ? .22 : .10) * (.45 + .55 * contact)], [sx, sy, (dark ? .38 : .20) * (.35 + .65 * contact)]]) {
      g.save(); g.translate(tx + ox, ty + oy); g.rotate(rot); g.scale(scale, scale);
      g.fillStyle = dark ? `rgba(0,0,0,${a.toFixed(3)})` : `rgba(26,14,6,${a.toFixed(3)})`;
      traceHand(g); g.fill(); g.restore();
    }

    g.save(); g.translate(tx, ty); g.rotate(rot); g.scale(scale, scale);
    if (contact > 0.08) {
      const ca = contact * contact * (dark ? 0.54 : 0.30);
      g.fillStyle = rad(g, 2, 14, 2, 2, 15, 22, [[0, dark ? `rgba(0,0,0,${ca.toFixed(3)})` : `rgba(22,10,4,${ca.toFixed(3)})`], [1, 'rgba(0,0,0,0)']]);
      g.beginPath(); g.ellipse(2, 14, 18, 21, 0, 0, TAU); g.fill();
    }
    g.fillStyle = lin(g, -40, 20, 88, 140, dark
      ? [[0, '#b07957'], [0.38, '#8d5a3e'], [0.74, '#6a3e27'], [1, '#492817']]
      : [[0, '#dda580'], [0.36, '#c2845d'], [0.74, '#9c603d'], [1, '#734024']]);
    traceHand(g); g.fill();

    g.save(); traceHand(g); g.clip();
    // Soft shadow recess over curled fingers (no hard seam on back of hand)
    g.fillStyle = rad(g, 82, 122, 10, 74, 124, 72, dark
      ? [[0, 'rgba(14,6,2,0.44)'], [0.65, 'rgba(20,8,4,0.18)'], [1, 'rgba(20,8,4,0)']]
      : [[0, 'rgba(55,22,8,0.30)'], [0.65, 'rgba(70,30,12,0.12)'], [1, 'rgba(70,30,12,0)']]);
    g.fillRect(-75, -5, 195, 250);
    g.fillStyle = rad(g, -16, 62, 4, -8, 96, 86, [[0, dark ? 'rgba(255,214,172,0.14)' : 'rgba(255,244,228,0.20)'], [1, 'rgba(255,240,220,0)']]);
    g.fillRect(-75, -5, 195, 250);

    g.lineCap = 'round';
    const folds = (segs, w, a) => {
      g.strokeStyle = dark ? `rgba(20,9,4,${a})` : `rgba(66,32,16,${a})`;
      g.lineWidth = w; g.beginPath();
      for (const s of segs) { g.moveTo(s[0], s[1]); g.quadraticCurveTo(s[2], s[3], s[4], s[5]); }
      g.stroke();
    };
    folds([[21.5,88,32,98,42,114],[57,116,46,122,36,112],[57,116,64,126,70,140],[86,143,75,148,66,137],[86,143,92,152,95,164]], 1.2, dark ? 0.50 : 0.40);
    folds([[-48,136,-33,144,-25,160],[44,87,50,86,54,92],[75,112,81,112,84,118]], 0.9, dark ? 0.30 : 0.24);
    g.restore();

    traceHand(g);
    g.strokeStyle = dark ? 'rgba(18,9,5,0.72)' : 'rgba(58,32,20,0.68)';
    g.lineWidth = 1.25; g.stroke();

    const traceNail = () => {
      g.beginPath(); g.moveTo(-8, 19.5);
      g.bezierCurveTo(-8.2, 8, -4.4, 3, 0, 3);
      g.bezierCurveTo(4.4, 3, 8.2, 8, 8, 19.5);
      g.quadraticCurveTo(0, 23, -8, 19.5); g.closePath();
    };
    g.fillStyle = lin(g, -8, 4, 8, 21, dark ? [[0, '#cfa992'], [0.65, '#ae8670'], [1, '#8c6551']] : [[0, '#f4d9c8'], [0.65, '#dfb8a2'], [1, '#c5967d']]);
    traceNail(); g.fill();
    g.fillStyle = dark ? 'rgba(255,236,220,0.20)' : 'rgba(255,248,242,0.38)';
    g.beginPath(); g.ellipse(0, 19, 5.4, 2.6, 0, Math.PI, TAU); g.fill();
    traceNail();
    g.strokeStyle = dark ? 'rgba(55,28,16,0.52)' : 'rgba(107,61,38,0.48)';
    g.lineWidth = 0.85; g.stroke();
    g.fillStyle = dark ? 'rgba(255,245,235,0.34)' : 'rgba(255,252,248,0.58)';
    g.beginPath(); g.ellipse(-2.8, 10, 1.9, 4.8, 0.14, 0, TAU); g.fill();

    g.lineCap = 'round';
    for (const [cy, w, a] of [[33, 9, 0.30], [36.5, 6, 0.19], [65, 9, 0.22], [68.5, 11, 0.32], [72, 7, 0.19]]) {
      g.strokeStyle = dark ? `rgba(26,12,6,${a})` : `rgba(72,36,18,${a})`;
      g.lineWidth = 0.85;
      g.beginPath(); g.moveTo(-w, cy); g.quadraticCurveTo(0, cy - 2.2, w, cy); g.stroke();
    }
    g.restore();
  }

  // ── a frame ────────────────────────────────────────────────────────────
  return {
    render(d, frame) {
      const mode = reg === 'quiet' ? 'hair' : 'ink', still = frame.still || reg === 'quiet';
      if (frame.epoch !== epoch) { epoch = frame.epoch; nods = []; }
      let t = d.time, th = d, fing = d.finger;
      if (reg === 'playful') {
        if (pending && !still) { nods.push(t); pending = false; }
        th = thread(t, nods);
        fing = fingerAt(t, th.lastNod, false);
      }
      const fps = reg === 'playful' ? 12 : 8, tick = still ? 0 : boil(t, fps);
      const kb = frame.pointer.keyboard && frame.pointer.inside && reg === 'playful'
        ? `${frame.pointer.x | 0},${frame.pointer.y | 0}` : '';
      const key = `${mode}|${isDark()}|${tick}|${th.bubbles.length}|${th.draft?.ticked ?? -1}|${th.typing}|${fing.toFixed(3)}|${frame.calm.length}|${st.canvas.width}|${kb}`;
      if (key === lastKey) return;
      lastKey = key;
      const tq = still ? t : tick / fps;
      const g = st.begin();
      st.blit(st.cached(`cafe|${mode}|${isDark()}`, gg => cafe(gg, mode)));
      if (mode === 'ink' && d.look.steam) steam(g, d.wisps, tq, frame.calm);
      glassInk(g, still ? 0 : tick, mode);
      const items = screen(g, th, d.talk, mode, tq);
      const draftItem = items.find(it => it.kind === 'draft');
      const lastTick = draftItem ? tickAt(draftItem) : { x: SCREEN.x + SCREEN.w - 30, y: SCREEN.y + SCREEN.h - 70 };
      if (mode === 'ink') finger(g, fing, lastTick);
      if (kb) {
        const p = frame.pointer;
        g.save();
        g.lineWidth = 3; g.strokeStyle = 'rgba(20,24,40,0.55)';
        g.beginPath(); g.arc(p.x, p.y, 16, 0, TAU); g.stroke();
        g.lineWidth = 1.6; g.strokeStyle = '#fbf8ef'; g.stroke();
        g.restore();
      }
    },
    setRegister(r) { reg = r; lastKey = ''; invalidate(); },
    restyle() { colors = null; st.memo.clear(); lastKey = ''; invalidate(); },
    /** Click, Enter or Space in playful: the nod. It sends the waiting draft; at any other moment it does nothing. */
    activate() { if (reg === 'playful') { pending = true; invalidate(); } },
    destroy() { st.destroy(); },
  };
}
