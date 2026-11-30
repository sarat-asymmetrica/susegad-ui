// Ferry: the canvas renderer. Owns every side effect.
//
// quiet    a hairline architectural elevation: far hills, palms, route, four stops, canoe and ferry
// warm     a luminous Goan river watercolour & ink wash: sky, far bank, soft current band, boiling water
// playful  the same, brisker; click, Enter or Space advances stops; a Brahminy kite circles
//
// The world is painted once per theme/seed; the water is three cels cycled on twos.

import { stage, rng, N, makeNoise, clamp, lerp, TAU, smoothstep, hexToRgb, ink, hatch, toPath, paper, blob } from '../../engine/index.js';
import { readColors } from '../../core/colors.js';
import { W, H, HORIZON, STOPS, STOP_AT, scaleAt, getRoute, ferryAt, journey, journeyTime } from './model.js';

const mixHex = (a, b, t) => { const A = hexToRgb(a), B = hexToRgb(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };
const gradV = (g, y0, y1, stops) => { const gr = g.createLinearGradient(0, y0, 0, y1); for (const [t, c] of stops) gr.addColorStop(t, c); return gr; };
const fillPts = (g, pts, style, alpha = 1) => { g.save(); g.globalAlpha *= alpha; g.fillStyle = style; g.fill(toPath(pts)); g.restore(); };
const glowDot = (g, x, y, r, rgb, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.45, `rgba(${rgb},${a * 0.35})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

/** The near bank, bottom right, as a polygon: the ground you stand on. */
export const NEAR = [[742, 800], [800, 764], [878, 734], [968, 716], [1052, 694], [1116, 648], [1160, 612], [1200, 596], [1200, 800]];
/** The near jetty: a concrete ramp from the bank into the water at the fourth stop. */
const RAMP = [[1030, 646], [1072, 628], [1200, 578], [1200, 612], [1122, 650], [1062, 672]];

/** Where each stop's lamp hangs, in logical units, and how big it is drawn. */
export function lampAt(i) {
  const s = STOP_AT[i], k = scaleAt(s.y);
  if (i === 0) return { x: s.x + 72 * k, y: s.y - 118 * k, k };
  if (i === STOPS - 1) return { x: 1092, y: 520, k: 1 };
  return { x: s.x + 134 * k, y: s.y - 104 * k, k };
}

export function createRenderer(host, { register, scene, invalidate }) {
  const st = stage(host, { W, H });
  let reg = register, colors = null, calmKey = '', lastKey = '', lastData = null;
  let pos = null, from = 0, goal = 0, since = 0, dur = 0, lastT = 0, epoch = -1;
  let ferrySprite = null, ferryKey = '';
  st.onresize = () => { ferrySprite = null; lastKey = ''; invalidate(); };

  function palette() {
    return (colors ??= readColors(host, {
      paper: 'var(--sg-paper, light-dark(#f1ede4, #151a2b))',
      ink: 'var(--sg-ink, light-dark(#1d2742, #ebe5d6))',
      pencil: 'var(--sg-pencil, light-dark(#8e93a6, #6e6a5e))',
      pen: 'var(--sg-ferry-pen, light-dark(#2a4596, #8fa6e6))',
      laterite: 'var(--sg-laterite, #b3563a)',
      mango: 'var(--sg-mango, #e4b24c)',
      indigo: 'var(--sg-indigo, #2b3a6b)',
      sea: 'var(--sg-sea, #6f98a8)',
      paddy: 'var(--sg-paddy, #5b8b3b)',
      kokum: 'var(--sg-kokum, #7c1d45)',
      cream: 'var(--sg-ferry-cream, #f3ecdb)',
      dark: 'light-dark(#000000, #ffffff)',
    }));
  }
  const isDark = () => palette().dark !== '#000000';
  const hair = () => (1.1 * W) / (st.canvas.clientWidth || W);
  const tone = (hex, k = 0.42) => (isDark() ? mixHex(hex, palette().paper, k) : hex);

  // ── sky, hills, far bank & palms ────────────────────────────────────────
  function drawSky(g, mode, dark, c) {
    if (mode === 'hair') { g.fillStyle = c.paper; g.fillRect(0, 0, W, H); return; }
    paper(g, W, H, { base: c.paper, seed: 8, mottle: 0.02, grain: 0.025, fibers: 24, vignette: dark ? 0.07 : 0.04, speck: dark ? '#000000' : '#3a2f22' });
    // luminous afternoon or deep twilight sky
    g.fillStyle = gradV(g, 0, HORIZON, dark
      ? [[0, '#060a1c'], [0.42, '#0e173a'], [0.78, '#1e2c59'], [1, '#3d375b']]
      : [[0, '#c6dae2'], [0.35, '#dce5e1'], [0.74, '#f2e8d4'], [1, '#f7d8b2']]);
    g.fillRect(0, 0, W, HORIZON + 2);
    const glow = g.createRadialGradient(dark ? 280 : 210, dark ? HORIZON - 4 : 74, 16, dark ? 280 : 210, dark ? HORIZON - 4 : 74, dark ? 560 : 720);
    glow.addColorStop(0, dark ? 'rgba(204,118,74,0.34)' : 'rgba(255,248,225,0.38)');
    glow.addColorStop(0.55, dark ? 'rgba(130,74,88,0.14)' : 'rgba(252,232,196,0.15)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, HORIZON + 10);
    if (dark) {
      const sr = rng('ferry-stars');
      for (let i = 0; i < 95; i++) {
        const sx = sr() * W, sy = Math.pow(sr(), 1.45) * (HORIZON - 56), sz = sr.range(0.6, 1.5);
        g.fillStyle = `rgba(230,234,255,${sr.range(0.16, 0.72) * (1 - sy / HORIZON)})`;
        g.fillRect(sx, sy, sz, sz);
      }
      const mx = 206, my = 72;
      glowDot(g, mx, my, 74, '255,244,210', 0.22);
      const mc = document.createElement('canvas'); mc.width = mc.height = 28;
      const mg2 = mc.getContext('2d');
      mg2.fillStyle = '#f6eccb'; mg2.beginPath(); mg2.arc(14, 14, 9.8, 0, TAU); mg2.fill();
      mg2.globalCompositeOperation = 'destination-out';
      mg2.beginPath(); mg2.arc(19, 11.2, 8.6, 0, TAU); mg2.fill();
      g.drawImage(mc, mx - 14, my - 14);
    } else {
      for (const [cx, cy, rx, ry] of [[340, 82, 175, 16], [680, 114, 185, 16], [980, 74, 150, 15]]) {
        g.save(); g.translate(cx, cy); g.scale(1, ry / rx);
        glowDot(g, 0, 0, rx, '255,250,240', 0.18);
        g.restore();
      }
    }
    // whisper-faint directional pen texture in upper sky
    hatch(g, [[0, 0], [W, 0], [W, HORIZON - 50], [0, HORIZON - 50]], {
      angle: -0.03, spacing: 7, seg: [30, 90], gap: 0.7, width: 0.55, color: c.pen,
      alpha: dark ? 0.04 : 0.055, wobble: 0.5, seed: 2, density: (x, y) => 1 - y / HORIZON,
    });
  }

  function drawPalm(g, p, base, mode, dark, c, idx) {
    const x = p.x, y0 = base - 2, h = p.h, lean = p.lean;
    const trunk = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      trunk.push([x + lean * h * u * (0.35 + 0.65 * u), y0 - h * u]);
    }
    const top = trunk[trunk.length - 1];
    if (mode === 'hair') {
      g.strokeStyle = c.pencil; g.lineWidth = hair() * 0.75;
      g.beginPath(); trunk.forEach((pt, i) => (i ? g.lineTo(...pt) : g.moveTo(...pt))); g.stroke();
    } else {
      const far = h < 66;
      const trCol = dark ? (far ? '#182442' : '#101830') : (far ? '#5b5649' : '#4a4033');
      const frCol = dark ? (far ? '#1a2748' : '#111c36') : (far ? '#4e6c45' : '#35532b');
      ink(g, trunk, { width: (far ? 1.8 : 2.5) * (h / 78), color: trCol, alpha: far ? 0.78 : 0.92, jitter: 0.28, seed: idx * 7, taper: 6 });
      if (!dark) ink(g, trunk.map(([tx, ty]) => [tx - 0.6, ty]), { width: 0.7, color: '#8a7a5c', alpha: 0.45, jitter: 0.15, seed: idx * 7 + 1, taper: 4 });
      const pr = rng(`palm:${idx}:${Math.round(x)}`);
      for (let f = 0; f < p.fr; f++) {
        const a = lerp(-Math.PI - 0.35, 0.35, (f + 0.5) / p.fr) + p.ph + pr.range(-0.08, 0.08);
        const len = h * pr.range(0.28, 0.40), pts = [];
        for (let i = 0; i <= 7; i++) {
          const u = i / 7;
          pts.push([top[0] + Math.cos(a) * len * u, top[1] + Math.sin(a) * len * u * 0.58 + u * u * len * 0.52]);
        }
        ink(g, pts, { width: 1.5 * (h / 78), color: frCol, alpha: far ? 0.75 : 0.9, jitter: 0.25, seed: idx * 17 + f, taper: len * 0.55 });
        // delicate drooping leaflets (pinnae)
        for (let i = 2; i < 7; i++) {
          const [px, py] = pts[i], ang = Math.atan2(pts[i + 1][1] - py, pts[i + 1][0] - px);
          for (const sd of [-1, 1]) {
            const la = ang + sd * 0.85 + 0.32, ll = len * 0.18 * (1 - i / 9);
            ink(g, [[px, py], [px + Math.cos(la) * ll, py + Math.sin(la) * ll + ll * 0.42]], {
              width: 0.8 * (h / 78), color: frCol, alpha: far ? 0.55 : 0.72, jitter: 0.12, seed: idx + i * sd, taper: ll * 0.5,
            });
          }
        }
      }
      return;
    }
    for (let f = 0; f < p.fr; f++) {
      const a = lerp(-Math.PI - 0.35, 0.35, (f + 0.5) / p.fr) + p.ph, len = h * lerp(0.26, 0.36, (f * 7919 % 13) / 13);
      g.beginPath(); g.moveTo(...top);
      for (let u = 0.2; u <= 1.01; u += 0.2) g.lineTo(top[0] + Math.cos(a) * len * u, top[1] + Math.sin(a) * len * u * 0.58 + len * 0.52 * u * u);
      g.stroke();
    }
  }

  function drawFarBank(g, bk, mode, dark, c) {
    const hw = hair(), base = HORIZON - 5;
    // two layered Western Ghats hill ridges
    const ridges = dark
      ? [[0, '#18244f', '#273466', 18, 44, 0.0044], [1, '#121b3d', '#1d2952', 8, 28, 0.0068]]
      : [[0, '#b3c3cc', '#dce3e0', 18, 44, 0.0044], [1, '#93aca4', '#c5d1c8', 8, 28, 0.0068]];
    for (const [k, topC, botC, off, amp, freq] of ridges) {
      const nz = makeNoise(9 + k), pts = [];
      for (let x = 0; x <= W; x += 12) {
        const swell = 0.55 + 0.42 * Math.sin(x * freq + k * 2.1) + 0.25 * Math.sin(x * freq * 2.1 - k * 1.4) + 0.5 * nz.fbm(x * 0.004, k * 1.3 + 0.3, 0, 3);
        pts.push([x, HORIZON - off - amp * clamp(swell, 0.15, 1.35)]);
      }
      if (mode === 'hair') {
        if (k === 0) { g.strokeStyle = c.pencil; g.lineWidth = hw * 0.75; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); }
        continue;
      }
      fillPts(g, [[0, HORIZON], ...pts, [W, HORIZON]], gradV(g, HORIZON - off - amp * 1.3, HORIZON, [[0, topC], [1, botC]]));
    }
    // lush organic coastal canopy (no grainy wash!)
    for (let ti = 0; ti < bk.trees.length; ti++) {
      const tr = bk.trees[ti], cy = base - tr.h - tr.r * 0.36;
      const crown = blob(tr.x, cy, tr.r * 0.92, { seed: tr.x * 0.37 + ti, wobble: 0.14, n: 26, freq: 1.8, squash: 0.62 });
      if (mode === 'hair') {
        g.strokeStyle = c.pencil; g.lineWidth = hw * 0.7; g.stroke(toPath(crown));
        continue;
      }
      const shade = tr.tone;
      const topCol = dark ? mixHex('#182b3e', '#22384e', shade) : mixHex('#5f8c3f', '#4b7838', shade);
      const botCol = dark ? '#0a1422' : '#21422b';
      fillPts(g, crown, gradV(g, cy - tr.r * 0.65, cy + tr.r * 0.6, [[0, topCol], [0.65, mixHex(topCol, botCol, 0.55)], [1, botCol]]));
      // subtle sunlit upper-left canopy puff
      const puff = blob(tr.x - tr.r * 0.22, cy - tr.r * 0.16, tr.r * 0.44, { seed: ti + 5, wobble: 0.12, n: 16, squash: 0.58 });
      fillPts(g, puff, dark ? 'rgba(56,82,118,0.22)' : 'rgba(168,198,108,0.28)');
      ink(g, crown, { width: 0.65, color: dark ? '#1f3350' : '#244730', alpha: 0.35, closed: true, jitter: 0.25, seed: ti });
    }
    // Goan tiled village houses tucked among the trees
    for (const rf of bk.roofs) {
      const x = rf.x, y = base - rf.deep, w = rf.w, h = rf.h;
      const wall = [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y - h], [x - w / 2, y - h]];
      const roof = [[x - w / 2 - 4.5, y - h], [x + w / 2 + 4.5, y - h], [x + w / 2 - 5.5, y - h - 9.5], [x - w / 2 + 5.5, y - h - 9.5]];
      if (mode === 'hair') { g.strokeStyle = c.pencil; g.lineWidth = hw * 0.75; g.stroke(toPath(wall)); g.stroke(toPath(roof)); continue; }
      const wallCol = rf.white ? (dark ? '#2b3148' : '#f2ecde') : (dark ? '#383042' : '#e9c67a');
      fillPts(g, wall, wallCol);
      // shaded right side and eave shadow
      fillPts(g, [[x + w * 0.14, y], [x + w / 2, y], [x + w / 2, y - h], [x + w * 0.14, y - h]], dark ? 'rgba(6,10,22,0.35)' : 'rgba(42,48,74,0.14)');
      fillPts(g, [[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y - h + 3], [x - w / 2, y - h + 3]], 'rgba(20,16,24,0.28)');
      // Mangalore tile roof: lit left slope, deeper right slope
      fillPts(g, roof, gradV(g, y - h - 9.5, y - h, dark ? [[0, '#442b33'], [1, '#2a1b24']] : [[0, '#c26542'], [1, '#923f25']]));
      ink(g, [[x - w / 2 + 5.5, y - h - 9.5], [x + w / 2 - 5.5, y - h - 9.5]], { width: 1.1, color: dark ? '#583842' : '#d6835c', alpha: 0.75, jitter: 0.1, seed: x | 0, taper: 0 });
      ink(g, roof, { width: 0.7, color: dark ? '#13192e' : c.pen, alpha: 0.55, closed: true, jitter: 0.2, seed: x | 0 });
      // shuttered windows (warm lantern glow at dusk)
      const nw = Math.max(2, Math.round(w / 15));
      for (let i = 0; i < nw; i++) {
        const wx = x - w / 2 + 6 + i * ((w - 14) / Math.max(1, nw - 1)), wy = y - h * 0.72;
        if (dark) glowDot(g, wx + 2, wy + 3, 10, '255,205,110', 0.45);
        g.fillStyle = dark ? '#ffd17b' : '#2d3f69';
        g.fillRect(wx, wy, 3.8, h * 0.44);
      }
    }
    // coconut palms along the far shore
    for (let i = 0; i < bk.palms.length; i++) drawPalm(g, bk.palms[i], base, mode, dark, c, i);
    // mangrove bank edge and delicate prop roots
    const bankLine = [];
    for (let x = -10; x <= W + 10; x += 14) bankLine.push([x, HORIZON + N(x * 0.012, 1.3) * 2.5]);
    if (mode === 'hair') {
      g.strokeStyle = c.ink; g.lineWidth = hw * 0.85;
      g.beginPath(); bankLine.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke();
      return;
    }
    const fringe = [...bankLine.map(([x, y]) => [x, y - 7 - Math.abs(N(x * 0.05, 2.1)) * 9]), ...bankLine.slice().reverse()];
    fillPts(g, fringe, gradV(g, HORIZON - 16, HORIZON + 2, dark ? [[0, '#102033'], [1, '#070f1d']] : [[0, '#2d573a'], [1, '#193524']]));
    const pr = rng('mangrove-roots');
    for (let x = 8; x < W; x += pr.range(10, 22)) {
      const yTop = HORIZON - pr.range(3, 6), yBot = HORIZON + pr.range(1, 3.5);
      ink(g, [[x, yTop], [x + pr.range(-3, 3), yBot]], { width: 0.7, color: dark ? '#08101e' : '#1b3625', alpha: 0.55, jitter: 0.2, seed: x | 0, taper: 2 });
    }
  }

  // ── the Mandovi river, reflections & current band ────────────────────────
  function drawRiver(g, bk, dark, c) {
    g.fillStyle = gradV(g, HORIZON, H, dark
      ? [[0, '#323656'], [0.20, '#1d2b52'], [0.56, '#101c3b'], [1, '#060c1f']]
      : [[0, '#e9dbc4'], [0.16, '#bacfd1'], [0.48, '#83a8b3'], [1, '#547b8c']]);
    g.fillRect(0, HORIZON, W, H - HORIZON);

    // soft mirrored far-bank & palm reflection in the calm upper river
    const rr = rng('refl');
    g.save();
    g.lineCap = 'round';
    for (let y = HORIZON + 2; y < HORIZON + 54; y += 2.4) {
      const u = (y - HORIZON) / 54;
      g.strokeStyle = dark ? '#0a1329' : '#26493a';
      g.globalAlpha = (dark ? 0.34 : 0.20) * Math.pow(1 - u, 1.3);
      g.lineWidth = lerp(1.8, 0.8, u);
      g.beginPath();
      for (let x = rr.range(-15, 25); x < W; x += rr.range(12, 34)) {
        const l = rr.range(10, 32);
        g.moveTo(x, y); g.lineTo(x + l, y + rr.range(-0.35, 0.35));
      }
      g.stroke();
    }
    for (const p of bk.palms) {
      g.strokeStyle = dark ? '#0a1228' : '#2f4e3c';
      g.globalAlpha = dark ? 0.24 : 0.14; g.lineWidth = 1.5; g.beginPath();
      for (let k = 0; k < p.h * 0.55; k += 4) {
        const x = p.x + p.lean * k * 0.55 + Math.sin(k * 0.45) * 1.8;
        g.moveTo(x - 2.2, HORIZON + 4 + k * 0.85); g.lineTo(x + 2.2, HORIZON + 4 + k * 0.85);
      }
      g.stroke();
    }
    // subtle moonlit shimmer column in dusk or sunlit afternoon sheen
    if (dark) {
      const mr = rng('moon-shimmer');
      for (let y = HORIZON + 18; y < 560; y += mr.range(5, 11)) {
        const u = (y - HORIZON) / (560 - HORIZON), w = lerp(6, 26, u);
        const mx = 206 + mr.range(-w, w) * 0.6;
        g.strokeStyle = `rgba(246,232,192,${0.18 * (1 - u * 0.75)})`;
        g.lineWidth = lerp(0.8, 1.6, u);
        g.beginPath(); g.moveTo(mx - w * 0.5, y); g.lineTo(mx + w * 0.5, y); g.stroke();
      }
      for (const rf of bk.roofs) {
        g.strokeStyle = 'rgba(255,204,108,0.22)'; g.lineWidth = 1.3;
        g.beginPath();
        for (let j = 0; j < 4; j++) { const yy = HORIZON + 8 + j * 5; g.moveTo(rf.x - 3, yy); g.lineTo(rf.x + 3, yy); }
        g.stroke();
      }
    }
    g.restore();

    // subtle shoreline water contact highlight
    g.save();
    g.strokeStyle = dark ? 'rgba(180,192,235,0.16)' : 'rgba(255,252,240,0.45)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, HORIZON + 1.5); g.lineTo(W, HORIZON + 1.5); g.stroke();
    g.restore();

    // Soft current band running across the river (exact stacked Gaussian profile)
    const tint = dark ? 'rgba(195,212,240,' : 'rgba(255,251,238,', top = dark ? 0.11 : 0.48;
    let outer = 0;
    for (let k = CURRENT_GROW.length - 1; k >= 0; k--) {
      // each layer lifts the running alpha from `outer` (what the wider layers made) to this ring's target
      const target = top * CURRENT_PROFILE[k], a = Math.max(0, 1 - (1 - target) / (1 - outer));
      g.fillStyle = `${tint}${a.toFixed(4)})`; g.fill(currentLayer(k));
      outer = target;
    }
  }

  // the current's soft edge: how far each stacked layer grows past the 18 px band, and the share of full strength the ring it adds
  // holds, which is a 6 px Gaussian smoothing of the band read at the ring's middle
  const CURRENT_GROW = [-6, -3, 0, 3, 6, 9, 12, 15];
  const erf = x => { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
  const phi = z => (1 + erf(z / Math.SQRT2)) / 2;
  const CURRENT_PROFILE = CURRENT_GROW.map((e, k) => { const mid = ((k ? 9 + CURRENT_GROW[k - 1] : 0) + 9 + e) / 2; return phi((9 - mid) / 6) - phi((-9 - mid) / 6); });
  const currentLayers = [];
  const currentLayer = k => currentLayers[k] ??= (() => {
    const band = [], grow = CURRENT_GROW[k];
    for (let x = -20; x <= W + 20; x += 30) band.push([x, currentY(x) - 9 - grow]);
    for (let x = W + 20; x >= -20; x -= 30) band.push([x, currentY(x) + 9 + grow + x * 0.012]);
    return toPath(band);
  })();
  /** Where the current runs: a long sweep across the middle of the river. */
  const currentY = x => 440 + x * 0.1 - Math.sin(x / 260) * 26;

  // ── world: static layer painted once per seed & theme ───────────────────
  function world(g, mode) {
    const c = palette(), dark = isDark();
    drawSky(g, mode, dark, c);
    drawFarBank(g, lastData.bank, mode, dark, c);
    if (mode === 'ink') {
      drawRiver(g, lastData.bank, dark, c);
      canoe(g, mode, dark, c);
    } else {
      canoe(g, mode, dark, c);
    }
    // the route, dotted in pencil, stop to stop
    const R = getRoute();
    g.fillStyle = mode === 'hair' ? c.ink : (dark ? 'rgba(182,202,245,0.42)' : 'rgba(42,69,130,0.42)');
    for (let d = 0; d < R.length; d += 12) {
      const [x, y] = R.at(d), k = scaleAt(y);
      g.globalAlpha = mode === 'hair' ? 0.65 : 0.72;
      g.beginPath(); g.arc(x, y + 14 * k, 1.0 + k * 0.85, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    for (const i of [1, 2]) post(g, i, mode);
    farJetty(g, mode);
    nearBank(g, mode);
  }

  /** A fisherman's dugout canoe (hodem) anchored off the near side, and its reflection. */
  function canoe(g, mode, dark, c) {
    const pen = mode === 'hair' ? c.ink : c.pen, x = 176, y = 612, hw = hair();
    const hull = [[x - 68, y - 13], [x - 56, y - 2], [x - 42, y + 2], [x + 42, y + 2], [x + 56, y - 3], [x + 68, y - 14], [x + 42, y - 7], [x - 42, y - 7]];
    if (mode === 'hair') {
      g.strokeStyle = c.ink; g.lineWidth = hw; g.stroke(toPath(hull));
      g.beginPath(); g.arc(x - 26, y - 28, 4, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(x - 26, y - 24); g.lineTo(x - 26, y - 10); g.moveTo(x - 22, y - 18); g.lineTo(x - 80, y - 46); g.stroke();
      return;
    }
    // soft dark water reflection beneath the canoe (avoiding any red pixels)
    for (let i = 0; i < 6; i++) {
      const ry = y + 5 + i * 3.6, span = 56 - i * 7;
      ink(g, [[x - span, ry], [x + span, ry]], { width: 1.5, color: dark ? '#040814' : '#2a4556', alpha: 0.28 - i * 0.04, jitter: 0.6, seed: i + 70, taper: 10 });
    }
    // canoe hull: warm shaded timber with sunlit upper gunwale
    fillPts(g, hull, gradV(g, y - 14, y + 2, dark ? [[0, '#3a2d2b'], [1, '#1a1518']] : [[0, '#785032'], [0.55, '#593922'], [1, '#3b2415']]));
    ink(g, [[x - 66, y - 13], [x - 42, y - 7], [x + 42, y - 7], [x + 66, y - 14]], { width: 1.5, color: dark ? '#5a4840' : '#a87d52', alpha: 0.85, jitter: 0.2, seed: 71, taper: 2 });
    ink(g, hull, { width: 1.1, color: dark ? '#101524' : pen, alpha: 0.85, closed: true, jitter: 0.35, seed: 72 });
    // draped cast net in the bow
    const net = [];
    for (let i = 0; i < 18; i++) net.push([x + 10 + i * 1.7, y - 8 - Math.sin(i * 0.9) * 2.5 - Math.sin((i / 17) * Math.PI) * 6.5]);
    fillPts(g, [[x + 10, y - 7], ...net, [x + 40, y - 7]], dark ? 'rgba(130,145,175,0.28)' : 'rgba(224,215,196,0.65)');
    ink(g, net, { width: 0.8, color: dark ? '#6e7da2' : pen, alpha: 0.65, jitter: 0.5, seed: 74, taper: 2 });
    // fisherman in kokum shirt + conical bamboo hat (inside CANOE {80, 560, 190, 70})
    fillPts(g, [[x - 32, y - 8], [x - 20, y - 8], [x - 22, y - 24], [x - 30, y - 24]], tone(c.kokum, dark ? 0.45 : 0.05));
    g.fillStyle = tone('#6d4329', dark ? 0.35 : 0); g.beginPath(); g.arc(x - 26, y - 28, 3.8, 0, TAU); g.fill();
    // woven conical satli hat
    fillPts(g, [[x - 34, y - 30], [x - 26, y - 36.5], [x - 18, y - 30]], dark ? '#6a5d48' : '#d6be86');
    ink(g, [[x - 34, y - 30], [x - 26, y - 36.5], [x - 18, y - 30]], { width: 0.8, color: dark ? '#2a221c' : '#6c542c', alpha: 0.85, closed: true, jitter: 0.15, seed: 77 });
    // curved bamboo rod, line & surface ripple
    ink(g, [[x - 22, y - 19], [x - 52, y - 35], [x - 82, y - 47]], { width: 1.2, color: dark ? '#6c5c46' : '#8a6b3e', alpha: 0.9, jitter: 0.15, seed: 75, taper: 3 });
    ink(g, [[x - 82, y - 47], [x - 85, y + 3]], { width: 0.55, color: dark ? '#9fb2de' : pen, alpha: 0.5, jitter: 0.2, seed: 76, taper: 0 });
    g.strokeStyle = dark ? 'rgba(180,200,240,0.28)' : 'rgba(255,250,236,0.55)'; g.lineWidth = 0.8;
    g.beginPath(); g.ellipse(x - 85, y + 3, 7, 2.2, 0, 0, TAU); g.stroke();
  }

  function post(g, i, mode) {
    const c = palette(), dark = isDark(), L = lampAt(i), k = L.k, x = L.x, base = STOP_AT[i].y + 8 * k, pen = mode === 'hair' ? c.ink : c.pen;
    for (const dx of [-5, 5]) {
      const pts = [[x + dx * k, base], [x + dx * k * 0.6, L.y + 10 * k]];
      if (mode === 'hair') { g.strokeStyle = c.ink; g.lineWidth = hair(); g.beginPath(); g.moveTo(...pts[0]); g.lineTo(...pts[1]); g.stroke(); continue; }
      // broken timber reflection
      for (let j = 0; j < 6; j++) {
        const y = base + 3 + j * 4.8 * k;
        ink(g, [[x + dx * k - 2.8 * k, y], [x + dx * k + 2.8 * k, y + 0.4]], { width: 2.0 * k, color: dark ? '#080e1f' : '#3a2a1e', alpha: 0.30 - j * 0.045, jitter: 0.4, seed: j, taper: 1 });
      }
      ink(g, pts, { width: 5.5 * k, color: dark ? '#2a221d' : '#5e3f26', alpha: 0.96, jitter: 0.25, seed: i * 7 + dx, taper: 0 });
      // sunlit left edge & wet dark tide base
      ink(g, [[x + (dx - 1.4) * k, base - 4 * k], [x + (dx * 0.6 - 1.1) * k, L.y + 12 * k]], { width: 1.4 * k, color: dark ? '#423832' : '#8e6847', alpha: 0.65, jitter: 0.2, seed: i + dx, taper: 0 });
      ink(g, [[x + dx * k, base], [x + dx * k * 0.92, base - 9 * k]], { width: 5.8 * k, color: dark ? '#0d1422' : '#2d241c', alpha: 0.65, jitter: 0.2, seed: i + 3, taper: 0 });
      ink(g, pts, { width: 0.8, color: pen, alpha: 0.45, jitter: 0.2, seed: i * 9 + dx, taper: 0 });
    }
    if (mode === 'ink') {
      for (const u of [0.35, 0.7]) {
        const y = lerp(base, L.y + 10 * k, u);
        ink(g, [[x - 7.5 * k, y], [x + 7.5 * k, y + 2 * k]], { width: 1.5, color: dark ? '#4d463e' : '#cab58c', alpha: 0.9, jitter: 0.15, seed: u * 10, taper: 0 });
      }
      // tiny waterline ripple collar around pilings
      g.strokeStyle = dark ? 'rgba(180,200,240,0.24)' : 'rgba(255,250,236,0.55)'; g.lineWidth = 0.9;
      g.beginPath(); g.ellipse(x, base + 1, 10 * k, 2.5 * k, 0, 0, TAU); g.stroke();
    }
  }

  function farJetty(g, mode) {
    const c = palette(), dark = isDark(), L = lampAt(0), k = L.k, pen = mode === 'hair' ? c.ink : c.pen;
    const x0 = L.x - 14 * k, deck = HORIZON + 2, end = STOP_AT[0].y - 5;
    const slab = [[x0, deck - 2], [x0 + 26 * k, deck - 2], [x0 + 30 * k, end], [x0 + 4 * k, end]];
    if (mode === 'hair') { g.strokeStyle = c.ink; g.lineWidth = hair(); g.stroke(toPath(slab)); }
    else {
      // pilings under the far jetty + soft water shadow
      for (const [px, py] of [[x0 + 6 * k, end + 4], [x0 + 28 * k, end + 4], [x0 + 4 * k, deck + 10]]) {
        ink(g, [[px, py - 8], [px, py + 8]], { width: 2.2 * k, color: dark ? '#111626' : '#4a3524', alpha: 0.85, jitter: 0.15, seed: px | 0, taper: 0 });
      }
      fillPts(g, slab, gradV(g, deck - 2, end, dark ? [[0, '#323648'], [1, '#25293a']] : [[0, '#c8bca2'], [1, '#9e927c']]));
      for (let u = 0.2; u < 0.95; u += 0.2) {
        const py = lerp(deck, end, u), lx = lerp(x0, x0 + 4 * k, u), rx = lerp(x0 + 26 * k, x0 + 30 * k, u);
        ink(g, [[lx, py], [rx, py]], { width: 0.55, color: dark ? '#161b2c' : '#6c6252', alpha: 0.45, jitter: 0.1, seed: u * 20, taper: 0 });
      }
      ink(g, slab, { width: 0.85, color: dark ? '#161b2e' : pen, alpha: 0.65, closed: true, jitter: 0.2, seed: 13 });
    }
    const px = L.x, py0 = end - 2;
    if (mode === 'hair') { g.beginPath(); g.moveTo(px, py0); g.lineTo(px, L.y + 6 * k); g.stroke(); }
    else ink(g, [[px, py0], [px, L.y + 6 * k]], { width: 2.2 * k + 0.6, color: dark ? '#1d2232' : '#3a3530', alpha: 0.95, jitter: 0.15, seed: 14, taper: 0 });
  }

  function nearBank(g, mode) {
    const c = palette(), dark = isDark(), pen = mode === 'hair' ? c.ink : c.pen;
    if (mode === 'hair') {
      g.strokeStyle = c.ink; g.lineWidth = hair(); g.stroke(toPath(NEAR)); g.stroke(toPath(RAMP));
      g.beginPath(); g.moveTo(1092, 628); g.lineTo(1092, 526); g.stroke();
      return;
    }
    // rich weathered Goan laterite bank (smooth multi-stop gradient + carved stonework, NO grainy TV static)
    fillPts(g, NEAR, gradV(g, 596, 800, dark
      ? [[0, '#362126'], [0.45, '#25171e'], [1, '#140e16']]
      : [[0, '#ba6648'], [0.42, '#994730'], [1, '#682b1c']]));

    // organic weathered Goan laterite ledges & porous coastal stone (no grid tiles or static)
    g.save();
    g.clip(toPath(NEAR));
    const r = rng('laterite-blocks');
    for (let i = 0; i < 18; i++) {
      const bx = r.range(760, 1190), by = r.range(638, 792), bw = r.range(26, 62), bh = r.range(10, 22);
      g.fillStyle = r() < 0.55 ? (dark ? 'rgba(65,42,46,0.22)' : 'rgba(208,126,90,0.22)') : (dark ? 'rgba(12,8,14,0.32)' : 'rgba(72,26,14,0.20)');
      g.beginPath(); g.ellipse(bx, by, bw * 0.5, bh * 0.5, r.range(-0.35, -0.05), 0, TAU); g.fill();
      if (i < 10) {
        g.strokeStyle = dark ? 'rgba(8,6,12,0.42)' : 'rgba(64,22,12,0.26)';
        g.lineWidth = 1.0; g.beginPath(); g.ellipse(bx, by, bw * 0.5, bh * 0.5, -0.18, 0.2, 2.7); g.stroke();
      }
    }
    for (let i = 0; i < 120; i++) {
      const px = r.range(760, 1196), py = r.range(610, 796);
      g.fillStyle = r() < 0.72 ? (dark ? 'rgba(8,6,14,0.38)' : 'rgba(58,18,10,0.30)') : (dark ? 'rgba(130,85,78,0.18)' : 'rgba(225,152,110,0.22)');
      g.beginPath(); g.ellipse(px, py, r.range(1.1, 3.4), r.range(0.7, 1.7), r.range(-0.4, 0.4), 0, TAU); g.fill();
    }
    // soft water-edge contact shadow along the bank
    g.strokeStyle = dark ? 'rgba(4,7,18,0.55)' : 'rgba(32,48,64,0.32)'; g.lineWidth = 5;
    g.stroke(toPath(NEAR.slice(0, -1), false));
    g.restore();

    // grass tufts along the crest of the bank
    for (let i = 0; i < 64; i++) {
      const u = i / 64, x = lerp(758, 1196, u) + r.range(-5, 5), y = interpY(x) + r.range(-1, 3);
      const gh = r.range(6, 17), lean = r.range(-6, 5);
      ink(g, [[x, y], [x + lean * 0.4, y - gh * 0.55], [x + lean, y - gh]], {
        width: 1.2, color: dark ? '#13222e' : mixHex(c.paddy, '#7ca242', r.range(0, 0.55)), alpha: 0.88, jitter: 0.2, seed: i, taper: 4,
      });
    }
    ink(g, NEAR.slice(0, -1), { width: 1.2, color: dark ? '#161b2c' : '#4a2318', alpha: 0.7, jitter: 0.4, seed: 22, taper: 0 });

    // weathered concrete loading ramp with curb & cast shadow onto bank
    fillPts(g, [[1056, 672], [1124, 650], [1200, 612], [1200, 620], [1126, 658], [1062, 678]], dark ? 'rgba(4,6,14,0.45)' : 'rgba(48,22,14,0.28)');
    fillPts(g, RAMP, gradV(g, 578, 672, dark ? [[0, '#3a4256'], [1, '#252a3a']] : [[0, '#e3dac5'], [0.65, '#ccc1a9'], [1, '#b0a48d']]));
    // sunlit top curb edge & expansion joints
    ink(g, [[1030, 646], [1072, 628], [1200, 578]], { width: 1.8, color: dark ? '#687394' : '#f7f1e3', alpha: 0.8, jitter: 0.15, seed: 27, taper: 0 });
    for (const u of [0.28, 0.54, 0.78]) {
      const x1 = lerp(1030, 1200, u), y1 = lerp(646, 578, u), x2 = lerp(1062, 1200, u), y2 = lerp(672, 612, u);
      ink(g, [[x1, y1], [x2, y2]], { width: 0.8, color: dark ? '#1a2030' : '#8a7f6b', alpha: 0.55, jitter: 0.15, seed: u * 40, taper: 0 });
    }
    ink(g, RAMP, { width: 1.0, color: dark ? '#151a2a' : pen, alpha: 0.75, closed: true, jitter: 0.25, seed: 24 });
    // mooring bollard at ramp toe
    fillPts(g, [[1064, 652], [1070, 652], [1069, 640], [1065, 640]], dark ? '#1b202e' : '#3a3532');
    // cast-iron lamp post on the ramp with base flange
    ink(g, [[1092, 632], [1092, 528]], { width: 3.4, color: dark ? '#1b202e' : '#34302d', alpha: 0.95, jitter: 0.15, seed: 25, taper: 0 });
    ink(g, [[1082, 634], [1102, 630]], { width: 2.6, color: dark ? '#1b202e' : '#34302d', alpha: 0.92, jitter: 0.15, seed: 26, taper: 0 });
  }
  const interpY = x => { for (let i = 1; i < NEAR.length - 1; i++) { const [x0, y0] = NEAR[i - 1], [x1, y1] = NEAR[i]; if (x >= x0 && x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0)); } return 800; };

  // ── water cels: three drawings of soft river shimmer, cycled ────────────
  function waterCel(g, cel, calm, mode) {
    const c = palette(), dark = isDark(), nRows = 56;
    g.save();
    const clip = new Path2D(); clip.moveTo(0, HORIZON + 2); clip.lineTo(W, HORIZON + 2); clip.lineTo(W, 596); NEAR.slice(0, -1).reverse().forEach(p => clip.lineTo(p[0], p[1] + 6)); clip.lineTo(0, H); clip.closePath();
    g.clip(clip);
    g.lineCap = 'round';
    for (let k = 0; k < nRows; k++) {
      const u = k / (nRows - 1), y0 = HORIZON + 5 + (H - HORIZON) * Math.pow(u, 1.68);
      const rr = rng(`w:${k}`), len = lerp(10, 68, Math.pow(u, 1.1)), gap = lerp(5, 30, u);
      const lw = mode === 'hair' ? hair() * 0.65 : lerp(0.55, 1.35, u);
      const lightStroke = [], darkStroke = [];
      let x = -40 + rr() * len;
      while (x < W + 40) {
        const L = len * rr.range(0.55, 1.35);
        const keep = rr() < (0.58 + 0.42 * N(x * 0.004, y0 * 0.03, 1)) * (1 - 0.78 * Math.exp(-(((y0 - currentY(x)) / 12) ** 2)));
        const inCalm = calm.some(r => x + L > r.x - 20 && x < r.x + r.w + 20 && y0 > r.y - 20 && y0 < r.y + r.h + 20);
        const jr = rng(`${inCalm ? 0 : cel}:${k}:${Math.round(x)}`);
        if (keep && (mode === 'ink' || rr() < 0.28)) {
          const yj = y0 + (jr() - 0.5) * lerp(0.6, 2.4, u), b = (jr() - 0.5) * lerp(0.6, 1.8, u);
          const seg = [x + (jr() - 0.5) * 2, yj, x + L / 2, yj + b, x + L + (jr() - 0.5) * 2, yj + (jr() - 0.5) * lerp(0.4, 1.2, u)];
          (jr() < 0.52 ? lightStroke : darkStroke).push(seg);
        }
        x += L + gap * rr.range(0.45, 1.55);
      }
      g.lineWidth = lw;
      if (mode === 'hair') {
        g.strokeStyle = c.pencil; g.globalAlpha = 0.26;
        g.beginPath(); for (const s of [...lightStroke, ...darkStroke]) { g.moveTo(s[0], s[1]); g.quadraticCurveTo(s[2], s[3], s[4], s[5]); } g.stroke();
      } else {
        g.strokeStyle = dark ? 'rgba(176,198,242,1)' : 'rgba(255,251,240,1)';
        g.globalAlpha = (dark ? 0.14 : 0.34) * lerp(0.6, 1.0, u);
        g.beginPath(); for (const s of lightStroke) { g.moveTo(s[0], s[1]); g.quadraticCurveTo(s[2], s[3], s[4], s[5]); } g.stroke();
        g.strokeStyle = dark ? 'rgba(5,9,24,1)' : 'rgba(42,74,98,1)';
        g.globalAlpha = (dark ? 0.28 : 0.22) * lerp(0.65, 1.0, u);
        g.beginPath(); for (const s of darkStroke) { g.moveTo(s[0], s[1]); g.quadraticCurveTo(s[2], s[3], s[4], s[5]); } g.stroke();
      }
    }
    g.restore(); g.globalAlpha = 1;
  }

  // ── the Goan river ferry, painted once into an offscreen sprite ─────────
  function paintFerry(g, mode) {
    const c = palette(), dark = isDark(), pen = mode === 'hair' ? c.ink : c.pen, hw = hair(), r = rng('ferry');
    const hairStroke = (pts, closed = true) => { g.strokeStyle = c.ink; g.lineWidth = hw; g.stroke(toPath(pts, closed)); };
    // hull geometry: double-ended flat-decked Goan ferry, clear laterite lower hull (-11..0) + cream topsides (-20..-11)
    const hull = [[-122, -20], [-112, -8], [-102, 0], [102, 0], [112, -8], [122, -20]];
    const upperBand = [[-122, -20], [122, -20], [114, -10.5], [-114, -10.5]];
    const cabin = [[-46, -20], [24, -20], [24, -45], [-46, -45]];
    const wh = [[-36, -45], [10, -45], [10, -71], [-36, -71]];
    const roof = [[-42, -71], [16, -71], [14, -77], [-40, -77]];
    if (mode === 'hair') {
      hairStroke(hull); hairStroke(cabin); hairStroke(wh); hairStroke(roof);
      g.beginPath(); g.moveTo(-122, -20); g.lineTo(122, -20); g.stroke();
      for (const s of [-1, 1]) hairStroke([[s * 118, -20], [s * 133, -34], [s * 136, -31], [s * 123, -18]]);
      for (let x = -112; x <= 112; x += 14) { if (x > -48 && x < 26) continue; g.beginPath(); g.moveTo(x, -20); g.lineTo(x, -32); g.stroke(); }
      g.beginPath(); g.moveTo(-114, -32); g.lineTo(-46, -32); g.moveTo(24, -32); g.lineTo(114, -32); g.stroke();
      return;
    }
    // lower hull: unmistakable laterite red with sunlit upper bevel & darker waterline keel
    fillPts(g, hull, gradV(g, -11, 0, dark
      ? [[0, '#854233'], [0.5, '#6d3326'], [1, '#4a211a']]
      : [[0, '#c66647'], [0.4, c.laterite], [1, '#943f27']]));
    // upper cream topsides band (-20..-10.5)
    fillPts(g, upperBand, gradV(g, -20, -10.5, dark ? [[0, '#86899d'], [1, '#5e6378']] : [[0, '#f7f2e4'], [1, '#dfd5be']]));
    // dark indigo fender rubbing strake & hanging rubber tire fenders
    ink(g, [[-114, -10.5], [114, -10.5]], { width: 2.2, color: dark ? '#1a2342' : c.indigo, alpha: 0.92, jitter: 0.15, seed: 3, taper: 0 });
    for (const fx of [-72, 0, 74]) {
      g.fillStyle = dark ? '#101420' : '#262934';
      g.beginPath(); g.ellipse(fx, -11.5, 3.2, 4.2, 0, 0, TAU); g.fill();
    }
    ink(g, hull, { width: 1.2, color: dark ? '#14192b' : pen, alpha: 0.88, closed: true, jitter: 0.25, seed: 5 });
    ink(g, [[-122, -20], [122, -20]], { width: 1.5, color: dark ? '#14192b' : pen, alpha: 0.9, jitter: 0.2, seed: 6, taper: 0 });

    // hinged steel bow & stern loading ramps with lift chains
    for (const s of [-1, 1]) {
      const rp = [[s * 118, -20], [s * 133, -34.5], [s * 136.5, -31.5], [s * 123, -18]];
      fillPts(g, rp, gradV(g, -35, -18, dark ? [[0, '#5a6072'], [1, '#373c4a']] : [[0, '#b5ada0'], [1, '#7c756a']]));
      ink(g, rp, { width: 0.95, color: dark ? '#14192b' : pen, alpha: 0.88, closed: true, jitter: 0.2, seed: 7 + s });
      ink(g, [[s * 114, -22], [s * 130, -32]], { width: 0.65, color: dark ? '#7e88a6' : pen, alpha: 0.65, jitter: 0.1, seed: 8 + s, taper: 0 });
    }

    // deckhouse & wheelhouse with left-lit / right-shaded faces + overhanging eave shadows
    fillPts(g, cabin, gradV(g, -45, -20, dark ? [[0, '#85889c'], [1, '#686c80']] : [[0, '#f6f0e2'], [1, '#e4dac4']]));
    fillPts(g, [[6, -45], [24, -45], [24, -20], [6, -20]], dark ? 'rgba(10,14,28,0.34)' : 'rgba(38,52,86,0.14)');
    fillPts(g, wh, gradV(g, -71, -45, dark ? [[0, '#969ab0'], [1, '#74788d']] : [[0, '#faf6ec'], [1, '#ece3d0']]));
    fillPts(g, [[-3, -71], [10, -71], [10, -45], [-3, -45]], dark ? 'rgba(10,14,28,0.32)' : 'rgba(38,52,86,0.13)');
    // wheelhouse sun visor & teal roof cap
    fillPts(g, [[-46, -45], [24, -45], [24, -42.5], [-46, -42.5]], dark ? 'rgba(8,12,24,0.4)' : 'rgba(30,42,72,0.22)');
    fillPts(g, roof, gradV(g, -77, -71, dark ? [[0, '#365070'], [1, '#22354e']] : [[0, '#78a2b2'], [1, c.sea]]));

    // wheelhouse & cabin glazing (sky reflection by day, warm lantern glow at dusk)
    for (let i = 0; i < 3; i++) {
      const wx = -31 + i * 13.5, wy = -65;
      if (dark) glowDot(g, wx + 5, wy + 5.5, 14, '255,212,118', 0.42);
      fillPts(g, [[wx, wy], [wx + 10, wy], [wx + 10, wy + 11.5], [wx, wy + 11.5]], dark ? '#ffd480' : '#2e4472');
      if (!dark) fillPts(g, [[wx + 1, wy + 1], [wx + 6, wy + 1], [wx + 1, wy + 7]], 'rgba(218,236,248,0.45)');
    }
    for (let i = 0; i < 4; i++) {
      const wx = -40 + i * 15.5, wy = -38.5;
      fillPts(g, [[wx, wy], [wx + 9.5, wy], [wx + 9.5, wy + 9], [wx, wy + 9]], dark ? '#f4c672' : '#4f768c');
      if (!dark) fillPts(g, [[wx + 1, wy + 1], [wx + 5.5, wy + 1], [wx + 1, wy + 5.5]], 'rgba(232,244,250,0.45)');
    }
    for (const p of [cabin, wh, roof]) ink(g, p, { width: 1.0, color: dark ? '#141a2c' : pen, alpha: 0.88, closed: true, jitter: 0.25, seed: p[0][0] | 0 });

    ink(g, [[-12, -77], [-12, -97]], { width: 1.3, color: dark ? '#20263a' : pen, alpha: 0.9, jitter: 0.12, seed: 10, taper: 0 });
    ink(g, [[-21, -90], [-3, -90]], { width: 0.9, color: dark ? '#20263a' : pen, alpha: 0.82, jitter: 0.1, seed: 11, taper: 0 });
    ink(g, [[-12, -95], [14, -71]], { width: 0.5, color: dark ? '#6e7da2' : pen, alpha: 0.45, jitter: 0.1, seed: 12, taper: 0 });
    if (dark) glowDot(g, -12, -98, 12, '255,228,155', 0.92);
    // lifebuoy on cabin bulkhead (cream & sea-blue so zero extra laterite)
    g.strokeStyle = dark ? '#d8d2c2' : '#fbf7ee'; g.lineWidth = 2.1;
    g.beginPath(); g.arc(-20, -26, 3.6, 0, TAU); g.stroke();
    g.strokeStyle = dark ? '#3f5f88' : c.sea; g.lineWidth = 2.1;
    g.beginPath(); g.arc(-20, -26, 3.6, 0.4, 1.3); g.stroke();

    // two detailed Goan scooters on the foredeck
    scooter(g, 46, -20, 1, dark ? '#182034' : pen, c, dark);
    scooter(g, 80, -20, -1, dark ? '#182034' : pen, c, dark);

    // five passengers aft & forward with rounded heads & varied stances
    const cols = [c.kokum, c.mango, c.sea, c.paddy, '#f1ebdd'];
    const folk = lastData?.bank.people ?? [];
    folk.forEach((f, i) => {
      const px = i < 3 ? -104 + i * 18 + r.range(-2.5, 2.5) : 98 + (i - 3) * 14, hh = 25 * f.h, topY = -20 - hh * 0.72;
      const body = [[px - 3.6, -20], [px + 3.6, -20], [px + 4.3, topY + 4], [px + 2.5, topY], [px - 2.5, topY], [px - 4.3, topY + 4]];
      fillPts(g, body, tone(cols[f.col], dark ? 0.48 : 0.08));
      ink(g, body, { width: 0.7, color: dark ? '#14192a' : pen, alpha: 0.78, closed: true, jitter: 0.18, seed: i + 20 });
      g.fillStyle = tone('#6b4128', dark ? 0.35 : 0); g.beginPath(); g.arc(px, topY - 3.6, 3.2, 0, TAU); g.fill();
      g.fillStyle = tone('#1f1a16', dark ? 0.2 : 0); g.beginPath(); g.arc(px, topY - 4.7, 3.2, Math.PI, TAU); g.fill();
    });

    // open deck stanchion railings fore and aft
    ink(g, [[-116, -32], [-46, -32]], { width: 1.0, color: dark ? '#9aa5c4' : pen, alpha: 0.85, jitter: 0.15, seed: 30, taper: 0 });
    ink(g, [[24, -32], [116, -32]], { width: 1.0, color: dark ? '#9aa5c4' : pen, alpha: 0.85, jitter: 0.15, seed: 31, taper: 0 });
    g.strokeStyle = dark ? '#7e89a8' : pen; g.lineWidth = 0.85; g.globalAlpha = 0.82; g.beginPath();
    for (let x = -112; x <= 112; x += 12) { if (x > -46 && x < 24) continue; g.moveTo(x, -20); g.lineTo(x, -32); }
    g.stroke(); g.globalAlpha = 1;
  }

  function scooter(g, x, y, dir, pen, c, dark) {
    for (const wx of [-8.5, 8.5]) {
      g.fillStyle = dark ? '#101420' : '#2b2d34';
      g.beginPath(); g.arc(x + wx, y - 3.8, 3.8, 0, TAU); g.fill();
      g.fillStyle = dark ? '#6e7688' : '#d5d0c4';
      g.beginPath(); g.arc(x + wx, y - 3.8, 1.6, 0, TAU); g.fill();
    }
    const body = [[x - 10 * dir, y - 7], [x + 6 * dir, y - 7], [x + 9.5 * dir, y - 15], [x + 11 * dir, y - 22], [x + 4 * dir, y - 15], [x - 3 * dir, y - 14.5], [x - 11 * dir, y - 12]];
    fillPts(g, body, tone(dir > 0 ? c.sea : c.kokum, dark ? 0.42 : 0.05));
    ink(g, body, { width: 0.85, color: pen, alpha: 0.85, closed: true, jitter: 0.2, seed: x });
    // seat & handlebar
    ink(g, [[x - 9 * dir, y - 14.5], [x - 1 * dir, y - 14.5]], { width: 2.0, color: dark ? '#1a1c24' : '#2c2623', alpha: 0.9, jitter: 0.1, seed: x + 2, taper: 0 });
    ink(g, [[x + 11 * dir, y - 22], [x + 8.5 * dir, y - 25.5], [x + 14 * dir, y - 25.5]], { width: 1.0, color: pen, alpha: 0.88, jitter: 0.15, seed: x + 1, taper: 0 });
  }

  function getFerry(mode) {
    const key = `${mode}|${isDark()}|${st.px}`;
    if (ferrySprite && ferryKey === key) return ferrySprite;
    const k = st.px, pad = 12, x0 = -150, y0 = -108, w = 300, h = 120;
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
    const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    paintFerry(g, mode);
    ferrySprite = { cv, x0, y0, w, h, pad }; ferryKey = key;
    return ferrySprite;
  }

  function drawFerry(g, F, b, mode, moving, t) {
    const s = getFerry(mode), dark = isDark();
    // feathered V-wake ribbons & bow foam when under way
    if (moving > 0.02 && mode === 'ink') {
      for (const side of [-1, 1]) {
        const pts = [];
        for (let i = 0; i <= 10; i++) {
          const d = i * 14 * F.s;
          pts.push([F.x - 114 * F.s - d, F.y + 1 + side * d * 0.13 + Math.sin(t * 6 + i) * 0.8]);
        }
        ink(g, pts, { width: 1.4 * F.s + 0.4, color: dark ? '#b8caef' : '#ffffff', alpha: (dark ? 0.34 : 0.62) * moving, jitter: 0.5, seed: side + 40, taper: 26 });
      }
      g.save();
      g.strokeStyle = dark ? 'rgba(184,202,239,0.35)' : 'rgba(255,255,255,0.65)';
      g.lineWidth = 1.4 * F.s;
      g.beginPath(); g.arc(F.x + 106 * F.s, F.y + 1, 8 * F.s, -0.4, 0.9); g.stroke();
      g.restore();
    }
    g.save(); g.translate(F.x, F.y + b.dy * F.s); g.rotate(b.roll); g.scale(F.s, F.s);
    if (mode === 'ink') {
      // tight dark waterline contact shadow + soft muted broken reflection (zero laterite pixels in reflection)
      g.fillStyle = dark ? 'rgba(3,6,16,0.48)' : 'rgba(20,40,56,0.28)';
      g.beginPath(); g.ellipse(0, 1.2, 108, 3.2, 0, 0, TAU); g.fill();
      g.save();
      g.scale(1, -0.42);
      g.globalAlpha = dark ? 0.22 : 0.10;
      g.drawImage(s.cv, s.x0, s.y0, s.w, s.h);
      g.restore();
      for (let ry = 4; ry < 32; ry += 5) {
        g.fillStyle = dark ? `rgba(10,18,40,${0.48 - ry * 0.01})` : `rgba(105,146,162,${0.30 - ry * 0.007})`;
        g.fillRect(-108 + ry * 0.8, ry, 216 - ry * 1.6, 2.2);
      }
    }
    g.drawImage(s.cv, s.x0, s.y0, s.w, s.h);
    g.restore();
  }

  // ── lamps: lit behind, glowing where the ferry is, dark ahead ─────────────
  function lamp(g, i, state, mode) {
    const c = palette(), dark = isDark(), L = lampAt(i), k = L.k, x = L.x, y = L.y, pen = mode === 'hair' ? c.ink : c.pen;
    const bw = 8 * k + 2, bh = 12 * k + 2;
    if (state !== 'dark' && mode === 'ink') {
      const R = (state === 'here' ? 78 : 38) * (0.55 + k * 0.65), a = state === 'here' ? (dark ? 0.85 : 0.56) : (dark ? 0.48 : 0.3);
      glowDot(g, x, y, R, '255,210,120', a);
      const wy = i === STOPS - 1 ? 700 : STOP_AT[i].y + 10 * k;
      for (let j = 0; j < 6; j++) {
        g.fillStyle = `rgba(255,205,120,${a * (0.48 - j * 0.07)})`;
        g.fillRect(x - (6 - j * 0.8) * k * 1.5, wy + j * 5.8 * k, (12 - j * 1.6) * k * 1.5, 1.5 * k + 0.6);
      }
      if (i === STOPS - 1 && dark) {
        g.save(); g.translate(1092, 632); g.rotate(-0.35); g.scale(1, 0.4);
        glowDot(g, 0, 0, 84, '255,202,110', state === 'here' ? 0.28 : 0.14);
        g.restore();
      }
    }
    const box = [[x - bw / 2, y - bh / 2], [x + bw / 2, y - bh / 2], [x + bw / 2, y + bh / 2], [x - bw / 2, y + bh / 2]];
    if (mode === 'hair') {
      g.strokeStyle = c.ink; g.lineWidth = hair(); g.stroke(toPath(box));
      if (state !== 'dark') { g.fillStyle = c.ink; g.globalAlpha = state === 'here' ? 1 : 0.45; g.fill(toPath(box)); g.globalAlpha = 1; }
      g.beginPath(); g.moveTo(x - bw / 2 - 2, y - bh / 2); g.lineTo(x, y - bh / 2 - 4 * k - 2); g.lineTo(x + bw / 2 + 2, y - bh / 2); g.stroke();
      return;
    }
    g.fillStyle = state === 'dark' ? tone('#5d6470', 0.25) : state === 'here' ? '#fff4d4' : '#f6d48e';
    g.fill(toPath(box));
    ink(g, box, { width: 0.95, color: dark ? '#1a2032' : pen, alpha: 0.9, closed: true, jitter: 0.15, seed: i });
    ink(g, [[x - bw / 2 - 2, y - bh / 2], [x, y - bh / 2 - 4 * k - 2], [x + bw / 2 + 2, y - bh / 2]], { width: 1.2, color: dark ? '#1a2032' : pen, alpha: 0.9, jitter: 0.15, seed: i + 5, taper: 0 });
  }

  function kite(g, K, mode) {
    if (!K || mode !== 'ink') return;
    const c = palette(), dark = isDark(), x = K.x, y = K.y, span = 27, lift = 5 + K.flap * 6;
    g.save(); g.translate(x, y); g.rotate(K.tilt); g.scale(K.dir, 1);
    const wing = side => [[0, 0], [side * span * 0.48, -lift * 0.65], [side * span, -lift * 0.15 + 3], [side * span * 0.55, 4.2], [0, 3]];
    for (const sd of [-1, 1]) {
      fillPts(g, wing(sd), dark ? '#2a1a18' : '#8b4220');
      ink(g, wing(sd), { width: 0.8, color: dark ? '#0d1224' : c.pen, alpha: 0.85, closed: true, jitter: 0.15, seed: sd + 3 });
    }
    g.fillStyle = dark ? '#cfc9ba' : '#f4efe4'; g.beginPath(); g.ellipse(4.5, 1, 5, 3, 0, 0, TAU); g.fill();
    g.fillStyle = dark ? '#2a1a18' : '#8b4220'; g.beginPath(); g.moveTo(-3, 1); g.lineTo(-13, -1.5); g.lineTo(-11, 2); g.lineTo(-13, 5.5); g.fill();
    g.restore();
  }

  // ── a frame ────────────────────────────────────────────────────────────
  function stateOf(i, at) { const d = i - at; return Math.abs(d) < 0.02 ? 'here' : d < 0 ? 'lit' : 'dark'; }

  return {
    render(d, frame) {
      lastData = d;
      const mode = reg === 'quiet' ? 'hair' : 'ink', t = frame.time;
      const target = d.target - 1, still = frame.still || reg === 'quiet';
      if (frame.epoch !== epoch) { epoch = frame.epoch; pos = null; }
      if (pos === null) { pos = target; from = goal = target; since = dur = 0; }
      else if (target !== goal) { from = pos; goal = target; since = 0; dur = journeyTime(from, goal, reg); }
      const dt = Math.max(0, t - lastT); lastT = t;
      if (still) { pos = goal; dur = 0; }
      else if (dur > 0) { since += Math.min(dt, 0.1); pos = journey(from, goal, since, dur); if (since >= dur) { pos = goal; dur = 0; } }
      const moving = dur > 0 ? Math.sin(Math.PI * clamp(since / dur)) : 0;

      const ck = frame.calm.map(r => `${r.x | 0},${r.y | 0},${r.w | 0},${r.h | 0}`).join(';');
      if (ck !== calmKey) { calmKey = ck; lastKey = ''; }
      const cel = still ? 0 : d.boil % 3;
      const kb = frame.pointer.keyboard && frame.pointer.inside && reg === 'playful' ? `${frame.pointer.x | 0},${frame.pointer.y | 0}` : '';
      const key = `${mode}|${isDark()}|${cel}|${pos.toFixed(4)}|${still ? 0 : d.boil}|${ck}|${kb}|${st.canvas.width}`;
      if (key === lastKey) return;
      lastKey = key;

      const g = st.begin();
      st.blit(st.cached(`world|${mode}|${isDark()}|${d.seed}`, gg => world(gg, mode)));
      st.blit(st.cached(`water|${mode}|${isDark()}|${cel}|${ck}`, gg => waterCel(gg, cel, frame.calm, mode)));
      for (let i = 0; i < STOPS; i++) lamp(g, i, stateOf(i, Math.round(pos * 50) / 50), mode);
      const F = ferryAt(pos);
      drawFerry(g, F, still ? { dy: 0, roll: 0 } : d.bob, mode, moving, t);
      if (!still) kite(g, d.kite, mode);
      if (kb) {
        const p = frame.pointer;
        g.save(); g.lineWidth = 3; g.strokeStyle = 'rgba(20,24,40,0.55)'; g.beginPath(); g.arc(p.x, p.y, 16, 0, TAU); g.stroke();
        g.lineWidth = 1.6; g.strokeStyle = '#fbf8ef'; g.stroke(); g.restore();
      }
    },
    setRegister(r) { reg = r; ferrySprite = null; lastKey = ''; invalidate(); },
    restyle() { colors = null; ferrySprite = null; st.memo.clear(); lastKey = ''; invalidate(); },
    /** Click, Enter or Space in playful: on to the next stop; after the last, home to the first. */
    activate() {
      if (reg !== 'playful' || !scene) return;
      const now = scene.params.step ?? 1;
      scene.set({ step: now >= STOPS ? 1 : now + 1 });
    },
    destroy() { st.destroy(); ferrySprite = null; },
  };
}
