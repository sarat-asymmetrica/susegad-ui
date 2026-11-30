// Pahat: the canvas renderer. Owns every side effect.
//
// quiet    a hairline still: the window and its shutters, the palms and a
//          neighbour's roof outside, a cat asleep on the sill, the notebook,
//          the laptop and the steel tumbler on the desk
// warm     ink and wash: the sky goes from indigo to first light, the stars
//          fade, the morning star holds on, the room comes out of the dark and
//          a few birds cross; then it rests
// playful  your hand moves the dawn: left is half past four, right is first
//          light; Enter or Space plays it again from the dark

import { stage, rng, clamp, lerp, TAU, smoothstep, hexToRgb, ink, hatch, toPath, ellipse, catmull, grainPattern, N, boil } from '../../engine/index.js';
import { readColors } from '../../core/colors.js';
import { W, H, WIN, DESK, DAWN, dawn } from './model.js';

const mixHex = (a, b, t) => { const A = hexToRgb(a), B = hexToRgb(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const trace = (g, pts, closed = true) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (closed) g.closePath(); };
const lin = (g, x0, y0, x1, y1, stops) => { const gr = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) gr.addColorStop(o, c); return gr; };

const FR = 26, SILL = { y: WIN.sill, d: 28, over: 28 };
const TUMBLER = { x: 912, y: 710, rt: 26, rb: 21, h: 78 };
const LAP = { base: [[570, 718], [774, 738], [814, 668], [628, 650]], lid: [[628, 650], [814, 668], [824, 536], [616, 520]] };
const CAT = { x: 868, y: SILL.y };
const SEPIA = '#2a1c12';

