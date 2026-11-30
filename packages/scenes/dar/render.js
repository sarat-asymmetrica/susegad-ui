// Dar: the canvas renderer. Owns every side effect.
//
// quiet    a hairline elevation: the door, the bolt home, the key on its hook
// warm     sun-drenched Goan facade: the key swings in, catches on the hook,
//          sways to rest, and the bolt slides home; then the scene rests
// playful  the same; then a click, Enter or Space swings the key, and a click
//          by the bolt (or Enter with the keyboard hand there) slides it
//
// The house front is painted once into a cached layer. A frame is one blit,
// the brass tower bolt and the key.

import { stage, rng, clamp, lerp, TAU, smoothstep, hexToRgb, mix, ink, hatch, toPath, paper, roughen, blob, catmull, N, grainPattern } from '../../engine/index.js';
import { readColors } from '../../core/colors.js';
import { W, H, EAVE, PLINTH, GROUND, DOOR, WINDOW, HOOK, KEY, BOLT, swingAngle, boltAt, ARRIVE } from './model.js';

const mixHex = (a, b, t) => { const A = hexToRgb(a), B = hexToRgb(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(t))).toString(16).padStart(2, '0')).join(''); };
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const lin = (g, x0, y0, x1, y1, stops) => { const gr = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) gr.addColorStop(o, c); return gr; };
const poly = (g, pts, closed = true) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (closed) g.closePath(); };

const LAT_TONES = ['#a95f3f', '#9c5237', '#b26a47', '#a35a3c', '#98553a', '#ad6444', '#a0583d'];
const LEAF_TONES = ['#42602f', '#4d6a33', '#587640', '#62803f'];
const BRACT_TONES = ['#b52a73', '#c23a80', '#a6226a', '#cc4c8c', '#b93178'];
const PALE_BRACTS = ['#e6a2c1', '#dc8cb4', '#eab6cc'];