export function createRenderer(host, { register, scene, invalidate }) {
  const st = stage(host, { W, H });
  let reg = register, colors = null, lastKey = '', epoch = -1, scrub = null, travel = 0;
  let layers = null, job = null, readyResolve = null;
  const ready = new Promise(r => { readyResolve = r; });
  st.onresize = () => { layers = null; job = null; lastKey = ''; invalidate(); };

  function palette() {
    return (colors ??= readColors(host, {
      paper: 'var(--sg-paper, light-dark(#f1ede4, #151a2b))',
      ink: 'var(--sg-ink, light-dark(#1d2742, #ebe5d6))',
      pencil: 'var(--sg-pencil, light-dark(#8e93a6, #6e6a5e))',
      lime: 'var(--sg-pahat-wall, #e3d8c3)',
      teak: 'var(--sg-pahat-teak, #8a5a33)',
      shutter: 'var(--sg-pahat-shutter, #3d6f78)',
      laterite: 'var(--sg-laterite, #b3563a)',
      paddy: 'var(--sg-paddy, #5b8b3b)',
      sea: 'var(--sg-sea, #6f98a8)',
      indigo: 'var(--sg-indigo, #2b3a6b)',
      dark: 'light-dark(#000000, #ffffff)',
    }));
  }
  const isDark = () => palette().dark !== '#000000';
  const hairW = () => (1.1 * W) / (st.canvas.clientWidth || W);

  function strokeHair(g, pts, { fill = false, closed = true, pencil = false, w = 1 } = {}) {
    const c = palette();
    if (fill) { g.fillStyle = c.paper; g.fill(toPath(pts, closed)); }
    g.strokeStyle = pencil ? c.pencil : c.ink;
    g.lineWidth = hairW() * (pencil ? 0.78 : w);
    g.lineJoin = 'round'; g.lineCap = 'round';
    trace(g, pts, closed); g.stroke();
  }

  function part(g, pts, mode, { fill = null, alpha = 1, shade = null, edge = SEPIA, ew = 1.05, closed = true, seed = 0, pencil = false } = {}) {
    if (mode === 'hair') { strokeHair(g, pts, { fill: !!fill, closed, pencil }); return; }
    if (fill) { g.save(); g.globalAlpha *= alpha; g.fillStyle = fill; trace(g, pts, closed); g.fill(); g.restore(); }
    if (shade) hatch(g, pts, { spacing: 2.8, width: 0.65, color: SEPIA, alpha: 0.3, seed, ...shade });
    if (edge) ink(g, pts, { width: ew, color: edge, alpha: 0.85, closed, jitter: 0.38, seed: seed + 1, taper: closed ? 12 : 6 });
  }

  // Smooth teak timber piece with sheen gradient, wood grain, and bevel catchlight
  function teakPiece(g, x, y, w, h, vert, mode, baseHex, seed, darkTheme) {
    const pts = rect(x, y, x + w, y + h);
    if (mode === 'hair') { strokeHair(g, pts, { fill: true }); return; }
    const hi = mixHex(baseHex, '#ffdcb8', darkTheme ? 0.14 : 0.24);
    const lo = mixHex(baseHex, '#120804', darkTheme ? 0.55 : 0.36);
    g.fillStyle = vert ? lin(g, x, 0, x + w, 0, [[0, hi], [0.45, baseHex], [1, lo]]) : lin(g, 0, y, 0, y + h, [[0, hi], [0.45, baseHex], [1, lo]]);
    g.fillRect(x, y, w, h);
    hatch(g, pts, { angle: vert ? Math.PI / 2 : 0, spacing: 2.5, seg: [26, 95], gap: 0.15, width: 0.6, color: '#1b0e06', alpha: 0.28, wobble: 0.6, seed });
    hatch(g, pts, { angle: vert ? Math.PI / 2 : 0, spacing: 7, seg: [14, 50], gap: 0.7, width: 0.5, color: '#c89b6d', alpha: 0.18, wobble: 0.4, seed: seed + 3 });
    ink(g, pts, { width: 1.05, color: '#1e1008', alpha: 0.8, closed: true, jitter: 0.28, seed: seed + 5, taper: 6 });
  }

  // ── Outside view (static hills, mist, Goan tiled cottage) ───────────────
  function paintView(g, mode, darkTheme) {
    const c = palette(), { x0, x1, top } = WIN, sy = SILL.y;
    g.save();
    g.beginPath(); g.rect(x0, top, x1 - x0, sy - top); g.clip();
    if (mode !== 'hair') g.clearRect(x0, top, x1 - x0, sy - top);

    // Far misty Western Ghats ridge
    const farPts = [[x0 - 10, sy]];
    for (let x = x0 - 10; x <= x1 + 10; x += 10) {
      farPts.push([x, sy - 98 - Math.sin((x - x0) * 0.0052 + 0.4) * 26 - N.fbm(x * 0.004, 2.3, 0, 3) * 30]);
    }
    farPts.push([x1 + 10, sy]);
    if (mode === 'hair') {
      strokeHair(g, farPts.slice(1, -1), { closed: false, pencil: true });
    } else {
      const fCol = darkTheme ? '#4a5a70' : mixHex(c.sea, '#687a84', 0.48);
      g.fillStyle = lin(g, 0, sy - 145, 0, sy - 40, [[0, fCol], [1, mixHex(fCol, '#dcd4c8', 0.42)]]);
      trace(g, farPts); g.fill();
      // Dawn mist settling in the valley
      g.fillStyle = lin(g, 0, sy - 92, 0, sy - 48, [[0, 'rgba(232,220,210,0)'], [1, darkTheme ? 'rgba(180,192,216,0.34)' : 'rgba(242,228,214,0.58)']]);
      g.fillRect(x0, sy - 92, x1 - x0, 50);
    }

    // Mid lush hill with organic tree-crown silhouette
    const midPts = [[x0 - 10, sy]];
    for (let x = x0 - 10; x <= x1 + 10; x += 6) {
      const crown = Math.pow(Math.abs(N.fbm(x * 0.025, 7.1, 0, 3)), 0.75) * 20;
      midPts.push([x, sy - 62 - Math.sin((x - x0) * 0.008 + 1.2) * 16 - crown]);
    }
    midPts.push([x1 + 10, sy]);
    if (mode === 'hair') {
      strokeHair(g, midPts.slice(1, -1), { closed: false, pencil: true });
    } else {
      const mCol = darkTheme ? '#28363a' : mixHex(c.paddy, '#283b34', 0.58);
      g.fillStyle = lin(g, 0, sy - 96, 0, sy, [[0, mCol], [1, mixHex(mCol, '#17231e', 0.45)]]);
      trace(g, midPts); g.fill();
      hatch(g, midPts, { angle: -0.75, spacing: 3.4, seg: [4, 12], width: 0.6, color: '#16221c', alpha: 0.28, seed: 16 });
    }

    // Neighbour's Goan tiled-roof cottage tucked into the tree line
    const hx = x0 + 422, hw = 176, hy = sy - 64;
    const roof = [[hx - 22, hy + 5], [hx + hw * 0.48, hy - 44], [hx + hw + 22, hy + 5]];
    const wall = rect(hx, hy, hx + hw, sy);
    if (mode === 'hair') {
      strokeHair(g, wall, { fill: true, pencil: true });
      strokeHair(g, roof, { fill: true });
      strokeHair(g, rect(hx + 24, hy + 18, hx + 52, hy + 46), { pencil: true });
      // Arched veranda opening
      g.beginPath(); g.moveTo(hx + 86, sy); g.lineTo(hx + 86, hy + 26);
      g.arc(hx + 112, hy + 26, 26, Math.PI, 0); g.lineTo(hx + 138, sy);
      g.strokeStyle = c.pencil; g.lineWidth = hairW() * 0.78; g.stroke();
    } else {
      const wHi = darkTheme ? '#6b655c' : '#efe3cc', wLo = darkTheme ? '#45413c' : '#c6b69c';
      g.fillStyle = lin(g, hx, hy, hx + hw, hy + 40, [[0, wHi], [1, wLo]]);
      trace(g, wall); g.fill();
      // Eave shadow on cottage plaster
      g.fillStyle = 'rgba(20,12,8,0.28)'; g.fillRect(hx, hy, hw, 12);
      // Shaded veranda arch
      g.fillStyle = darkTheme ? '#1a1b22' : '#352b25';
      g.beginPath(); g.moveTo(hx + 86, sy); g.lineTo(hx + 86, hy + 26);
      g.arc(hx + 112, hy + 26, 26, Math.PI, 0); g.lineTo(hx + 138, sy); g.closePath(); g.fill();
      // Cottage window frame
      g.fillStyle = darkTheme ? '#181920' : '#2e2722';
      g.fillRect(hx + 24, hy + 18, 28, 28);
      ink(g, rect(hx + 24, hy + 18, hx + 52, hy + 46), { width: 0.85, color: '#241810', alpha: 0.75, closed: true, seed: 18 });
      // Mangalore terracotta roof
      const rHi = darkTheme ? '#6e3426' : mixHex(c.laterite, '#e08b5c', 0.2);
      const rLo = darkTheme ? '#3b1912' : mixHex(c.laterite, '#3d150a', 0.35);
      g.fillStyle = lin(g, hx, hy - 44, hx + hw, hy + 6, [[0, rHi], [0.55, darkTheme ? '#542419' : c.laterite], [1, rLo]]);
      trace(g, roof); g.fill();
      for (let i = 1; i < 6; i++) {
        const y = hy + 4 - i * 8, half = (hw / 2 + 20) * (1 - i / 6.3);
        for (let x = hx + hw * 0.48 - half; x < hx + hw * 0.48 + half - 8; x += 13) {
          ink(g, [[x, y], [x + 6.5, y - 3.5], [x + 13, y]], { width: 0.75, color: '#2d0f07', alpha: 0.55, jitter: 0.25, seed: x + i, taper: 2 });
        }
      }
      ink(g, roof, { width: 1.1, color: '#2a120a', alpha: 0.85, closed: true, jitter: 0.35, seed: 19 });
    }

    // Foreground compound foliage mounding along the lower edge
    const bush = [[x0 - 10, sy]];
    for (let x = x0 - 10; x <= x1 + 10; x += 8) {
      const dip = x > hx + 70 && x < hx + 150 ? 4 : 18;
      bush.push([x, sy - dip - Math.abs(N.fbm(x * 0.032, 11.4, 0, 3)) * 22]);
    }
    bush.push([x1 + 10, sy]);
    if (mode !== 'hair') {
      g.fillStyle = darkTheme ? '#17231e' : mixHex(c.paddy, '#1c2b22', 0.65);
      trace(g, bush); g.fill();
      hatch(g, bush, { angle: -0.9, spacing: 2.6, seg: [3, 8], width: 0.6, color: '#0e1712', alpha: 0.35, seed: 21 });
    } else {
      strokeHair(g, bush.slice(1, -1), { closed: false, pencil: true });
    }
    g.restore();
  }

  // Graceful coconut palms (drawn per-frame in warm/playful for gentle sway + rim light)
  function drawPalm(g, p, mode, sway = 0, rim = 0, darkTheme = false) {
    const sy = SILL.y;
    // Keep leftmost palm clear of SKYBOX (310..400, 70..120)
    const h = p.x < 460 ? Math.min(p.h, 232) : p.h;
    const trunk = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      trunk.push([p.x + p.lean * h * Math.pow(u, 1.35) + sway * h * 0.18 * u * u, sy + 26 - (h + 26) * u]);
    }
    const top = trunk[14];
    if (mode === 'hair') {
      strokeHair(g, trunk, { closed: false, pencil: true });
    } else {
      const tCol = darkTheme ? '#272420' : '#3d372e';
      for (let i = 0; i < trunk.length - 1; i++) {
        ink(g, [trunk[i], trunk[i + 1]], { width: lerp(8.8, 4.4, i / 14), color: tCol, alpha: 0.95, jitter: 0.18, seed: p.seed + i, taper: 0 });
      }
      if (rim > 0.05) {
        g.save(); g.strokeStyle = `rgba(255,214,158,${0.32 * rim})`; g.lineWidth = 1.4; g.lineCap = 'round';
        trace(g, trunk.map(([x, y]) => [x + 1.5, y]), false); g.stroke(); g.restore();
      }
      for (let i = 1; i < 14; i++) {
        const [x, y] = trunk[i], w = lerp(4.2, 2.1, i / 14);
        ink(g, [[x - w, y], [x + w, y + 1.2]], { width: 0.75, color: '#171410', alpha: 0.5, jitter: 0.15, seed: i, taper: 0 });
      }
    }

    const r = rng(`fr:${p.seed}`), c = palette();
    const fCol = darkTheme ? '#1a2a24' : mixHex(c.paddy, '#1c2b22', 0.54);
    const wind = sway * 2.2;
    for (let f = 0; f < p.fr; f++) {
      const a = lerp(-Math.PI - 0.45, 0.45, (f + r.range(0.28, 0.72)) / p.fr) + p.ph;
      const len = h * r.range(0.32, 0.43), droop = r.range(0.5, 0.78);
      const at = u => [top[0] + Math.cos(a) * len * u + wind * len * 0.45 * u * u, top[1] + Math.sin(a) * len * u * 0.58 + len * droop * u * u];
      const spine = []; for (let u = 0; u <= 1.001; u += 0.1) spine.push(at(u));
      if (mode === 'hair') { strokeHair(g, spine, { closed: false, pencil: true }); continue; }

      ink(g, spine, { width: 2.0, color: fCol, alpha: 0.95, jitter: 0.3, seed: p.seed + f, taper: 16 });
      g.save();
      g.strokeStyle = fCol; g.lineWidth = 1.15; g.lineCap = 'round'; g.globalAlpha = 0.88;
      g.beginPath();
      for (let u = 0.12; u < 0.98; u += 0.065) {
        const [x, y] = at(u), [x2, y2] = at(u + 0.015), l = Math.hypot(x2 - x, y2 - y) || 1;
        const tx = (x2 - x) / l, ty = (y2 - y) / l, ll = len * 0.21 * (1 - 0.58 * u) + 1.5;
        for (const sd of [-1, 1]) {
          const dx = tx * 0.35 - ty * sd * 0.95 + wind * 0.4, dy = ty * 0.35 + tx * sd * 0.95 + 0.92;
          const m = Math.hypot(dx, dy) || 1, mx = x + (dx / m) * ll * 0.5, my = y + (dy / m) * ll * 0.42;
          g.moveTo(x, y); g.quadraticCurveTo(mx, my, x + (dx / m) * ll, y + (dy / m) * ll);
        }
      }
      g.stroke();
      if (rim > 0.08) {
        g.strokeStyle = `rgba(255,212,150,${0.26 * rim})`; g.lineWidth = 1.1;
        trace(g, spine.map(([x, y]) => [x, y - 1]), false); g.stroke();
      }
      g.restore();
    }
  }

  // ── Sleeping cat on the teak sill ───────────────────────────────────────
  function drawCat(g, mode, darkTheme) {
    const { x, y } = CAT;
    // Curled sleeping spine & haunch silhouette
    const body = catmull([
      [x - 52, y - 4], [x - 56, y - 15], [x - 42, y - 28], [x - 16, y - 38],
      [x + 16, y - 39], [x + 42, y - 30], [x + 54, y - 14], [x + 50, y - 3],
      [x + 20, y - 1], [x - 20, y - 1],
    ], 5, true);
    const head = catmull([
      [x - 56, y - 14], [x - 60, y - 24], [x - 51, y - 33], [x - 35, y - 34],
      [x - 25, y - 24], [x - 28, y - 12], [x - 42, y - 9],
    ], 4, true);
    const earL = [[x - 54, y - 30], [x - 56, y - 45], [x - 43, y - 34]];
    const earR = [[x - 40, y - 34], [x - 30, y - 45], [x - 28, y - 29]];
    const paw1 = ellipse(x - 54, y - 5, 11, 5, { n: 18 });
    const paw2 = ellipse(x - 36, y - 4, 10, 4.5, { n: 18 });
    const tail = catmull([[x + 47, y - 11], [x + 57, y - 4], [x + 42, y + 3], [x + 8, y + 3], [x - 22, y + 1]], 5, false);

    if (mode === 'hair') {
      strokeHair(g, body, { fill: true });
      strokeHair(g, earL, { fill: true }); strokeHair(g, earR, { fill: true });
      strokeHair(g, head, { fill: true });
      strokeHair(g, paw1, { fill: true }); strokeHair(g, paw2, { fill: true });
      strokeHair(g, tail, { closed: false, w: 2.2 });
      // Closed crescent eyes
      for (const ex of [x - 49, x - 37]) strokeHair(g, [[ex - 3, y - 21], [ex, y - 19], [ex + 3, y - 21]], { closed: false, w: 0.9 });
      return;
    }

    // Contact shadow on the teak sill
    g.fillStyle = 'rgba(20,10,4,0.34)';
    g.beginPath(); g.ellipse(x + 2, y + 2, 62, 5.5, 0, 0, TAU); g.fill();

    const furTop = darkTheme ? '#8c7660' : '#b89b7a';
    const furMid = darkTheme ? '#675442' : '#967b5e';
    const furDark = darkTheme ? '#3f3227' : '#65503b';
    const bodyGr = lin(g, 0, y - 40, 0, y, [[0, furTop], [0.55, furMid], [1, furDark]]);

    // Body + haunch shading
    g.fillStyle = bodyGr; trace(g, body); g.fill();
    hatch(g, body, { angle: -0.5, spacing: 2.3, seg: [3, 8], color: '#2e2014', alpha: 0.35, seed: 70, density: (_, py) => smoothstep(y - 26, y, py) });
    // Mackerel tabby stripes curved along the back
    for (let i = 0; i < 6; i++) {
      const sx = x - 18 + i * 11, arch = Math.abs(i - 2.5) * 1.8;
      ink(g, [[sx, y - 36 + arch], [sx + 3, y - 27 + arch * 0.5], [sx + 5, y - 16]], { width: 2.2, color: '#3b2b1d', alpha: 0.5, jitter: 0.25, seed: 80 + i, taper: 5 });
    }
    ink(g, body, { width: 1.0, color: '#24180e', alpha: 0.8, closed: true, jitter: 0.28, seed: 71 });

    // Wrapped tail with tabby rings
    ink(g, tail, { width: 7.5, color: furMid, alpha: 0.98, jitter: 0.2, seed: 73, taper: 6 });
    ink(g, tail, { width: 1.1, color: '#24180e', alpha: 0.45, jitter: 0.2, seed: 74, taper: 4 });

    // Ears with inner blush
    for (const [e, s] of [[earL, 75], [earR, 76]]) {
      g.fillStyle = furMid; trace(g, e); g.fill();
      const mid = [(e[0][0] + e[1][0] + e[2][0]) / 3, (e[0][1] + e[1][1] + e[2][1]) / 3 + 1];
      g.fillStyle = darkTheme ? '#8f695d' : '#cfa294';
      trace(g, [lerp2(e[0], mid, 0.35), lerp2(e[1], mid, 0.3), lerp2(e[2], mid, 0.35)]); g.fill();
      ink(g, e, { width: 0.95, color: '#24180e', alpha: 0.8, closed: true, jitter: 0.2, seed: s });
    }

    // Tucked paws
    for (const [pw, s] of [[paw1, 77], [paw2, 78]]) {
      g.fillStyle = darkTheme ? '#9d8974' : '#d6c1a8'; trace(g, pw); g.fill();
      ink(g, pw, { width: 0.85, color: '#2e2014', alpha: 0.75, closed: true, jitter: 0.2, seed: s });
    }

    // Head + closed eyes + nose + whiskers + dawn rim highlight
    g.fillStyle = lin(g, x - 58, y - 34, x - 28, y - 10, [[0, furTop], [1, furMid]]);
    trace(g, head); g.fill();
    ink(g, head, { width: 1.0, color: '#24180e', alpha: 0.8, closed: true, jitter: 0.22, seed: 79 });
    // M-mark & peaceful closed eyes & nose
    for (const dx of [-4, 0, 4]) ink(g, [[x - 43 + dx, y - 31], [x - 43 + dx * 0.7, y - 26]], { width: 0.9, color: '#3b2b1d', alpha: 0.45, jitter: 0.1, seed: 90 + dx, taper: 1 });
    for (const ex of [x - 49, x - 37]) ink(g, [[ex - 3.2, y - 21], [ex, y - 18.8], [ex + 3.2, y - 21]], { width: 1.05, color: SEPIA, alpha: 0.9, jitter: 0.1, seed: ex | 0, taper: 1 });
    g.fillStyle = '#c47b74'; g.beginPath(); g.arc(x - 43, y - 16, 1.8, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,246,232,0.45)'; g.lineWidth = 0.65;
    for (const sd of [-1, 1]) for (const dy of [-1, 1.5]) {
      g.beginPath(); g.moveTo(x - 43 + sd * 5, y - 15 + dy);
      g.quadraticCurveTo(x - 43 + sd * 14, y - 14 + dy * 1.4, x - 43 + sd * 21, y - 12 + dy * 2.2); g.stroke();
    }
    // Warm dawn rim along spine & ear tips
    g.strokeStyle = 'rgba(255,222,175,0.34)'; g.lineWidth = 1.6; g.lineCap = 'round';
    trace(g, body.slice(2, 18), false); g.stroke();
  }
  const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

  // ── Desk props: Notebook & hexagonal pencil, 3/4 Laptop, Steel Tumbler ──
  function drawNotebook(g, mode, darkTheme) {
    const c = palette(), cx = 205, cy = 696, a = -0.075;
    const P = (x, y) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
    const cover = [P(-135, -50), P(135, -50), P(133, 55), P(-133, 55)];
    const left = [P(-129, -46), P(-62, -49), P(0, -40), P(0, 50), P(-64, 42), P(-127, 45)];
    const right = [P(0, -40), P(64, -49), P(129, -46), P(127, 45), P(64, 42), P(0, 50)];

    if (mode === 'hair') {
      strokeHair(g, cover, { fill: true });
      strokeHair(g, left, { fill: true }); strokeHair(g, right, { fill: true });
      for (let i = 0; i < 6; i++) {
        const y = -28 + i * 13;
        strokeHair(g, [P(-118, y), P(-10, y + 2)], { closed: false, pencil: true });
        strokeHair(g, [P(10, y + 2), P(118, y)], { closed: false, pencil: true });
      }
      strokeHair(g, [P(14, 30), P(23, 25), P(122, -13), P(125, -6), P(26, 32)], { fill: true });
      return;
    }

    // Cast shadow on desk
    g.fillStyle = 'rgba(18,10,4,0.34)';
    trace(g, [P(-132, -42), P(143, -44), P(140, 64), P(-130, 62)]); g.fill();
    // Cloth cover & stacked page edges
    part(g, cover, mode, { fill: darkTheme ? '#303440' : '#4a423a', seed: 90, ew: 1.0 });
    g.fillStyle = darkTheme ? '#8e8678' : '#d7ccb6';
    trace(g, [P(-127, 45), P(0, 50), P(127, 45), P(127, 51), P(0, 55), P(-127, 50)]); g.fill();

    // Left & right curved pages
    const pgHi = darkTheme ? '#9a9386' : '#f7f0de', pgMid = darkTheme ? '#787166' : '#ede2ca';
    g.fillStyle = lin(g, ...P(-128, 0), ...P(0, 0), [[0, mixHex(pgMid, '#2c2824', darkTheme ? 0.35 : 0.05)], [0.55, pgHi], [1, mixHex(pgMid, '#4a3d30', 0.28)]]);
    trace(g, left); g.fill();
    g.fillStyle = lin(g, ...P(0, 0), ...P(128, 0), [[0, mixHex(pgMid, '#4a3d30', 0.24)], [0.22, pgHi], [1, pgMid]]);
    trace(g, right); g.fill();

    // Ruled lines & ink notes
    for (let i = 0; i < 6; i++) {
      const y = -28 + i * 13;
      ink(g, [P(-118, y), P(-10, y + 2)], { width: 0.55, color: '#7d96b4', alpha: 0.45, jitter: 0.15, seed: i, taper: 0 });
      ink(g, [P(10, y + 2), P(118, y)], { width: 0.55, color: '#7d96b4', alpha: 0.45, jitter: 0.15, seed: i + 9, taper: 0 });
    }
    const r = rng('notes');
    for (let i = 0; i < 5; i++) {
      let x = -114; const y = -32 + i * 13;
      while (x < (i === 4 ? -44 : -14)) {
        const l = r.range(10, 26), pts = [];
        for (let u = 0; u <= l; u += 1.5) pts.push(P(x + u, y - Math.abs(Math.sin(u * 0.6 + i)) * 3.5));
        ink(g, pts, { width: 0.85, color: darkTheme ? '#23304d' : c.indigo, alpha: 0.72, jitter: 0.25, seed: i * 10 + x, taper: 2 });
        x += l + r.range(4, 8);
      }
    }
    ink(g, left, { width: 0.9, color: SEPIA, alpha: 0.65, closed: true, jitter: 0.25, seed: 91 });
    ink(g, right, { width: 0.9, color: SEPIA, alpha: 0.65, closed: true, jitter: 0.25, seed: 92 });
    ink(g, [P(0, -40), P(0, 50)], { width: 1.3, color: '#3a2b1e', alpha: 0.65, jitter: 0.15, seed: 93, taper: 4 });

    // Faceted hexagonal wooden pencil across right page + shadow
    g.strokeStyle = 'rgba(20,12,6,0.28)'; g.lineWidth = 5; g.lineCap = 'round';
    trace(g, [P(16, 34), P(125, -4)], false); g.stroke();
    ink(g, [P(28, 25), P(118, -10)], { width: 5.5, color: darkTheme ? '#a37728' : '#d9a338', alpha: 0.98, jitter: 0.1, seed: 94, taper: 0 });
    ink(g, [P(29, 23.5), P(117, -11.5)], { width: 1.8, color: darkTheme ? '#c99a40' : '#f2c663', alpha: 0.8, jitter: 0.1, seed: 95, taper: 0 });
    // Cedar tip, graphite, metal ferrule & eraser
    const tip = [P(14, 30.5), P(28, 22.5), P(30, 27.5)];
    g.fillStyle = darkTheme ? '#9e7d58' : '#dec096'; trace(g, tip); g.fill();
    ink(g, [P(13, 31), P(19, 28.5)], { width: 2.2, color: '#242220', alpha: 0.95, jitter: 0, seed: 96, taper: 2 });
    ink(g, [P(117, -10), P(122, -12)], { width: 5.8, color: '#9ea6b0', alpha: 0.95, jitter: 0, seed: 97, taper: 0 });
    ink(g, [P(122, -12), P(127, -14)], { width: 5.6, color: '#c97876', alpha: 0.95, jitter: 0, seed: 98, taper: 0 });
  }

  function drawLaptop(g, mode, darkTheme) {
    const { base, lid } = LAP;
    const kb = [[598, 704], [758, 720], [788, 675], [638, 661]];
    const pad = [[654, 720], [712, 726], [724, 708], [668, 703]];
    const scr = [[635, 644], [803, 659], [812, 545], [627, 530]];

    if (mode === 'hair') {
      strokeHair(g, base, { fill: true });
      strokeHair(g, kb, { pencil: true }); strokeHair(g, pad, { pencil: true });
      strokeHair(g, lid, { fill: true }); strokeHair(g, scr, { pencil: true });
      return;
    }

    // Grounded shadow + front chassis thickness
    g.fillStyle = 'rgba(16,8,4,0.38)';
    trace(g, base.map(([x, y], i) => [x + (i < 2 ? 10 : 6), y + (i < 2 ? 9 : 4)])); g.fill();
    const lip = [base[0], base[1], [base[1][0], base[1][1] + 5], [base[0][0], base[0][1] + 5]];
    g.fillStyle = darkTheme ? '#3f444d' : '#656a73'; trace(g, lip); g.fill();

    // Brushed aluminium deck
    const deckHi = darkTheme ? '#676e7a' : '#b2b7bf', deckLo = darkTheme ? '#434852' : '#7b8089';
    g.fillStyle = lin(g, 570, 650, 814, 738, [[0, deckLo], [0.55, deckHi], [1, deckLo]]);
    trace(g, base); g.fill();
    ink(g, base, { width: 1.0, color: '#1b1d22', alpha: 0.8, closed: true, jitter: 0.2, seed: 100 });

    // Recessed keyboard well + individual keycap rows + trackpad
    g.fillStyle = darkTheme ? '#282c34' : '#4a4e57'; trace(g, kb); g.fill();
    g.fillStyle = darkTheme ? '#181b21' : '#2a2d33';
    for (let r = 0; r < 5; r++) {
      const v0 = (r + 0.12) / 5, v1 = (r + 0.85) / 5;
      const lx0 = lerp(kb[3][0], kb[0][0], v0), ly0 = lerp(kb[3][1], kb[0][1], v0);
      const rx0 = lerp(kb[2][0], kb[1][0], v0), ry0 = lerp(kb[2][1], kb[1][1], v0);
      const lx1 = lerp(kb[3][0], kb[0][0], v1), ly1 = lerp(kb[3][1], kb[0][1], v1);
      const rx1 = lerp(kb[2][0], kb[1][0], v1), ry1 = lerp(kb[2][1], kb[1][1], v1);
      const cols = r === 4 ? 7 : 11;
      for (let k = 0; k < cols; k++) {
        const u0 = (k + 0.12) / cols, u1 = (k + 0.88) / cols;
        trace(g, [
          [lerp(lx0, rx0, u0), lerp(ly0, ry0, u0)], [lerp(lx0, rx0, u1), lerp(ly0, ry0, u1)],
          [lerp(lx1, rx1, u1), lerp(ly1, ry1, u1)], [lerp(lx1, rx1, u0), lerp(ly1, ry1, u0)],
        ]); g.fill();
      }
    }
    ink(g, pad, { width: 0.7, color: '#2b2e36', alpha: 0.55, closed: true, jitter: 0.12, seed: 101 });

    // Lid bezel + screen base
    g.fillStyle = lin(g, 616, 520, 824, 668, [[0, '#363b45'], [1, '#1c1f26']]);
    trace(g, lid); g.fill();
    ink(g, lid, { width: 1.05, color: '#111318', alpha: 0.9, closed: true, jitter: 0.2, seed: 102 });
    g.fillStyle = '#182030'; trace(g, scr); g.fill();
  }

  function drawTumbler(g, mode, darkTheme) {
    const { x, y, rt, rb, h } = TUMBLER;
    const topY = y - h;
    const rim = ellipse(x, topY, rt + 2, 6.8, { n: 32 });
    const body = [[x - rt, topY + 2], [x + rt, topY + 2], [x + rb, y - 2], ...ellipse(x, y - 2, rb, 5.2, { n: 18, start: 0, end: Math.PI })];

    if (mode === 'hair') {
      strokeHair(g, body, { fill: true });
      strokeHair(g, rim, { fill: true });
      strokeHair(g, ellipse(x, topY + 1, rt - 3, 4.4, { n: 24 }), { pencil: true });
      return;
    }

    // Contact shadow
    g.fillStyle = 'rgba(18,10,4,0.36)';
    g.beginPath(); g.ellipse(x - 10, y + 3, rb + 8, 5.8, -0.06, 0, TAU); g.fill();

    // Brushed stainless steel cylindrical shading (cool left -> bright specular -> dawn warm bounce right)
    const stGr = lin(g, x - rt, 0, x + rt, 0, [
      [0, darkTheme ? '#3f4752' : '#6f7782'],
      [0.24, darkTheme ? '#8694a6' : '#c6cdd6'],
      [0.36, '#f6f8fb'],
      [0.52, darkTheme ? '#677180' : '#9ca5b0'],
      [0.82, darkTheme ? '#4a4745' : '#85786c'],
      [1, darkTheme ? '#8a6b52' : '#d9b48d'],
    ]);
    g.fillStyle = stGr; trace(g, body); g.fill();
    // Subtle lathe rings
    for (const f of [0.22, 0.78]) {
      const yy = lerp(topY + 4, y - 4, f), rr = lerp(rt, rb, f);
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 0.8;
      trace(g, ellipse(x, yy, rr, 3.6, { n: 20, start: 0.1, end: Math.PI - 0.1 }), false); g.stroke();
    }
    ink(g, body, { width: 1.0, color: '#24262b', alpha: 0.78, closed: true, jitter: 0.18, seed: 110 });

    // Rolled steel rim + hot masala chai / filter coffee inside
    g.fillStyle = lin(g, x - rt, topY, x + rt, topY, [[0, '#7c848f'], [0.35, '#f2f5f8'], [0.85, '#9d8974'], [1, '#d8b792']]);
    trace(g, rim); g.fill();
    ink(g, rim, { width: 0.9, color: '#24262b', alpha: 0.75, closed: true, jitter: 0.15, seed: 112 });
    const chai = ellipse(x, topY + 1, rt - 3, 4.4, { n: 28 });
    g.fillStyle = lin(g, x - rt, topY, x + rt, topY, [[0, '#5a3214'], [0.5, '#9e6c3d'], [1, '#c49668']]);
    trace(g, chai); g.fill();
    g.fillStyle = 'rgba(255,236,204,0.35)';
    g.beginPath(); g.ellipse(x - 6, topY + 0.5, 7, 1.5, -0.1, 0, TAU); g.fill();
  }

  // ── The room painting (time-sliced) ─────────────────────────────────────
  function* paint(g, mode) {
    const c = palette(), d = lastData, darkTheme = isDark();
    const { x0, x1, top } = WIN, sy = SILL.y;

    // 1. Paper / wall ground
    if (mode === 'hair') {
      g.fillStyle = c.paper; g.fillRect(0, 0, W, H);
    } else {
      const wallTop = darkTheme ? '#232634' : mixHex(c.lime, '#ede3cf', 0.5);
      const wallBot = darkTheme ? '#1a1c28' : mixHex(c.lime, '#d3c4a9', 0.6);
      g.fillStyle = lin(g, 0, 0, 0, DESK, [[0, wallTop], [1, wallBot]]);
      g.fillRect(0, 0, W, DESK);
      // Soft plaster mottling (smooth upscaled low-res noise — never grainy wash!)
      const mw = 48, mh = 28, mc = document.createElement('canvas'); mc.width = mw; mc.height = mh;
      const mg = mc.getContext('2d'), img = mg.createImageData(mw, mh);
      for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
        const v = N.fbm(i * 0.14, j * 0.14, 0.3, 3), k = (j * mw + i) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = v > 0 ? 255 : 20;
        img.data[k + 3] = Math.min(255, Math.abs(v) * (darkTheme ? 22 : 30));
      }
      mg.putImageData(img, 0, 0);
      g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(mc, 0, 0, W, DESK); g.restore();
      const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.72);
      vg.addColorStop(0, 'rgba(15,12,20,0)'); vg.addColorStop(1, darkTheme ? 'rgba(6,8,18,0.45)' : 'rgba(50,35,20,0.16)');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
      yield;
      hatch(g, rect(0, 0, 72, DESK), { angle: 1.48, spacing: 3.4, seg: [26, 85], width: 0.6, color: darkTheme ? '#090b12' : SEPIA, alpha: 0.25, seed: 3, density: x => 1 - x / 72 });
      hatch(g, rect(x0 - 95, sy + SILL.d, x1 + 95, DESK), { angle: -0.9, spacing: 3.4, seg: [8, 20], width: 0.6, color: darkTheme ? '#080910' : SEPIA, alpha: 0.24, seed: 4, density: (x, y) => (1 - (y - sy - SILL.d) / (DESK - sy - SILL.d)) * smoothstep(x0 - 95, x0 + 30, x) * smoothstep(x1 + 95, x1 - 30, x) });
    }
    part(g, [[72, 0], [72, DESK]], mode, { closed: false, pencil: true, edge: darkTheme ? '#0f121b' : SEPIA, ew: 0.85, seed: 5 });
    yield;

    // 2. View outside (hair mode bakes palms too; ink mode builds static hills/cottage into view layer, leaving WIN open in room layer)
    if (mode === 'hair') {
      paintView(g, 'hair', darkTheme);
      for (const p of d.night.palms) { drawPalm(g, p, 'hair'); yield; }
    } else {
      g.clearRect(x0, top, x1 - x0, sy - top);
    }

    // 3. Open louvered teal shutters flanking the window
    const shutBase = darkTheme ? '#22444d' : c.shutter;
    const shutLo = mixHex(shutBase, '#0b181c', 0.45), shutHi = mixHex(shutBase, '#b6dce0', 0.22);
    for (const [a, b, side] of [[x0 - FR - 94, x0 - FR - 6, -1], [x1 + FR + 6, x1 + FR + 94, 1]]) {
      const leaf = rect(a, top - 8, b, sy - 2), inner = rect(a + 9, top + 6, b - 9, sy - 14);
      if (mode === 'hair') {
        strokeHair(g, leaf, { fill: true }); strokeHair(g, inner, { pencil: true });
        for (let y = top + 16; y < sy - 16; y += 9.5) strokeHair(g, [[a + 11, y], [b - 11, y + 1.5]], { closed: false, pencil: true });
      } else {
        // Wall cast shadow behind shutter
        g.fillStyle = darkTheme ? 'rgba(4,6,14,0.45)' : 'rgba(36,22,12,0.22)';
        trace(g, rect(a + side * 6, top, b + side * 6, sy + 6)); g.fill();
        g.fillStyle = lin(g, a, 0, b, 0, side < 0 ? [[0, shutLo], [0.5, shutBase], [1, shutHi]] : [[0, shutHi], [0.5, shutBase], [1, shutLo]]);
        trace(g, leaf); g.fill();
        // Recessed louver bay + individual 3D angled slats
        g.fillStyle = shutLo; trace(g, inner); g.fill();
        for (let y = top + 14; y < sy - 18; y += 9.5) {
          g.fillStyle = 'rgba(6,16,20,0.5)'; g.fillRect(a + 10, y + 3.5, b - a - 20, 2.5);
          g.fillStyle = shutBase; g.fillRect(a + 10, y, b - a - 20, 4);
          g.fillStyle = 'rgba(215,240,242,0.2)'; g.fillRect(a + 10, y, b - a - 20, 1.1);
        }
        ink(g, inner, { width: 0.8, color: '#0f2024', alpha: 0.7, closed: true, jitter: 0.2, seed: a + 2 });
        ink(g, leaf, { width: 1.05, color: '#0c1a1d', alpha: 0.85, closed: true, jitter: 0.28, seed: a | 0 });
        // Iron pintle hinges linking shutter to teak jamb
        for (const hy of [top + 38, sy - 58]) {
          g.fillStyle = '#1d2026';
          const hx = side < 0 ? b - 8 : a - 6;
          g.fillRect(hx, hy, 14, 5);
        }
      }
      yield;
    }

    // 4. Window casing, wrought-iron bars (first bar at x = 416.7 > 405!), & deep sill
    const teak = darkTheme ? '#4b3322' : mixHex(c.teak, '#3a2414', 0.14);
    for (const [x, y, w, h, v, s] of [
      [x0 - FR, top - FR, x1 - x0 + FR * 2, FR, false, 30],
      [x0 - FR, top, FR, sy - top, true, 31],
      [x1, top, FR, sy - top, true, 32],
    ]) teakPiece(g, x, y, w, h, v, mode, teak, s, darkTheme);
    yield;

    // 5 vertical wrought-iron bars (x = 416.7 .. 883.3) + transom bar (y = 198)
    for (let i = 1; i <= 5; i++) {
      const x = lerp(x0, x1, i / 6);
      if (mode === 'hair') {
        strokeHair(g, [[x - 1.5, top], [x - 1.5, sy]], { closed: false });
        strokeHair(g, [[x + 1.5, top], [x + 1.5, sy]], { closed: false, pencil: true });
      } else {
        g.fillStyle = lin(g, x - 2.6, 0, x + 2.6, 0, [[0, '#101218'], [0.45, '#2b2f3a'], [0.85, darkTheme ? '#69625d' : '#85715c'], [1, '#14161d']]);
        g.fillRect(x - 2.6, top, 5.2, sy - top);
      }
    }
    const transY = top + 134;
    if (mode === 'hair') {
      strokeHair(g, rect(x0, transY, x1, transY + 7), { fill: true });
    } else {
      g.fillStyle = lin(g, 0, transY, 0, transY + 7, [[0, darkTheme ? '#544e4a' : '#736252'], [0.45, '#23262e'], [1, '#101217']]);
      g.fillRect(x0, transY, x1 - x0, 7);
      for (let i = 1; i <= 5; i++) {
        const x = lerp(x0, x1, i / 6);
        g.fillStyle = '#1b1d24'; g.fillRect(x - 4, transY - 2, 8, 11);
      }
    }

    // Bevelled projecting teak sill + underside lip + wall cast shadow
    const sillTop = [[x0 - FR - SILL.over, sy], [x1 + FR + SILL.over, sy], [x1 + FR + SILL.over + 8, sy + SILL.d * 0.55], [x0 - FR - SILL.over - 8, sy + SILL.d * 0.55]];
    const sillLip = rect(x0 - FR - SILL.over - 8, sy + SILL.d * 0.55, x1 + FR + SILL.over + 8, sy + SILL.d);
    if (mode === 'hair') {
      strokeHair(g, sillTop, { fill: true }); strokeHair(g, sillLip, { fill: true });
    } else {
      g.fillStyle = 'rgba(14,8,4,0.34)'; g.fillRect(x0 - FR - SILL.over, sy + SILL.d, x1 - x0 + (FR + SILL.over) * 2, 9);
      const sillCol = mixHex(teak, darkTheme ? '#8a684e' : '#e8c498', 0.22);
      g.fillStyle = lin(g, 0, sy, 0, sy + SILL.d * 0.55, [[0, mixHex(sillCol, '#1a0c04', 0.2)], [0.65, sillCol], [1, mixHex(sillCol, '#ffe6c4', 0.16)]]);
      trace(g, sillTop); g.fill();
      hatch(g, sillTop, { angle: 0, spacing: 2.2, seg: [26, 95], width: 0.55, color: '#1b0e06', alpha: 0.24, seed: 50 });
      ink(g, sillTop, { width: 1.0, color: '#1e1008', alpha: 0.8, closed: true, jitter: 0.25, seed: 51 });
      teakPiece(g, sillLip[0][0], sillLip[0][1], sillLip[1][0] - sillLip[0][0], SILL.d * 0.45, false, mode, mixHex(teak, '#1a0c04', 0.28), 52, darkTheme);
    }
    yield;

    // 5. Sleeping tabby cat on the sill
    drawCat(g, mode, darkTheme);
    yield;

    // 6. Teak studio desk
    const deskRect = rect(0, DESK, W, H);
    if (mode === 'hair') {
      strokeHair(g, [[0, DESK], [W, DESK]], { closed: false, w: 1.2 });
      strokeHair(g, [[0, DESK + 12], [W, DESK + 12]], { closed: false, pencil: true });
    } else {
      const dkTop = darkTheme ? '#382418' : mixHex(c.teak, '#9a683e', 0.35);
      const dkBot = darkTheme ? '#1f130c' : mixHex(c.teak, '#3b200e', 0.48);
      g.fillStyle = lin(g, 0, DESK, 0, H, [[0, dkTop], [0.06, mixHex(dkTop, '#f0c492', darkTheme ? 0.1 : 0.22)], [0.16, dkTop], [1, dkBot]]);
      g.fillRect(0, DESK, W, H - DESK);
      // Organic flowing teak grain waves
      const r = rng('desk');
      g.save(); g.strokeStyle = darkTheme ? '#120a05' : SEPIA; g.lineCap = 'round';
      for (let k = 0; k < 24; k++) {
        const base = DESK + 10 + k * 9 + r.range(-2.5, 2.5);
        g.globalAlpha = r.range(0.1, 0.26); g.lineWidth = r.range(0.55, 1.2); g.beginPath();
        let x = r.range(-40, 100);
        while (x < W) {
          const len = r.range(100, 320); g.moveTo(x, base);
          for (let q = x + 12; q <= x + len; q += 12) g.lineTo(q, base + N(q * 0.004, k, 2) * 5.5);
          x += len + r.range(18, 95);
        }
        g.stroke();
      }
      g.restore();
      // Subtle bevel edge at DESK
      g.fillStyle = 'rgba(255,220,178,0.16)'; g.fillRect(0, DESK, W, 3);
      ink(g, [[0, DESK], [W, DESK]], { width: 1.35, color: '#1b0f07', alpha: 0.85, jitter: 0.25, seed: 62 });
    }
    yield;

    // 7. Foreground desk props
    drawNotebook(g, mode, darkTheme);
    yield;
    drawLaptop(g, mode, darkTheme);
    drawTumbler(g, mode, darkTheme);
    if (mode === 'ink') {
      g.save(); g.globalCompositeOperation = 'source-atop';
      g.fillStyle = grainPattern(g, darkTheme ? '#080910' : '#2a1c12', { lo: 0, hi: 0.45 });
      g.globalAlpha = darkTheme ? 0.09 : 0.12; g.fillRect(0, 0, W, H); g.restore();
    }
  }

  // ── Layer builder (time-sliced) ─────────────────────────────────────────
  function startBuild(mode) {
    const lit = document.createElement('canvas'); lit.width = st.canvas.width; lit.height = st.canvas.height;
    const g = lit.getContext('2d', { willReadFrequently: true }); g.setTransform(st.px, 0, 0, st.px, 0, 0);
    job = { mode, lit, it: paint(g, mode), done: false };
  }
  function step(budget = 8) {
    const t0 = performance.now();
    while (!job.done && performance.now() - t0 < budget) {
      const r = job.it.next();
      job.lit.getContext('2d').getImageData(0, 0, 1, 1);
      if (r.done) job.done = true;
    }
    if (!job.done) return false;
    const lit = document.createElement('canvas'); lit.width = job.lit.width; lit.height = job.lit.height;
    lit.getContext('2d').drawImage(job.lit, 0, 0);
    const darkTheme = isDark();

    let night = null, viewLit = null, viewNight = null;
    if (job.mode === 'ink') {
      night = document.createElement('canvas'); night.width = lit.width; night.height = lit.height;
      const ng = night.getContext('2d');
      ng.drawImage(lit, 0, 0);
      ng.globalCompositeOperation = 'source-atop';
      ng.fillStyle = darkTheme ? 'rgba(6,8,20,0.72)' : 'rgba(10,13,36,0.85)';
      ng.fillRect(0, 0, night.width, night.height);

      viewLit = document.createElement('canvas'); viewLit.width = lit.width; viewLit.height = lit.height;
      const vg = viewLit.getContext('2d'); vg.setTransform(st.px, 0, 0, st.px, 0, 0);
      paintView(vg, 'ink', darkTheme);

      viewNight = document.createElement('canvas'); viewNight.width = lit.width; viewNight.height = lit.height;
      const vng = viewNight.getContext('2d'); vng.drawImage(viewLit, 0, 0);
      vng.globalCompositeOperation = 'source-atop';
      vng.fillStyle = 'rgba(8,11,28,0.84)'; vng.fillRect(0, 0, viewNight.width, viewNight.height);
    }
    layers = { mode: job.mode, lit, night, viewLit, viewNight, dark: darkTheme };
    job = null;
    readyResolve?.(); readyResolve = null;
    return true;
  }

  // ── Per-frame sky, palms, dynamic light & steam ─────────────────────────
  function skyNow(g, f, S, t, darkTheme) {
    const { x0, x1, top } = WIN, sy = SILL.y;
    const midCol = f.u < 0.45
      ? mixHex('#1a214a', '#6b537a', f.u / 0.45)
      : f.u < 0.78
        ? mixHex('#6b537a', '#e6a88c', (f.u - 0.45) / 0.33)
        : mixHex('#e6a88c', '#d5e3ef', (f.u - 0.78) / 0.22);
    const gr = g.createLinearGradient(0, top, 0, sy - 64);
    gr.addColorStop(0, f.sky.top); gr.addColorStop(0.56, midCol); gr.addColorStop(1, f.sky.hor);
    g.fillStyle = gr; g.fillRect(x0, top, x1 - x0, sy - top);

    // Delicate dawn cloud wisps (kept out of SKYBOX 310..400, 70..120 at high u)
    if (f.u > 0.2) {
      const ca = smoothstep(0.2, 0.7, f.u) * (darkTheme ? 0.24 : 0.32);
      const clCol = f.u < 0.68 ? `rgba(218,162,158,${ca})` : `rgba(255,228,196,${ca})`;
      g.fillStyle = clCol;
      for (const [cx, cy, rx, ry] of [[x0 + 360, top + 115, 110, 12], [x0 + 530, top + 165, 130, 14], [x0 + 210, top + 195, 95, 10]]) {
        g.beginPath(); g.ellipse(cx, cy, rx, ry, -0.03, 0, TAU); g.fill();
      }
    }

    // Stars & morning star (Venus)
    if (f.stars > 0.01) {
      for (const s of S.stars) {
        const tw = 0.72 + 0.28 * Math.sin(t * 1.4 + s.tw);
        g.fillStyle = `rgba(255,248,232,${s.b * f.stars * tw})`;
        g.beginPath(); g.arc(s.x, s.y, 0.75 + s.b * 0.85, 0, TAU); g.fill();
      }
    }
    if (f.venus > 0.01) {
      const { x, y } = S.venus, gl = g.createRadialGradient(x, y, 0, x, y, 22);
      gl.addColorStop(0, `rgba(255,253,242,${f.venus})`);
      gl.addColorStop(0.22, `rgba(255,238,200,${0.55 * f.venus})`);
      gl.addColorStop(1, 'rgba(255,235,195,0)');
      g.fillStyle = gl; g.beginPath(); g.arc(x, y, 22, 0, TAU); g.fill();
      g.strokeStyle = `rgba(255,248,225,${0.55 * f.venus})`; g.lineWidth = 0.9;
      g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x + 8, y); g.moveTo(x, y - 8); g.lineTo(x, y + 8); g.stroke();
    }

    // Birds crossing in early light
    g.strokeStyle = '#1b1a22'; g.lineWidth = 1.4; g.lineCap = 'round';
    for (const b of f.birds) {
      const lift = b.s * (0.22 + 0.42 * b.flap);
      g.globalAlpha = b.a; g.beginPath();
      g.moveTo(b.x - b.s, b.y - lift); g.quadraticCurveTo(b.x - b.s * 0.45, b.y - b.s * 0.2, b.x, b.y + b.s * 0.12);
      g.quadraticCurveTo(b.x + b.s * 0.45, b.y - b.s * 0.2, b.x + b.s, b.y - lift); g.stroke();
    }
    g.globalAlpha = 1;
  }

  function lightNow(g, f, v, darkTheme) {
    // 1. Warm angled dawn sunlight shafts streaming across wall & teak desk (with soft mullion shadows)
    if (v > 0.02) {
      const strength = v * (darkTheme ? 0.46 : 0.72);
      g.save(); g.globalCompositeOperation = darkTheme ? 'screen' : 'soft-light';
      const sun = g.createRadialGradient(WIN.x0 + 420, SILL.y + 120, 20, WIN.x0 + 360, SILL.y + 160, 440);
      sun.addColorStop(0, `rgba(255,214,156,${strength})`);
      sun.addColorStop(0.6, `rgba(255,196,136,${strength * 0.42})`);
      sun.addColorStop(1, 'rgba(255,190,120,0)');
      g.fillStyle = sun;
      g.fillRect(140, SILL.y - 20, 960, H - SILL.y + 20);
      // Angled window-light panes cast onto the desk, feathering toward the foreground
      const paneGr = lin(g, 0, DESK, 0, H, [[0, `rgba(255,216,162,${v * (darkTheme ? 0.14 : 0.24)})`], [1, `rgba(255,204,142,${v * (darkTheme ? 0.03 : 0.06)})`]]);
      g.fillStyle = paneGr;
      for (let i = 0; i < 5; i++) {
        const bx0 = lerp(WIN.x0, WIN.x1, i / 6) + 10, bx1 = lerp(WIN.x0, WIN.x1, (i + 1) / 6) - 10;
        trace(g, [[bx0, DESK], [bx1, DESK], [bx1 - 92, H], [bx0 - 92, H]]); g.fill();
      }
      // Subtle warm dawn rim on the sleeping cat's silhouette
      const catRim = g.createRadialGradient(CAT.x - 10, CAT.y - 26, 4, CAT.x - 4, CAT.y - 20, 64);
      catRim.addColorStop(0, `rgba(255,222,170,${v * (darkTheme ? 0.26 : 0.16)})`);
      catRim.addColorStop(1, 'rgba(255,222,170,0)');
      g.fillStyle = catRim; g.beginPath(); g.arc(CAT.x - 4, CAT.y - 20, 64, 0, TAU); g.fill();
      g.restore();
    }

    // 2. Cool blue-white laptop screen glow onto keyboard & surrounding teak desk
    const k = darkTheme ? (1 - 0.35 * v) : (1 - 0.72 * v);
    const gl = g.createRadialGradient(718, 598, 12, 714, 616, 260);
    gl.addColorStop(0, `rgba(148,188,255,${0.28 * k})`);
    gl.addColorStop(0.5, `rgba(126,170,248,${0.12 * k})`);
    gl.addColorStop(1, 'rgba(120,165,245,0)');
    g.fillStyle = gl; g.fillRect(460, 360, 520, 440);

    // Screen content: luminous gradient + abstract code/prose bars
    const scr = [[635, 644], [803, 659], [812, 545], [627, 530]];
    g.save();
    g.fillStyle = lin(g, 627, 530, 812, 659, [[0, '#222f4d'], [1, '#182138']]);
    trace(g, scr); g.fill();
    g.strokeStyle = '#97b4e2'; g.lineWidth = 2; g.lineCap = 'round'; g.globalAlpha = 0.62;
    const r = rng('code'); g.beginPath();
    for (let i = 0; i < 7; i++) {
      const y0 = 550 + i * 13.5, x0 = 642 + r.pick([0, 0, 12, 22]), len = r.range(36, 126);
      g.moveTo(x0, y0 + (x0 - 630) * 0.088); g.lineTo(x0 + len, y0 + (x0 + len - 630) * 0.088);
    }
    g.stroke();
    g.strokeStyle = '#ffd18c'; g.globalAlpha = 0.75;
    g.beginPath(); g.moveTo(642, 550 + 2 * 13.5 + 1); g.lineTo(664, 550 + 2 * 13.5 + 3); g.stroke();
    g.restore();
  }

  function steamNow(g, t, calm) {
    const { x, y, h } = TUMBLER, topY = y - h;
    for (let i = 0; i < 3; i++) {
      const age = (t * 0.34 + i / 3) % 1, pts = [];
      for (let u = 0; u <= 1.001; u += 0.1) {
        pts.push([x - 8 + i * 8 + Math.sin(u * 5 + t * 0.8 + i * 2) * 7.5 * u, topY - 5 - u * 82 * (0.5 + age)]);
      }
      const quiet = calm.some(r => x > r.x - 40 && x < r.x + r.w + 40 && topY - 50 > r.y - 40 && topY - 50 < r.y + r.h + 40);
      ink(g, pts, { width: 1.7, color: '#f6f2ea', alpha: Math.sin(Math.PI * age) * 0.52 * (quiet ? 0.2 : 1), jitter: 0.3, seed: i, taper: 16 });
    }
  }

  let lastData = null;
  return {
    ready,
    render(d, frame) {
      lastData = d;
      const mode = reg === 'quiet' ? 'hair' : 'ink', still = frame.still || reg === 'quiet', t = d.time, p = frame.pointer;
      if (layers && (layers.mode !== mode || layers.dark !== isDark())) layers = null;
      if (!layers) {
        if (!job || job.mode !== mode) startBuild(mode);
        if (!step()) { invalidate(); if (!lastKey) { const g = st.begin(); g.fillStyle = palette().paper; g.fillRect(0, 0, W, H); } return; }
        lastKey = '';
      }
      if (frame.epoch !== epoch) { epoch = frame.epoch; scrub = null; travel = p.travel; }
      let f = d;
      if (reg === 'playful' && !still && p.inside && p.travel !== travel) { travel = p.travel; scrub = clamp((p.x - WIN.x0 + 60) / (WIN.x1 - WIN.x0 + 120)); }
      if (scrub !== null && reg === 'playful') f = { ...d, ...dawn(scrub, t, d.seed, Math.max(0, t - 0.62 * DAWN.playful)) };
      const fps = reg === 'playful' ? 12 : 8, tick = still ? 0 : boil(t, fps);
      const kb = p.keyboard && p.inside && reg === 'playful' ? `${p.x | 0},${p.y | 0}` : '';
      const key = `${mode}|${isDark()}|${f.u.toFixed(3)}|${tick}|${f.birds.length}|${frame.calm.length}|${st.canvas.width}|${kb}`;
      if (key === lastKey) return;
      lastKey = key;

      const g = st.begin(), darkTheme = isDark();
      if (mode === 'hair') { g.fillStyle = palette().paper; g.fillRect(0, 0, W, H); st.blit(layers.lit); return; }

      const tq = still ? t : tick / fps, v = smoothstep(0.15, 1, f.u), px = st.px;
      // 1. Sky, stars, Venus, clouds & birds inside WIN
      skyNow(g, f, d.night, tq, darkTheme);

      // 2. Hills & cottage (night -> lit) + warm pre-dawn cottage kitchen lamp
      const sx = WIN.x0 * px, sy = WIN.top * px, sw = (WIN.x1 - WIN.x0) * px, sh = (SILL.y - WIN.top) * px;
      g.drawImage(layers.viewNight, sx, sy, sw, sh, WIN.x0, WIN.top, WIN.x1 - WIN.x0, SILL.y - WIN.top);
      if (v > 0.001) {
        g.globalAlpha = v;
        g.drawImage(layers.viewLit, sx, sy, sw, sh, WIN.x0, WIN.top, WIN.x1 - WIN.x0, SILL.y - WIN.top);
        g.globalAlpha = 1;
      }
      const lamp = 1 - smoothstep(0.42, 0.76, f.u);
      if (lamp > 0.01) {
        const wx = WIN.x0 + 446, wy = SILL.y - 46;
        g.save();
        g.fillStyle = `rgba(255,196,104,${0.85 * lamp})`; g.fillRect(wx + 3, wy + 3, 22, 22);
        const wgl = g.createRadialGradient(wx + 14, wy + 14, 2, wx + 14, wy + 14, 34);
        wgl.addColorStop(0, `rgba(255,180,82,${0.36 * lamp})`); wgl.addColorStop(1, 'rgba(255,180,82,0)');
        g.fillStyle = wgl; g.beginPath(); g.arc(wx + 14, wy + 14, 34, 0, TAU); g.fill();
        g.restore();
      }

      // 3. Swaying coconut palms clipped to WIN (cleanly behind iron bars, frame & sleeping cat!)
      g.save(); g.beginPath(); g.rect(WIN.x0, WIN.top, WIN.x1 - WIN.x0, SILL.y - WIN.top); g.clip();
      const rim = smoothstep(0.35, 0.9, f.u);
      for (const pl of d.night.palms) {
        const swAmt = still ? 0 : Math.sin(tq * 0.72 + pl.seed) * 0.025 + Math.sin(tq * 1.3 + pl.ph) * 0.01;
        drawPalm(g, pl, 'ink', swAmt, rim, darkTheme);
      }
      g.restore();

      // 4. Interior room, shutters, teak frame, iron bars, sleeping cat & desk props
      st.blit(layers.night);
      if (v > 0.001) { g.globalAlpha = v; st.blit(layers.lit); g.globalAlpha = 1; }

      // 5. Dynamic dawn sunbeams, laptop glow & steam
      lightNow(g, f, v, darkTheme);
      if (!still) steamNow(g, tq, frame.calm);

      if (kb) {
        g.save(); g.lineWidth = 3; g.strokeStyle = 'rgba(20,24,40,0.55)'; g.beginPath(); g.arc(p.x, p.y, 16, 0, TAU); g.stroke();
        g.lineWidth = 1.6; g.strokeStyle = '#fbf8ef'; g.stroke(); g.restore();
      }
    },
    setRegister(r) { reg = r; lastKey = ''; invalidate(); },
    restyle() { colors = null; layers = null; job = null; lastKey = ''; invalidate(); },
    activate() { if (reg === 'playful') scene?.replay(); },
    destroy() { st.destroy(); layers = null; job = null; },
  };
}