export function createRenderer(host, { register, invalidate }) {
  const st = stage(host, { W, H });
  let reg = register, colors = null, lastKey = '', epoch = -1, pushes = [], toggles = [], pending = null, lastData = null;
  st.onresize = () => { lastKey = ''; invalidate(); };

  function palette() {
    return (colors ??= readColors(host, {
      paper: 'var(--sg-paper, light-dark(#f1ede4, #151a2b))',
      ink: 'var(--sg-ink, light-dark(#1d2742, #ebe5d6))',
      pencil: 'var(--sg-pencil, light-dark(#8e93a6, #6e6a5e))',
      laterite: 'var(--sg-laterite, #b3563a)', kokum: 'var(--sg-kokum, #7c1d45)',
      paddy: 'var(--sg-paddy, #5b8b3b)', mango: 'var(--sg-mango, #e4b24c)',
      lime: 'var(--sg-dar-lime, #efe6d2)', door: 'var(--sg-dar-door, #2f5d4a)',
      shutter: 'var(--sg-dar-shutter, #3f6aa0)', brass: 'var(--sg-dar-brass, #c9a13b)',
      dark: 'light-dark(#000000, #ffffff)',
    }));
  }
  const isDark = () => palette().dark !== '#000000';
  const hair = () => (1.1 * W) / (st.canvas.clientWidth || W);
  const INK = () => (isDark() ? '#111626' : '#1d2742');
  const night = (hex, k = 0.55) => (isDark() ? mixHex(hex, '#10152b', k) : hex);
  const lit = (hex, k = 0.28) => mixHex(hex, isDark() ? '#9fb2de' : '#fff8e8', k);
  const shade = (hex, k = 0.35) => mixHex(hex, isDark() ? '#070a14' : '#2a180d', k);
  const weatherOf = () => lastData.weather;

  function softShadow(g, pts, dx, dy, alpha = 0.22, blur = 5) {
    g.save();
    g.shadowColor = `rgba(${isDark() ? '4,6,16' : '32,18,8'},${alpha})`;
    g.shadowBlur = blur; g.shadowOffsetX = dx; g.shadowOffsetY = dy;
    g.fillStyle = 'rgba(0,0,0,0.01)'; poly(g, pts); g.fill();
    g.restore();
  }

  function mottle(g, shape, a, seed = 7.7) {
    g.save(); g.clip(toPath(shape));
    const mw = 90, mh = 60, m = document.createElement('canvas'); m.width = mw; m.height = mh;
    const mg = m.getContext('2d'), img = mg.createImageData(mw, mh), r = rng(`mot:${seed}`), dark = isDark();
    for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
      const k = (j * mw + i) * 4;
      const v = N(i * 0.14, j * 0.14, seed) * 0.8 + N(i * 0.35, j * 0.35, seed + 3) * 0.3 + (r() - 0.5) * 0.12;
      if (dark) { img.data[k] = v > 0 ? 110 : 8; img.data[k + 1] = v > 0 ? 130 : 12; img.data[k + 2] = v > 0 ? 180 : 28; }
      else { img.data[k] = img.data[k + 1] = img.data[k + 2] = v > 0 ? 255 : 24; }
      img.data[k + 3] = Math.min(255, Math.abs(v) * a * 255 * (dark ? 1.8 : 2.6));
    }
    mg.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, W, H);
    g.restore();
  }

  // ── Coursed porous laterite (used in recessed wall cavities & plinth) ─────
  function laterite(g, shape, seed, { y0 = 0, y1 = H, bw = 88, bh = 32, recessed = false, bounds = null } = {}) {
    const r = rng(`lat:${seed}`), dark = isDark(), path = toPath(shape), b = bounds || { x: 0, y: y0, w: W, h: y1 - y0 };
    g.save(); g.clip(path);
    g.fillStyle = night('#7a3e28', 0.65); g.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
    const gap = 2.6, mortar = night('#c5ac8f', 0.68), pits = new Path2D(), flecks = new Path2D();

    for (let y = y0, row = 0; y < y1; y += bh, row++) {
      let x = (row % 2 ? -bw * 0.48 : -bw * 0.15) + Math.floor(b.x / bw) * bw - bw;
      while (x < b.x + b.w + bw) {
        const w = bw * r.range(0.84, 1.16), bx0 = x + gap / 2, bx1 = x + w - gap / 2, by0 = y + gap / 2, by1 = y + bh - gap / 2;
        x += w;
        if (bx1 < b.x - 10 || bx0 > b.x + b.w + 10) continue;
        const pts = [
          [bx0, by0 + r.range(-0.8, 0.8)], [(bx0 + bx1) / 2, by0 + r.range(-1, 1)], [bx1, by0 + r.range(-0.8, 0.8)],
          [bx1 + r.range(-0.8, 0.8), (by0 + by1) / 2], [bx1, by1 + r.range(-0.8, 0.8)], [(bx0 + bx1) / 2, by1 + r.range(-1, 1)],
          [bx0, by1 + r.range(-0.8, 0.8)], [bx0 + r.range(-0.8, 0.8), (by0 + by1) / 2],
        ];
        const base = night(r.pick(LAT_TONES), dark ? 0.62 : 0);
        g.fillStyle = lin(g, bx0, by0, bx1, by1, [[0, lit(base, 0.14)], [0.55, base], [1, shade(base, 0.22)]]);
        poly(g, pts); g.fill();
        g.strokeStyle = night('#e5a982', 0.7); g.globalAlpha = dark ? 0.18 : 0.35; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(bx0 + 2, by1 - 2); g.lineTo(bx0 + 2, by0 + 1.5); g.lineTo(bx1 - 3, by0 + 1.5); g.stroke();
        g.strokeStyle = night('#3c1409', 0.5); g.globalAlpha = dark ? 0.42 : 0.32; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(bx1 - 1.5, by0 + 3); g.lineTo(bx1 - 1.5, by1 - 1.2); g.lineTo(bx0 + 2, by1 - 1.2); g.stroke();
        g.strokeStyle = mortar; g.globalAlpha = dark ? 0.22 : 0.42; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(bx0 - 1, by0 - 0.8); g.lineTo(bx1 + 1, by0 - 0.8); g.moveTo(bx0 - 0.8, by0); g.lineTo(bx0 - 0.8, by1); g.stroke();
        g.globalAlpha = 1;

        const count = Math.round((w * bh) / 56);
        for (let i = 0; i < count; i++) {
          const px = r.range(bx0 + 3, bx1 - 3), py = r.range(by0 + 3, by1 - 3);
          if (N(px * 0.04, py * 0.04, seed * 0.13) < r.range(-0.15, 0.3)) continue;
          const rx = Math.pow(r(), 2.1) * 2.8 + 0.65, ry = rx * r.range(0.55, 0.9);
          pits.moveTo(px + rx, py); pits.ellipse(px, py, rx, ry, r.range(-0.5, 0.5), 0, TAU);
        }
        for (let i = 0; i < count * 0.35; i++) {
          const fx = r.range(bx0 + 3, bx1 - 3), fy = r.range(by0 + 3, by1 - 3), fr = r.range(0.6, 1.5);
          flecks.moveTo(fx + fr, fy); flecks.ellipse(fx, fy, fr, fr * 0.7, 0, 0, TAU);
        }
      }
    }
    g.fillStyle = night('#48190d', 0.5); g.globalAlpha = dark ? 0.45 : 0.55; g.fill(pits);
    g.fillStyle = night('#dc9a6a', 0.65); g.globalAlpha = dark ? 0.25 : 0.48; g.fill(flecks);
    g.globalAlpha = 1;

    if (recessed) {
      g.fillStyle = lin(g, b.x, b.y, b.x + b.w * 0.6, b.y + b.h * 0.6, [[0, 'rgba(18,8,4,0.42)'], [0.35, 'rgba(18,8,4,0.12)'], [1, 'rgba(18,8,4,0)']]);
      g.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
      for (const [dx, dy, lw, a] of [[4.5, 5.5, 8, 0.52], [2, 2.5, 3.5, 0.58]]) {
        g.save(); g.translate(dx, dy); g.lineWidth = lw; g.strokeStyle = `rgba(16,6,3,${a})`; g.stroke(path); g.restore();
      }
    }
    g.restore();
  }

  function plasterPeel(g, p) {
    const dark = isDark();
    const shape = roughen(roughen(blob(p.x, p.y, p.r, { seed: p.seed % 97, wobble: 0.36, freq: 2.1, squash: p.squash, rot: p.rot, n: 56 }), { amp: 5.5, freq: 0.05, seed: p.seed % 13, step: 5 }), { amp: 1.4, freq: 0.45, seed: p.seed % 7, step: 2 });
    const halo = shape.map(([x, y]) => [lerp(p.x, x, 1.09), lerp(p.y, y, 1.09)]);
    g.save(); poly(g, halo); g.fillStyle = night('#d8cab2', 0.72); g.globalAlpha = dark ? 0.32 : 0.55; g.fill(); g.restore();
    const bx = p.x - p.r * 1.45, by = p.y - p.r * 1.25;
    laterite(g, shape, p.seed, { y0: Math.floor(by / 28) * 28, y1: p.y + p.r * 1.3, bw: 54, bh: 24, recessed: true, bounds: { x: bx, y: by, w: p.r * 2.9, h: p.r * 2.5 } });

    const n = shape.length;
    for (let i = 0; i < n; i++) {
      const a = shape[i], b = shape[(i + 1) % n], dot = ((a[0] + b[0]) / 2 - p.x) + ((a[1] + b[1]) / 2 - p.y);
      g.strokeStyle = dot > 0 ? night('#fbf4e4', 0.7) : night('#9e9078', 0.7);
      g.lineWidth = dot > 0 ? 2.4 : 1.5; g.globalAlpha = dot > 0 ? 0.88 : 0.65;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    g.globalAlpha = 1;
    const pr = rng(`lip:${p.seed}`);
    for (let k = 0; k < 7; k++) {
      const i0 = pr.int(0, n - 1), len = pr.int(4, 9), seg = [];
      for (let j = 0; j < len; j++) seg.push(shape[(i0 + j) % n]);
      ink(g, seg, { width: 0.75, color: INK(), alpha: 0.42, jitter: 0.4, seed: k + (p.seed % 17), taper: 3 });
    }
    g.strokeStyle = INK(); g.globalAlpha = 0.28; g.lineWidth = 0.7;
    for (let k = 0; k < 5; k++) {
      const [x, y] = shape[pr.int(0, n - 1)], dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, o = pr.range(4, 14);
      g.beginPath(); g.moveTo(x + (dx / d) * o, y + (dy / d) * o); g.lineTo(x + (dx / d) * (o + pr.range(6, 13)), y + (dy / d) * (o + pr.range(4, 9)) + pr.range(-4, 4)); g.stroke();
    }
    g.globalAlpha = 1;
  }

  // ── Mangalore terracotta tiled roof & dark teak fascia ────────────────────
  function drawRoof(g) {
    const dark = isDark(), roofBot = EAVE - 16, tw = 42, ch = 26;
    g.fillStyle = lin(g, 0, EAVE, 0, EAVE + 74, [
      [0, dark ? 'rgba(4,6,14,0.7)' : 'rgba(32,16,8,0.46)'], [0.16, dark ? 'rgba(4,6,14,0.38)' : 'rgba(32,16,8,0.22)'],
      [0.55, dark ? 'rgba(4,6,14,0.1)' : 'rgba(32,16,8,0.06)'], [1, 'rgba(0,0,0,0)'],
    ]);
    g.fillRect(0, EAVE, W, 74);

    g.save(); g.beginPath(); g.rect(0, 0, W, roofBot + 5); g.clip();
    g.fillStyle = night('#7a2f1c', 0.65); g.fillRect(0, 0, W, roofBot + 5);
    const r = rng('mangalore'), cols = Math.ceil(W / tw) + 1;
    for (let y = roofBot; y > -ch; y -= ch) {
      g.fillStyle = 'rgba(18,6,2,0.34)'; g.beginPath();
      for (let i = 0; i < cols; i++) {
        const x0 = i * tw;
        g.moveTo(x0, y + 3); g.quadraticCurveTo(x0 + tw * 0.22, y + 7, x0 + tw * 0.44, y + 3);
        g.quadraticCurveTo(x0 + tw * 0.72, y + 8, x0 + tw, y + 3); g.lineTo(x0 + tw, y - 4); g.lineTo(x0, y - 4);
      }
      g.fill();
      for (let i = 0; i < cols; i++) {
        const x0 = i * tw, y0 = y - ch - 2, tone = night(mixHex('#bc5734', '#9a3e22', r.range(0, 0.65)), dark ? 0.6 : 0);
        const trough = shade(tone, 0.42);
        g.fillStyle = lin(g, x0, 0, x0 + tw, 0, [[0, shade(tone, 0.28)], [0.22, trough], [0.42, lit(tone, dark ? 0.2 : 0.34)], [0.66, tone], [0.92, shade(tone, 0.35)], [1, trough]]);
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + tw, y0); g.lineTo(x0 + tw, y);
        g.quadraticCurveTo(x0 + tw * 0.72, y + 4.5, x0 + tw * 0.44, y); g.quadraticCurveTo(x0 + tw * 0.22, y + 3, x0, y); g.closePath(); g.fill();
        g.strokeStyle = dark ? 'rgba(170,188,230,0.16)' : 'rgba(255,232,204,0.28)'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(x0 + tw * 0.5, y0 + 2); g.lineTo(x0 + tw * 0.5, y - 1); g.stroke();
        g.strokeStyle = 'rgba(26,8,3,0.42)'; g.lineWidth = 0.9;
        g.beginPath(); g.moveTo(x0 + 0.5, y0); g.lineTo(x0 + 0.5, y); g.moveTo(x0, y);
        g.quadraticCurveTo(x0 + tw * 0.22, y + 3, x0 + tw * 0.44, y); g.quadraticCurveTo(x0 + tw * 0.72, y + 4.5, x0 + tw, y); g.stroke();
        if (r() < 0.22) {
          g.fillStyle = night('#6b6e3c', 0.62); g.globalAlpha = dark ? 0.16 : 0.22;
          g.beginPath(); g.ellipse(x0 + tw * r.range(0.14, 0.32), y - r.range(4, 14), r.range(2.5, 5.5), r.range(1.2, 3), r(), 0, TAU); g.fill(); g.globalAlpha = 1;
        }
      }
    }
    g.restore();

    const fCol = night('#5a3922', 0.55);
    g.fillStyle = lin(g, 0, roofBot, 0, EAVE, [[0, shade(fCol, 0.35)], [0.28, fCol], [0.82, lit(fCol, 0.12)], [1, shade(fCol, 0.4)]]);
    g.fillRect(0, roofBot, W, 16);
    hatch(g, rect(0, roofBot, W, EAVE), { angle: 0.01, spacing: 2.8, seg: [40, 140], width: 0.55, color: '#201108', alpha: 0.35, seed: 81 });
    g.fillStyle = 'rgba(18,7,2,0.45)'; g.beginPath();
    for (let x = 0; x < W; x += tw) { g.moveTo(x, roofBot); g.quadraticCurveTo(x + tw * 0.22, roofBot + 3.5, x + tw * 0.44, roofBot + 0.5); g.quadraticCurveTo(x + tw * 0.72, roofBot + 5, x + tw, roofBot); }
    g.fill();
    ink(g, [[0, roofBot], [W, roofBot]], { width: 1.1, color: INK(), alpha: 0.75, jitter: 0.3, seed: 8, taper: 0 });
    ink(g, [[0, EAVE], [W, EAVE]], { width: 1.4, color: INK(), alpha: 0.9, jitter: 0.3, seed: 9, taper: 0 });
  }

  // ── Carepa oyster-shell window & louvered indigo shutters ──────────────────
  function drawWindow(g, c) {
    const dark = isDark(), { x0: wx0, x1: wx1, top: wt, bottom: wb, shutter: sw } = WINDOW;
    for (const [sx0, sx1, isLeft] of [[wx0 - 10 - sw, wx0 - 10, true], [wx1 + 10, wx1 + 10 + sw, false]]) {
      const shPts = rect(sx0, wt + 2, sx1, wb - 2);
      softShadow(g, shPts, 6, 7, dark ? 0.38 : 0.24, 5);
      const sCol = night(c.shutter, 0.54);
      g.fillStyle = lin(g, sx0, wt, sx1, wb, [[0, lit(sCol, 0.14)], [0.5, sCol], [1, shade(sCol, 0.24)]]);
      g.fillRect(sx0, wt + 2, sw, wb - wt - 4);
      hatch(g, shPts, { angle: Math.PI / 2, spacing: 3.4, seg: [20, 80], width: 0.5, color: '#101c30', alpha: 0.22, seed: sx0 | 0 });
      const midY = (wt + wb) / 2;
      for (const [ry0, ry1] of [[wt + 16, midY - 7], [midY + 7, wb - 16]]) {
        const lx0 = sx0 + 10, lx1 = sx1 - 10, lw = lx1 - lx0;
        g.fillStyle = shade(sCol, 0.55); g.fillRect(lx0, ry0, lw, ry1 - ry0);
        for (let ly = ry0 + 3; ly < ry1 - 2; ly += 9.5) {
          g.fillStyle = dark ? 'rgba(6,10,20,0.72)' : 'rgba(14,24,42,0.55)'; g.fillRect(lx0 + 1, ly + 2.5, lw - 2, 3.2);
          g.fillStyle = lin(g, lx0, ly, lx1, ly + 4, [[0, lit(sCol, 0.18)], [1, shade(sCol, 0.12)]]); g.fillRect(lx0 + 1, ly, lw - 2, 3.6);
          g.fillStyle = dark ? 'rgba(170,192,235,0.22)' : 'rgba(235,244,255,0.42)'; g.fillRect(lx0 + 1, ly, lw - 2, 1);
        }
        if (dark) {
          g.fillStyle = lin(g, isLeft ? lx1 : lx0, 0, isLeft ? lx0 : lx1, 0, [[0, 'rgba(255,190,105,0.24)'], [1, 'rgba(255,190,105,0)']]);
          g.fillRect(isLeft ? lx1 - 12 : lx0, ry0, 12, ry1 - ry0);
        }
        ink(g, rect(lx0, ry0, lx1, ry1), { width: 0.9, color: INK(), alpha: 0.7, closed: true, jitter: 0.25, seed: ry0 | 0 });
      }
      g.strokeStyle = dark ? 'rgba(180,200,240,0.16)' : 'rgba(255,255,255,0.32)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(sx0 + 1, wb - 3); g.lineTo(sx0 + 1, wt + 3); g.lineTo(sx1 - 1, wt + 3); g.stroke();
      ink(g, shPts, { width: 1.2, color: INK(), alpha: 0.88, closed: true, jitter: 0.35, seed: sx0 | 0 });
      const hx = isLeft ? sx1 - 2 : sx0 - 10;
      for (const hy of [wt + 30, wb - 40]) {
        g.fillStyle = 'rgba(10,8,6,0.35)'; g.fillRect(hx + 1.5, hy + 2, 12, 6);
        g.fillStyle = dark ? '#1a2030' : '#2a2e38'; g.fillRect(hx, hy, 12, 6);
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(hx + 1, hy + 0.8, 10, 1.2);
      }
    }

    const sur = rect(wx0 - 15, wt - 17, wx1 + 15, wb + 14);
    softShadow(g, sur, 7, 8, dark ? 0.42 : 0.22, 5);
    const limeCol = night('#f6f1e4', 0.72);
    g.fillStyle = lin(g, sur[0][0], sur[0][1], sur[2][0], sur[2][1], [[0, lit(limeCol, 0.18)], [0.6, limeCol], [1, shade(limeCol, 0.14)]]);
    poly(g, sur); g.fill();
    g.strokeStyle = dark ? 'rgba(210,220,245,0.16)' : 'rgba(255,255,255,0.65)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(wx0 - 14, wb + 13); g.lineTo(wx0 - 14, wt - 16); g.lineTo(wx1 + 14, wt - 16); g.stroke();
    ink(g, sur, { width: 1.2, color: INK(), alpha: 0.85, closed: true, jitter: 0.35, seed: 11 });

    const sillTop = [[wx0 - 22, wb + 14], [wx1 + 22, wb + 14], [wx1 + 24, wb + 20], [wx0 - 24, wb + 20]];
    const sillFace = rect(wx0 - 22, wb + 20, wx1 + 22, wb + 31);
    softShadow(g, sillFace, 4, 6, dark ? 0.42 : 0.26, 4);
    g.fillStyle = lit(limeCol, 0.22); poly(g, sillTop); g.fill();
    g.fillStyle = lin(g, 0, wb + 20, 0, wb + 31, [[0, shade(limeCol, 0.1)], [1, shade(limeCol, 0.28)]]); poly(g, sillFace); g.fill();
    ink(g, sillTop, { width: 1.1, color: INK(), alpha: 0.8, closed: true, jitter: 0.25, seed: 18 });
    ink(g, sillFace, { width: 1.1, color: INK(), alpha: 0.8, closed: true, jitter: 0.25, seed: 19 });

    g.fillStyle = night('#5a3922', 0.48); g.fillRect(wx0, wt, wx1 - wx0, wb - wt);
    const cols = 5, rows = 8, pw = (wx1 - wx0) / cols, ph = (wb - wt) / rows, pr = rng('panes');
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = wx0 + i * pw + 3.2, y = wt + j * ph + 3.2, w = pw - 6.4, h = ph - 6.4;
      if (dark) {
        const warmth = clamp(1 - Math.hypot((i + 0.5) / cols - 0.5, (j + 0.5) / rows - 0.55) * 0.75 + pr.range(-0.08, 0.08), 0.35, 1);
        const gr = g.createRadialGradient(x + w * 0.45, y + h * 0.45, 1, x + w / 2, y + h / 2, w * 0.85);
        gr.addColorStop(0, mixHex('#e89c42', '#ffe8a8', warmth)); gr.addColorStop(1, mixHex('#9e521e', '#e08e36', warmth * 0.85));
        g.fillStyle = gr;
      } else {
        const lval = pr.range(0, 0.22), gr = g.createRadialGradient(x + w * 0.38, y + h * 0.35, 1.5, x + w / 2, y + h / 2, w * 0.8);
        gr.addColorStop(0, mix('#f6f2e8', '#ffffff', lval)); gr.addColorStop(1, mix('#d5ccb8', '#e5dece', lval));
        g.fillStyle = gr;
      }
      g.fillRect(x, y, w, h);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      if (!dark) {
        g.fillStyle = `rgba(${pr.pick(['228,196,206', '196,222,212', '226,214,186', '206,206,228'])},${pr.range(0.14, 0.28)})`;
        g.beginPath(); g.ellipse(x + w * pr.range(0.3, 0.7), y + h * pr.range(0.3, 0.7), w * 0.35, h * 0.28, pr() * TAU, 0, TAU); g.fill();
      }
      const rx = x + w * pr.range(-0.2, 0.25), ry = y + h * pr.range(0.85, 1.25);
      g.strokeStyle = dark ? 'rgba(130,62,16,0.28)' : 'rgba(130,118,96,0.24)'; g.lineWidth = 0.6;
      for (let k = 1; k < 7; k++) { g.beginPath(); g.arc(rx, ry, w * 0.18 * k + pr(), 0, TAU); g.stroke(); }
      g.restore();
    }
    g.fillStyle = lin(g, 0, wt, 0, wt + 12, [[0, 'rgba(16,10,4,0.42)'], [1, 'rgba(16,10,4,0)']]); g.fillRect(wx0, wt, wx1 - wx0, 12);
    g.fillStyle = lin(g, wx0, 0, wx0 + 10, 0, [[0, 'rgba(16,10,4,0.34)'], [1, 'rgba(16,10,4,0)']]); g.fillRect(wx0, wt, 10, wb - wt);
    g.strokeStyle = dark ? 'rgba(255,196,112,0.18)' : 'rgba(255,244,220,0.22)'; g.lineWidth = 0.8;
    for (let i = 1; i < cols; i++) { g.beginPath(); g.moveTo(wx0 + i * pw + 1.5, wt); g.lineTo(wx0 + i * pw + 1.5, wb); g.stroke(); }
    ink(g, rect(wx0, wt, wx1, wb), { width: 1.4, color: INK(), alpha: 0.9, closed: true, jitter: 0.3, seed: 12 });

    if (dark) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const lg = g.createRadialGradient((wx0 + wx1) / 2, (wt + wb) / 2 + 20, 30, (wx0 + wx1) / 2, wb + 35, 340);
      lg.addColorStop(0, 'rgba(255,192,108,0.28)'); lg.addColorStop(0.55, 'rgba(255,168,78,0.10)'); lg.addColorStop(1, 'rgba(255,160,70,0)');
      g.fillStyle = lg; g.fillRect(wx0 - 280, wt - 140, wx1 - wx0 + 560, 640); g.restore();
    }
  }

  // ── Classical lime surround & double-leaf Goan teak doors ─────────────────
  function drawDoor(g, c) {
    const dark = isDark(), { x0, x1, top, bottom, frame: fr, lintel } = DOOR, mid = (x0 + x1) / 2;
    const outer = [[x0 - fr, bottom], [x0 - fr, top - lintel], [mid - 42, top - lintel - 11], [mid, top - lintel - 24], [mid + 42, top - lintel - 11], [x1 + fr, top - lintel], [x1 + fr, bottom]];
    softShadow(g, outer, 8, 9, dark ? 0.44 : 0.22, 6);
    const limeCol = night('#f6f1e4', 0.72);
    g.fillStyle = lin(g, x0 - fr, top - lintel - 24, x1 + fr, bottom, [[0, lit(limeCol, 0.22)], [0.55, limeCol], [1, shade(limeCol, 0.16)]]);
    poly(g, outer); g.fill(); mottle(g, outer, 0.03, 19.3);

    for (const [px0, px1] of [[x0 - fr + 8, x0 - 9], [x1 + 9, x1 + fr - 8]]) {
      const flute = rect(px0, top - lintel + 24, px1, bottom - 48);
      g.fillStyle = shade(limeCol, 0.1); poly(g, flute); g.fill();
      g.strokeStyle = dark ? 'rgba(6,8,18,0.45)' : 'rgba(60,48,32,0.28)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(px0, bottom - 48); g.lineTo(px0, top - lintel + 24); g.lineTo(px1, top - lintel + 24); g.stroke();
      g.strokeStyle = dark ? 'rgba(200,210,240,0.16)' : 'rgba(255,255,255,0.65)';
      g.beginPath(); g.moveTo(px1, top - lintel + 24); g.lineTo(px1, bottom - 48); g.lineTo(px0, bottom - 48); g.stroke();
    }

    const corn = [[x0 - fr - 8, top - lintel - 4], [x1 + fr + 8, top - lintel - 4], [x1 + fr + 5, top - lintel + 4], [x0 - fr - 5, top - lintel + 4]];
    g.fillStyle = lit(limeCol, 0.25); poly(g, corn); g.fill();
    g.fillStyle = lin(g, 0, top - lintel + 4, 0, top - lintel + 16, [[0, dark ? 'rgba(6,8,18,0.45)' : 'rgba(42,30,18,0.28)'], [1, 'rgba(0,0,0,0)']]);
    g.fillRect(x0 - fr, top - lintel + 4, (x1 - x0) + fr * 2, 12);
    ink(g, corn, { width: 1.1, color: INK(), alpha: 0.78, closed: true, jitter: 0.3, seed: 15 });
    ink(g, [[x0 - 6, bottom], [x0 - 6, top - 6], [x1 + 6, top - 6], [x1 + 6, bottom]], { width: 1, color: INK(), alpha: 0.5, jitter: 0.25, seed: 14, taper: 0 });
    g.strokeStyle = dark ? 'rgba(205,218,245,0.2)' : 'rgba(255,255,255,0.75)'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(x0 - fr + 1, bottom); g.lineTo(x0 - fr + 1, top - lintel); g.lineTo(mid, top - lintel - 23); g.stroke();
    ink(g, outer, { width: 1.35, color: INK(), alpha: 0.88, closed: true, jitter: 0.35, seed: 13 });

    const dCol = night(c.door, 0.52);
    for (const [lx0, lx1, s] of [[x0, mid, 0], [mid, x1, 1]]) {
      const leaf = rect(lx0, top, lx1, bottom);
      g.fillStyle = lin(g, lx0, top, lx1, bottom, [[0, lit(dCol, 0.14)], [0.5, dCol], [1, shade(dCol, 0.22)]]);
      g.fillRect(lx0, top, lx1 - lx0, bottom - top); mottle(g, leaf, 0.04, 31 + s);
      for (const [py0, py1] of [[top + 24, top + 112], [top + 132, bottom - 150], [bottom - 130, bottom - 26]]) {
        const px0 = lx0 + 18, px1 = lx1 - 18, face = rect(px0, py0, px1, py1);
        g.fillStyle = shade(dCol, 0.45); g.fillRect(px0 - 4, py0 - 4, (px1 - px0) + 8, (py1 - py0) + 8);
        g.fillStyle = lin(g, px0, py0, px1, py1, [[0, lit(dCol, 0.16)], [0.5, dCol], [1, shade(dCol, 0.18)]]); g.fillRect(px0, py0, px1 - px0, py1 - py0);
        g.strokeStyle = dark ? 'rgba(180,205,220,0.18)' : 'rgba(255,252,235,0.34)'; g.lineWidth = 2.6;
        g.beginPath(); g.moveTo(px0, py1); g.lineTo(px0, py0); g.lineTo(px1, py0); g.stroke();
        g.strokeStyle = dark ? 'rgba(4,6,12,0.62)' : 'rgba(10,18,14,0.46)'; g.lineWidth = 2.8;
        g.beginPath(); g.moveTo(px1, py0); g.lineTo(px1, py1); g.lineTo(px0, py1); g.stroke();
        ink(g, face, { width: 0.9, color: INK(), alpha: 0.72, closed: true, jitter: 0.25, seed: py0 * 3 + s });
      }
      const wr = rng(`wear:${s}`);
      g.fillStyle = night('#8a6842', 0.48); g.globalAlpha = dark ? 0.3 : 0.48;
      for (let i = 0; i < 36; i++) { const x = wr.range(lx0 + 4, lx1 - 6), y = wr.pick([wr.range(bottom - 55, bottom - 4), wr.range(430, 520)]); g.fillRect(x, y, wr.range(2, 8), wr.range(0.8, 1.8)); }
      g.globalAlpha = 1;
      hatch(g, leaf, { angle: Math.PI / 2 + 0.015, spacing: 4.5, seg: [30, 110], width: 0.55, color: INK(), alpha: 0.12, seed: 20 + s });
      if (s === 0) { g.fillStyle = lin(g, lx0, 0, lx0 + 12, 0, [[0, 'rgba(10,12,18,0.36)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(lx0, top, 12, bottom - top); }
      g.fillStyle = lin(g, 0, top, 0, top + 14, [[0, 'rgba(10,12,18,0.4)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(lx0, top, lx1 - lx0, 14);
      ink(g, leaf, { width: 1.25, color: INK(), alpha: 0.9, closed: true, jitter: 0.3, seed: 17 + s });
    }
    g.fillStyle = 'rgba(6,10,10,0.72)'; g.fillRect(mid - 1.5, top, 3, bottom - top);
    g.fillStyle = dark ? 'rgba(160,185,200,0.16)' : 'rgba(255,250,235,0.28)'; g.fillRect(mid + 1.5, top + 2, 1.5, bottom - top - 4);

    const b = BOLT, plate = rect(b.x - 4, b.y - 13, b.x + 42, b.y + 13);
    softShadow(g, plate, 2, 3, 0.35, 3); brassFill(g, plate, b.y - 13, b.y + 13);
    ink(g, plate, { width: 1, color: '#4d330c', alpha: 0.85, closed: true, jitter: 0.2, seed: 50 });
    g.fillStyle = '#4d330c';
    for (const [sx, sy] of [[b.x + 2, b.y - 8], [b.x + 36, b.y - 8], [b.x + 2, b.y + 8], [b.x + 36, b.y + 8]]) { g.beginPath(); g.arc(sx, sy, 1.8, 0, TAU); g.fill(); }

    const rose = [[HOOK.x - 12, HOOK.y - 28], [HOOK.x, HOOK.y - 28], [HOOK.x, HOOK.y - 8], [HOOK.x - 12, HOOK.y - 8]];
    softShadow(g, rose, 2, 3, 0.28, 3); brassFill(g, rose, HOOK.y - 28, HOOK.y - 8);
    ink(g, rose, { width: 0.85, color: '#4d330c', alpha: 0.8, closed: true, jitter: 0.15, seed: 29 });
    ink(g, [[HOOK.x - 6, HOOK.y - 16], [HOOK.x - 6, HOOK.y + 3], [HOOK.x, HOOK.y + 8], [HOOK.x + 6, HOOK.y + 2]], { width: 3.8, color: night(c.brass, 0.25), jitter: 0.1, seed: 30, taper: 1 });
    ink(g, [[HOOK.x - 6.8, HOOK.y - 15], [HOOK.x - 6.8, HOOK.y + 2]], { width: 1.1, color: '#fff3c4', alpha: 0.75, jitter: 0.05, seed: 32, taper: 1 });
    ink(g, [[HOOK.x - 6, HOOK.y - 16], [HOOK.x - 6, HOOK.y + 3], [HOOK.x, HOOK.y + 8], [HOOK.x + 6, HOOK.y + 2]], { width: 0.85, color: '#4d330c', alpha: 0.72, jitter: 0.1, seed: 31, taper: 1 });
  }

  // ── Cascading bougainvillea over the doorway (studied from vel) ───────────
  function lensPts(x, y, ang, len, wid, heart = 0.55) {
    const c = Math.cos(ang), s = Math.sin(ang), n = 10, side = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      side.push([u * len, (wid / 2) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.64)), 0.85) * (1 + heart * Math.max(0, 0.35 - u))]);
    }
    return [...side, ...side.slice(1, -1).reverse().map(([u, w]) => [u, -w])].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
  }

  function bougainvillea(g, WX) {
    const c = palette(), dark = isDark();
    const splines = [
      [[222, EAVE - 2], [270, EAVE + 36], [344, EAVE + 48], [420, EAVE + 34], [496, EAVE + 30], [552, EAVE + 44]],
      [[222, EAVE - 2], [244, EAVE + 84], [286, EAVE + 152], [326, EAVE + 220], [342, EAVE + 294]],
      [[256, EAVE - 2], [312, EAVE + 22], [380, EAVE + 18], [452, EAVE + 26]],
      [[356, EAVE + 46], [374, EAVE + 92], [364, EAVE + 148], [374, EAVE + 208]],
      [[418, EAVE + 34], [468, EAVE + 52], [516, EAVE + 62]],
      [[288, EAVE + 152], [298, EAVE + 212], [284, EAVE + 268]],
    ].map(pts => catmull(pts, 10));

    const r = rng('bvl2'), leaves = [], blooms = [];
    for (const [si, s] of splines.entries()) {
      for (let i = 3; i < s.length - 1; i += 3) {
        const [x, y] = s[i], tan = Math.atan2(s[i + 1][1] - s[i - 1][1], s[i + 1][0] - s[i - 1][0]);
        const a = tan + (i % 2 ? 1 : -1) * r.range(0.55, 1.05) + 0.25 * Math.cos(tan), len = r.range(14, 21) * (si > 2 ? 0.88 : 1);
        leaves.push({ x, y, a, len, wid: len * r.range(0.52, 0.64), col: night(r.pick(LEAF_TONES), dark ? 0.56 : 0) });
      }
    }
    for (const f of WX.flowers) {
      const s = splines[Math.floor(f.a * 13) % splines.length], idx = Math.min(s.length - 1, Math.max(2, Math.floor(f.d * (s.length - 1))));
      const x = s[idx][0] + Math.cos(f.a * 5) * 16, y = s[idx][1] + Math.sin(f.a * 5) * 12, pale = f.tone > 0.86, sz = 11.8 * f.s, squash = 0.65 + f.tone * 0.3;
      const petals = [0, 1, 2].map(p => {
        const a = f.a + p * (TAU / 3), len = sz * (0.9 + p * 0.06), raw = pale ? PALE_BRACTS[p % 3] : mixHex(BRACT_TONES[(p + Math.floor(f.a * 5)) % 5], c.kokum, f.tone * 0.35);
        return { pts: lensPts(x, y, a, len, len * 0.8 * squash, 0.6), col: night(raw, dark ? 0.52 : 0), vein: [[x + Math.cos(a) * 2, y + Math.sin(a) * 2], [x + Math.cos(a) * len * 0.78, y + Math.sin(a) * len * 0.78]] };
      });
      blooms.push({ x, y, petals, pale, r: sz * 0.22, fa: f.a * 2 });
    }

    g.save(); g.translate(8, 10);
    const shCol = dark ? 'rgba(4,6,14,0.36)' : 'rgba(34,18,10,0.20)';
    g.strokeStyle = shCol; g.lineCap = 'round';
    for (const [si, s] of splines.entries()) { g.lineWidth = si < 2 ? 4.2 : 2.6; poly(g, s, false); g.stroke(); }
    g.fillStyle = shCol; const shPath = new Path2D();
    for (const l of leaves) { const pts = lensPts(l.x, l.y, l.a, l.len, l.wid, 0.15); pts.forEach((p, k) => (k ? shPath.lineTo(p[0], p[1]) : shPath.moveTo(p[0], p[1]))); shPath.closePath(); }
    for (const b of blooms) for (const pt of b.petals) { pt.pts.forEach((p, k) => (k ? shPath.lineTo(p[0], p[1]) : shPath.moveTo(p[0], p[1]))); shPath.closePath(); }
    g.fill(shPath); g.restore();

    for (const [si, s] of splines.entries()) {
      const n = s.length, w0 = si < 2 ? 5.6 : 3.2;
      for (let i = 0; i < n - 1; i++) {
        const u = i / (n - 1), w = lerp(w0, 1.2, u);
        g.strokeStyle = night(mixHex('#5a4533', '#76703f', smoothstep(0.15, 0.75, u)), dark ? 0.5 : 0);
        g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(s[i][0], s[i][1]); g.lineTo(s[i + 1][0], s[i + 1][1]); g.stroke();
        if (u < 0.6) {
          g.strokeStyle = dark ? 'rgba(155,175,180,0.14)' : 'rgba(240,232,200,0.26)'; g.lineWidth = Math.max(0.6, w * 0.25);
          g.beginPath(); g.moveTo(s[i][0] - 0.8, s[i][1] - 0.8); g.lineTo(s[i + 1][0] - 0.8, s[i + 1][1] - 0.8); g.stroke();
        }
      }
    }
    for (const l of leaves) {
      const pts = lensPts(l.x, l.y, l.a, l.len, l.wid, 0.12);
      g.fillStyle = l.col; poly(g, pts); g.fill();
      g.strokeStyle = night('#2a3b20', dark ? 0.5 : 0); g.lineWidth = 0.6; g.stroke();
      g.strokeStyle = night('#a4b678', dark ? 0.55 : 0); g.globalAlpha = dark ? 0.28 : 0.48;
      g.beginPath(); g.moveTo(l.x + Math.cos(l.a) * 2, l.y + Math.sin(l.a) * 2); g.lineTo(l.x + Math.cos(l.a) * l.len * 0.78, l.y + Math.sin(l.a) * l.len * 0.78); g.stroke();
      g.globalAlpha = 1;
    }
    for (const b of blooms) {
      for (const pt of b.petals) {
        g.fillStyle = pt.col; g.globalAlpha = 0.92; poly(g, pt.pts); g.fill();
        g.globalAlpha = 0.38; g.strokeStyle = '#681038'; g.lineWidth = 0.5; g.stroke();
        g.strokeStyle = b.pale ? '#f8dce8' : '#ea88b6'; g.globalAlpha = dark ? 0.35 : 0.55;
        g.beginPath(); g.moveTo(pt.vein[0][0], pt.vein[0][1]); g.lineTo(pt.vein[1][0], pt.vein[1][1]); g.stroke();
      }
      g.globalAlpha = 1; g.fillStyle = night('#fbf5e8', dark ? 0.28 : 0); g.beginPath();
      for (let k = 0; k < 10; k++) {
        const rr = k % 2 ? b.r * 0.45 : b.r, a = b.fa + (k * TAU) / 10, sx = b.x + Math.cos(a) * rr, sy = b.y + Math.sin(a) * rr;
        k ? g.lineTo(sx, sy) : g.moveTo(sx, sy);
      }
      g.closePath(); g.fill();
    }
    // fallen bracts on the earth path beneath the hanging vine
    for (const [fx, fy, fa] of [[285, GROUND + 14, 0.4], [332, GROUND + 19, 1.8], [358, GROUND + 11, 2.7], [404, GROUND + 21, 0.9]]) {
      g.fillStyle = night('#b52a73', dark ? 0.55 : 0); g.globalAlpha = 0.85;
      poly(g, lensPts(fx, fy, fa, 11, 7.5, 0.5)); g.fill();
    }
    g.globalAlpha = 1;
  }

  // ── The static house front, painted once into a cached layer ─────────────
  function front(g, mode) {
    const c = palette(), dark = isDark(), hw = hair(), hairline = mode === 'hair', WX = weatherOf();
    if (hairline) { g.fillStyle = c.paper; g.fillRect(0, 0, W, H); }
    else paper(g, W, H, { base: c.paper, seed: 17, mottle: 0.03, grain: 0, fibers: 22, vignette: 0.04, speck: dark ? '#080b14' : '#3a2f22' });

    const L = (pts, closed = true, a = 1) => { g.strokeStyle = c.ink; g.globalAlpha = a; g.lineWidth = hw; poly(g, pts, closed); g.stroke(); g.globalAlpha = 1; };
    const P = (pts, closed = true) => { g.strokeStyle = c.pencil; g.lineWidth = hw * 0.8; poly(g, pts, closed); g.stroke(); };

    const wall = rect(0, EAVE, W, PLINTH);
    if (hairline) { L([[0, EAVE], [W, EAVE]], false); L([[0, PLINTH], [W, PLINTH]], false); L([[0, GROUND], [W, GROUND]], false); }
    else {
      const limeBase = dark ? mixHex(c.lime, '#141a32', 0.80) : c.lime;
      g.fillStyle = lin(g, 0, EAVE, W * 0.85, PLINTH, [[0, lit(limeBase, dark ? 0.08 : 0.16)], [0.55, limeBase], [1, shade(limeBase, 0.16)]]);
      g.fillRect(0, EAVE, W, PLINTH - EAVE);
      mottle(g, wall, dark ? 0.032 : 0.055, 7.7);

      const r = rng('stains'), stCol = dark ? '8,12,24' : '86,74,48', dCol = dark ? '12,18,24' : '74,84,54';
      for (let i = 0; i < 24; i++) {
        const x = r.range(0, W), len = r.range(60, 240) * WX.stain;
        g.fillStyle = lin(g, 0, EAVE, 0, EAVE + len, [[0, `rgba(${stCol},${r.range(0.07, 0.16)})`], [1, `rgba(${stCol},0)`]]);
        g.fillRect(x, EAVE, r.range(7, 24), len);
      }
      g.fillStyle = lin(g, 0, PLINTH - 110, 0, PLINTH, [[0, `rgba(${dCol},0)`], [1, `rgba(${dCol},0.22)`]]);
      g.fillRect(0, PLINTH - 110, W, 110);
      for (const p of WX.patches) plasterPeel(g, p);
      hatch(g, wall, { angle: 1.42, spacing: 10, seg: [20, 70], width: 0.45, color: dark ? '#0b1020' : '#6b5a3e', alpha: 0.07, seed: 3, wobble: 1.3 });
    }

    const plinth = rect(0, PLINTH, W, GROUND);
    if (!hairline) {
      laterite(g, plinth, 7, { y0: PLINTH, y1: GROUND, bw: 94, bh: 29, bounds: { x: 0, y: PLINTH, w: W, h: GROUND - PLINTH } });
      g.fillStyle = lin(g, 0, PLINTH, 0, PLINTH + 9, [[0, 'rgba(16,8,4,0.42)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(0, PLINTH, W, 9);
      g.fillStyle = lin(g, 0, GROUND - 26, 0, GROUND, [[0, 'rgba(20,12,6,0)'], [1, 'rgba(20,12,6,0.34)']]); g.fillRect(0, GROUND - 26, W, 26);
      ink(g, [[0, PLINTH], [W, PLINTH]], { width: 1.4, color: INK(), alpha: 0.85, jitter: 0.5, seed: 2, taper: 0 });
    }

    const path = rect(0, GROUND, W, H);
    if (!hairline) {
      const earth = night(mixHex(c.laterite, '#d9b48a', 0.48), 0.65);
      g.fillStyle = lin(g, 0, GROUND, 0, H, [[0, shade(earth, 0.24)], [0.35, earth], [1, lit(earth, 0.12)]]);
      g.fillRect(0, GROUND, W, H - GROUND); mottle(g, path, 0.04, 13.1);
      g.fillStyle = lin(g, 0, GROUND, 0, GROUND + 18, [[0, 'rgba(18,8,4,0.34)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(0, GROUND, W, 18);
      const gr = rng('pathdet');
      for (let i = 0; i < 48; i++) {
        g.fillStyle = night('#8f5e42', 0.62); g.globalAlpha = 0.55;
        g.beginPath(); g.ellipse(gr.range(10, W - 10), gr.range(GROUND + 6, H - 5), gr.range(1.2, 3.4), gr.range(0.8, 2.1), gr(), 0, TAU); g.fill();
      }
      g.strokeStyle = night('#7a7842', 0.62); g.lineWidth = 1; g.globalAlpha = 0.72;
      for (let i = 0; i < 10; i++) {
        const gx = gr.range(24, W - 24); if (gx > DOOR.x0 - 60 && gx < DOOR.x1 + 60) continue;
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + gr.range(-0.6, 0.6), len = gr.range(7, 16);
          g.beginPath(); g.moveTo(gx + k * 1.5, GROUND + 1); g.quadraticCurveTo(gx + k * 1.5 + Math.cos(a) * len * 0.4, GROUND + Math.sin(a) * len * 0.5, gx + k * 1.5 + Math.cos(a) * len, GROUND + Math.sin(a) * len); g.stroke();
        }
      }
      g.globalAlpha = 1;
      hatch(g, path, { angle: 0.04, spacing: 3.4, seg: [10, 34], width: 0.55, color: INK(), alpha: 0.22, seed: 5 });
      ink(g, [[0, GROUND], [W, GROUND]], { width: 1.3, color: INK(), alpha: 0.82, jitter: 0.5, seed: 4, taper: 0 });
    }

    const sx0 = DOOR.x0 - 46, sx1 = DOOR.x1 + 46, sy0 = PLINTH + 8, sy1 = GROUND + 7, step = rect(sx0, sy0, sx1, sy1);
    if (hairline) { L(step); P([[sx0, sy0 + 18], [sx1, sy0 + 18]], false); }
    else {
      softShadow(g, step, 5, 6, dark ? 0.45 : 0.32, 4);
      const stone = night('#9e9788', 0.6);
      g.fillStyle = lin(g, sx0, sy0, sx1, sy0 + 18, [[0, lit(stone, 0.28)], [0.5, lit(stone, 0.14)], [1, stone]]); g.fillRect(sx0, sy0, sx1 - sx0, 18);
      g.fillStyle = lin(g, 0, sy0 + 18, 0, sy1, [[0, shade(stone, 0.18)], [1, shade(stone, 0.36)]]); g.fillRect(sx0, sy0 + 18, sx1 - sx0, sy1 - (sy0 + 18));
      hatch(g, step, { angle: -0.25, spacing: 2.8, seg: [4, 14], width: 0.55, color: INK(), alpha: 0.28, seed: 6 });
      g.strokeStyle = dark ? 'rgba(180,195,220,0.2)' : 'rgba(255,252,240,0.5)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(sx0 + 2, sy0 + 17); g.lineTo(sx1 - 2, sy0 + 17); g.moveTo(sx0 + 1, sy1 - 1); g.lineTo(sx0 + 1, sy0 + 1); g.lineTo(sx1 - 1, sy0 + 1); g.stroke();
      ink(g, step, { width: 1.25, color: INK(), alpha: 0.88, closed: true, jitter: 0.35, seed: 7 });
    }

    if (!hairline) drawRoof(g);
    else { L([[0, EAVE - 16], [W, EAVE - 16]], false); for (let x = 0; x < W; x += 42) P([[x, EAVE - 16], [x + 21, EAVE - 28], [x + 42, EAVE - 16]], false); }

    if (!hairline) drawWindow(g, c);
    else {
      const { x0: wx0, x1: wx1, top: wt, bottom: wb, shutter: sw } = WINDOW;
      for (const [a, b] of [[wx0 - 10 - sw, wx0 - 10], [wx1 + 10, wx1 + 10 + sw]]) {
        L(rect(a, wt + 4, b, wb - 4));
        for (const [ry0, ry1] of [[wt + 18, (wt + wb) / 2 - 6], [(wt + wb) / 2 + 6, wb - 18]]) {
          P(rect(a + 10, ry0, b - 10, ry1));
          for (let ly = ry0 + 10; ly < ry1 - 4; ly += 10) P([[a + 12, ly], [b - 12, ly]], false);
        }
      }
      L(rect(wx0 - 14, wt - 16, wx1 + 14, wb + 14)); L(rect(wx0 - 22, wb + 14, wx1 + 22, wb + 28)); L(rect(wx0, wt, wx1, wb));
      const cols = 5, rows = 8, pw = (wx1 - wx0) / cols, ph = (wb - wt) / rows;
      for (let i = 1; i < cols; i++) P([[wx0 + i * pw, wt], [wx0 + i * pw, wb]], false);
      for (let j = 1; j < rows; j++) P([[wx0, wt + j * ph], [wx1, wt + j * ph]], false);
    }

    if (!hairline) drawDoor(g, c);
    else {
      const { x0, x1, top, bottom, frame: fr, lintel } = DOOR, mid = (x0 + x1) / 2, b = BOLT;
      L([[x0 - fr, bottom], [x0 - fr, top - lintel], [mid - 42, top - lintel - 11], [mid, top - lintel - 24], [mid + 42, top - lintel - 11], [x1 + fr, top - lintel], [x1 + fr, bottom]]);
      L(rect(x0, top, x1, bottom));
      for (const [lx0, lx1] of [[x0, mid], [mid, x1]]) {
        L(rect(lx0, top, lx1, bottom));
        for (const [py0, py1] of [[top + 24, top + 112], [top + 132, bottom - 150], [bottom - 130, bottom - 26]]) L(rect(lx0 + 18, py0, lx1 - 18, py1), true, 0.7);
      }
      L(rect(b.x - 4, b.y - 12, b.x + 40, b.y + 12)); L(rect(b.x - b.travel - 16, b.y - 9, b.x - b.travel + 2, b.y + 9));
      L([[HOOK.x - 6, HOOK.y - 16], [HOOK.x - 6, HOOK.y + 4], [HOOK.x, HOOK.y + 8], [HOOK.x + 6, HOOK.y + 2]], false);
    }

    if (!hairline) {
      bougainvillea(g, WX);
      g.save(); g.globalAlpha = dark ? 0.06 : 0.05;
      g.fillStyle = grainPattern(g, dark ? '#080b14' : '#3a2f22', { lo: 0, hi: 0.85 });
      g.fillRect(0, 0, W, H); g.restore();
    }
  }

  function brassFill(g, shape, y0, y1) {
    const c = palette(), gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, night(mixHex(c.brass, '#fff6cc', 0.55), 0.25));
    gr.addColorStop(0.45, night(c.brass, 0.25));
    gr.addColorStop(1, night(mixHex(c.brass, '#5a3c0e', 0.5), 0.25));
    g.fillStyle = gr; g.fill(toPath(shape));
  }

  // ── Moving parts: tower bolt & hanging skeleton key ──────────────────────
  function bolt(g, v, mode) {
    const b = BOLT, c = palette(), x = b.x - v * b.travel, hairline = mode === 'hair';
    const shaft = rect(x - 10, b.y - 4.5, x + 36, b.y + 4.5), hx = x + 22, down = smoothstep(0.7, 1, v), hy = b.y + lerp(-20, 20, down);
    if (hairline) {
      g.strokeStyle = c.ink; g.lineWidth = hair(); g.stroke(toPath(shaft));
      g.beginPath(); g.moveTo(hx, b.y); g.lineTo(hx, hy); g.stroke();
      g.beginPath(); g.arc(hx, hy, 3.5, 0, TAU); g.stroke();
      return;
    }
    softShadow(g, shaft, 1.5, 2.5, 0.32, 2); brassFill(g, shaft, b.y - 4.5, b.y + 4.5);
    g.fillStyle = 'rgba(255,248,205,0.55)'; g.fillRect(x - 9, b.y - 2.4, 44, 1.2);
    ink(g, shaft, { width: 0.9, color: '#4d330c', alpha: 0.85, closed: true, jitter: 0.1, seed: 50 });
    const keeper = rect(b.x - b.travel - 16, b.y - 9.5, b.x - b.travel + 2, b.y + 9.5);
    softShadow(g, keeper, 2, 3, 0.32, 2); brassFill(g, keeper, b.y - 9.5, b.y + 9.5);
    ink(g, keeper, { width: 1, color: '#4d330c', alpha: 0.85, closed: true, jitter: 0.2, seed: 52 });
    ink(g, [[hx + 2, b.y + 2], [hx + 2.5, hy + 2.5]], { width: 3.4, color: 'rgba(20,12,4,0.28)', jitter: 0.05, seed: 53, taper: 0 });
    ink(g, [[hx, b.y], [hx, hy]], { width: 3.6, color: night(c.brass, 0.25), jitter: 0.1, seed: 51, taper: 0 });
    g.fillStyle = night(c.brass, 0.25); g.beginPath(); g.arc(hx, hy, 4.8, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,248,210,0.65)'; g.beginPath(); g.arc(hx - 1.3, hy - 1.4, 1.7, 0, TAU); g.fill();
    g.strokeStyle = '#4d330c'; g.lineWidth = 0.9; g.beginPath(); g.arc(hx, hy, 4.8, 0, TAU); g.stroke();
  }

  function keyShape(g, mode) {
    const c = palette(), hairline = mode === 'hair', R = KEY.ring;
    if (hairline) {
      g.strokeStyle = c.ink; g.lineWidth = hair();
      g.beginPath(); g.arc(0, R, R, 0, TAU); g.stroke(); g.beginPath(); g.arc(4, 2 * R + 10, 10, 0, TAU); g.stroke();
      g.strokeRect(1, 2 * R + 20, 6, KEY.len - 30); g.strokeRect(7, 2 * R + KEY.len - 30, 12, 10);
      g.beginPath(); g.roundRect(-26, 2 * R - 2, 20, KEY.tag, 8); g.stroke();
      return;
    }
    g.save(); g.translate(-11, 2 * R - 3); g.rotate(0.14);
    const tag = [[-9.5, 6], [-9.5, KEY.tag - 8], [0, KEY.tag], [9.5, KEY.tag - 8], [9.5, 6], [0, 0]], tagCol = night('#9b693c', 0.38);
    g.fillStyle = lin(g, -9.5, 0, 9.5, KEY.tag, [[0, lit(tagCol, 0.14)], [0.55, tagCol], [1, shade(tagCol, 0.28)]]);
    poly(g, tag); g.fill();
    hatch(g, tag, { angle: Math.PI / 2 + 0.04, spacing: 2.3, seg: [12, 34], width: 0.55, color: '#381e0b', alpha: 0.38, seed: 60 });
    ink(g, tag, { width: 1, color: INK(), alpha: 0.85, closed: true, jitter: 0.15, seed: 61 });
    g.fillStyle = night(c.brass, 0.25); g.beginPath(); g.arc(0, 8, 3.2, 0, TAU); g.fill();
    g.fillStyle = INK(); g.beginPath(); g.arc(0, 8, 1.5, 0, TAU); g.fill();
    g.restore();

    g.strokeStyle = night('#888f9a', 0.35); g.lineWidth = 2.6; g.beginPath(); g.arc(0, R, R, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.85; g.beginPath(); g.arc(0, R, R - 0.3, Math.PI * 1.1, Math.PI * 1.55); g.stroke();

    const kx = 4.5, bowY = 2 * R + 10.5, bot = 2 * R + KEY.len;
    const brass = night(c.brass, 0.24), brassHi = night(mixHex(c.brass, '#fff4bd', 0.45), 0.24), brassLo = night(mixHex(c.brass, '#6e4c12', 0.4), 0.24);
    const keyGr = lin(g, kx - 12, bowY - 12, kx + 16, bot, [[0, brassHi], [0.45, brass], [1, brassLo]]);
    g.fillStyle = keyGr; g.beginPath(); g.arc(kx, bowY, 12, 0, TAU); g.moveTo(kx + 4.4, bowY); g.arc(kx, bowY, 4.4, 0, TAU, true); g.fill('evenodd');
    g.strokeStyle = '#4d330c'; g.lineWidth = 0.9; g.beginPath(); g.arc(kx, bowY, 12, 0, TAU); g.stroke(); g.beginPath(); g.arc(kx, bowY, 4.4, 0, TAU); g.stroke();

    const shank = rect(kx - 3.4, bowY + 10, kx + 3.4, bot);
    const bit = [[kx + 3.4, bot - 23], [kx + 17.5, bot - 23], [kx + 17.5, bot - 16.5], [kx + 11.5, bot - 16.5], [kx + 11.5, bot - 10], [kx + 17.5, bot - 10], [kx + 17.5, bot - 3], [kx + 3.4, bot - 3]];
    g.fillStyle = keyGr; g.fill(toPath(shank)); g.fill(toPath(bit));
    for (const cy of [bowY + 13, bowY + 17]) {
      g.fillStyle = brassHi; g.fillRect(kx - 5, cy - 1.5, 10, 3);
      g.strokeStyle = '#4d330c'; g.lineWidth = 0.7; g.strokeRect(kx - 5, cy - 1.5, 10, 3);
    }
    ink(g, [...bit, [kx + 3.4, bowY + 10]], { width: 0.9, color: '#4d330c', alpha: 0.85, closed: false, jitter: 0.08, seed: 62, taper: 0 });
    ink(g, [[kx - 3.4, bowY + 10], [kx - 3.4, bot]], { width: 0.9, color: '#4d330c', alpha: 0.85, jitter: 0.08, seed: 63, taper: 0 });
    g.strokeStyle = 'rgba(255,248,205,0.72)'; g.lineWidth = 1.3;
    g.beginPath(); g.arc(kx, bowY, 9.2, Math.PI * 1.05, Math.PI * 1.6); g.stroke();
    g.beginPath(); g.moveTo(kx - 1.5, bowY + 19); g.lineTo(kx - 1.5, bot - 4); g.stroke();
  }

  function key(g, k, angle, mode) {
    if (!k.visible) return;
    if (mode === 'ink') {
      g.save(); g.translate(k.x + 7, k.y + 9); g.rotate(angle); g.scale(KEY.scale, KEY.scale);
      g.globalAlpha = isDark() ? 0.3 : 0.2; g.filter = 'blur(2px)'; g.fillStyle = isDark() ? '#060812' : '#2a1a08';
      const R = KEY.ring, bot = 2 * R + KEY.len;
      g.beginPath(); g.roundRect(-21, 2 * R - 4, 20, KEY.tag + 4, 8); g.arc(4.5, 2 * R + 10.5, 12, 0, TAU);
      g.rect(1, 2 * R + 20, 7, KEY.len - 20); g.rect(8, bot - 23, 14, 20); g.fill(); g.restore();
    }
    g.save(); g.translate(k.x, k.y); g.rotate(angle); g.scale(KEY.scale, KEY.scale); keyShape(g, mode); g.restore();
  }

  // ── A frame ──────────────────────────────────────────────────────────────
  return {
    render(d, frame) {
      lastData = d;
      const mode = reg === 'quiet' ? 'hair' : 'ink', still = frame.still || reg === 'quiet', t = frame.time;
      if (frame.epoch !== epoch) { epoch = frame.epoch; pushes = []; toggles = []; }
      let angle = d.key.angle, bv = d.bolt;
      if (reg === 'playful' && !still) {
        if (pending) {
          const p = pending; pending = null;
          if (Math.hypot(p.x - (BOLT.x + 10), p.y - BOLT.y) < 70) toggles.push(t);
          else if (d.key.onHook) pushes.push({ t, dir: p.x < HOOK.x ? 1 : -1 });
        }
        if (d.key.onHook) angle = swingAngle(t, pushes, ARRIVE.end) * (t < 8.2 || pushes.length ? 1 : 0);
        bv = boltAt(t, toggles);
      }
      const kb = frame.pointer.keyboard && frame.pointer.inside && reg === 'playful' ? `${frame.pointer.x | 0},${frame.pointer.y | 0}` : '';
      const key2 = `${mode}|${isDark()}|${d.key.visible}|${d.key.x.toFixed(1)},${d.key.y.toFixed(1)}|${angle.toFixed(3)}|${bv.toFixed(3)}|${st.canvas.width}|${kb}`;
      if (key2 === lastKey) return;
      lastKey = key2;
      const g = st.begin();
      st.blit(st.cached(`front|${mode}|${isDark()}|${d.seed}`, gg => front(gg, mode)));
      bolt(g, bv, mode); key(g, d.key, angle, mode);
      if (kb) {
        const p = frame.pointer; g.save(); g.lineWidth = 3; g.strokeStyle = 'rgba(20,24,40,0.55)';
        g.beginPath(); g.arc(p.x, p.y, 16, 0, TAU); g.stroke();
        g.lineWidth = 1.6; g.strokeStyle = '#fbf8ef'; g.stroke(); g.restore();
      }
    },
    setRegister(r) { reg = r; lastKey = ''; invalidate(); },
    restyle() { colors = null; st.memo.clear(); lastKey = ''; invalidate(); },
    activate(p) { if (reg === 'playful') { pending = p ? { x: p.x, y: p.y } : { x: HOOK.x + 100, y: HOOK.y }; invalidate(); } },
    destroy() { st.destroy(); },
  };
}
