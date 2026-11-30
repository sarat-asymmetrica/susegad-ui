// Vahi: canvas renderer.
// quiet: hairline plan of closed ledger & stack. warm: oiled teak, morning/lamp light. playful: pointer nudge + scatter.

import { stage, rng, N, clamp, lerp, TAU, smoothstep, hexToRgb, ink, grainPattern, toPath, makeNoise } from '../../engine/index.js';
import { readColors } from '../../core/colors.js';
import { W, H, BOOK, STACK, PEN_REST, TUMBLER, CALC, COUNT, entryLine, actionBox, fitAround, scatterOffset } from './model.js';

const mixHex = (a, b, t) => { const A = hexToRgb(a), B = hexToRgb(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };
const lgrad = (g, x0, y0, x1, y1, ...s) => { const gr = g.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < s.length; i += 2) gr.addColorStop(s[i], s[i + 1]); return gr; };
const rgrad = (g, x0, y0, r0, x1, y1, r1, ...s) => { const gr = g.createRadialGradient(x0, y0, r0, x1, y1, r1); for (let i = 0; i < s.length; i += 2) gr.addColorStop(s[i], s[i + 1]); return gr; };
const rr = (g, x, y, w, h, r, fill, stroke) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } };
const circ = (g, x, y, r, fill, stroke) => { g.beginPath(); g.arc(x, y, r, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } };

/** Cursive-looking scribble: words of loops and humps, `len` long, `h` tall. */
export function scribble(x, y, len, h, seed, slant = 0.25) {
  const r = rng(`scr:${seed}`), out = [];
  let cx = x;
  while (cx < x + len) {
    const word = Math.min(x + len - cx, r.range(16, 46));
    if (word < 7) break;
    const seg = [], f = r.range(0.85, 1.15), ph = r() * TAU;
    for (let u = 0; u <= word; u += 1.5) {
      const hump = Math.abs(Math.sin((u / h) * 2.1 * f + ph)) * h * (0.5 + 0.5 * N(u * 0.09, seed, 1.7));
      const yy = y - hump + Math.sin(u * 0.8 + ph) * h * 0.07;
      seg.push([cx + u + (y - yy) * slant, yy]);
    }
    out.push(seg); cx += word + r.range(5, 10);
  }
  return out;
}

function drawScribble(g, words, u, opts) {
  let left = Math.round(words.reduce((s, w) => s + w.length, 0) * clamp(u));
  for (const w of words) {
    if (left <= 1) break;
    const part = w.slice(0, Math.min(w.length, left)); left -= w.length;
    if (part.length > 1) ink(g, part, opts);
  }
}

export function createRenderer(host, { register, scene, invalidate }) {
  const st = stage(host, { W, H });
  let reg = register, colors = null, fit = { s: 1, tx: 0, ty: 0 }, fitKey = '', lastKey = '', fitFrom = null, fitTo = null, fitAt = 0;
  let sprites = new Map(), spriteKey = '', epoch = -1, trans = null, lastPoses = null, lastClose = 1, prevPointer = null;
  const nudge = Array.from({ length: COUNT }, () => ({ x: 0, y: 0 }));
  st.onresize = () => { sprites = new Map(); lastKey = ''; invalidate(); };

  function palette() {
    return (colors ??= readColors(host, {
      paper: 'var(--sg-paper, light-dark(#f1ede4, #151a2b))', ink: 'var(--sg-ink, light-dark(#1d2742, #ebe5d6))',
      soft: 'var(--sg-ink-soft, light-dark(#48526e, #bdb7a8))', pencil: 'var(--sg-pencil, light-dark(#8e93a6, #6e6a5e))',
      indigo: 'var(--sg-indigo, #2b3a6b)', laterite: 'var(--sg-laterite, #b3563a)',
      mango: 'var(--sg-mango, #e4b24c)', sea: 'var(--sg-sea, #6f98a8)',
      teak: 'var(--sg-vahi-teak, #a0703f)', cloth: 'var(--sg-vahi-cloth, #a3302c)',
      sheet: 'var(--sg-vahi-sheet, #fbf8ef)', sepia: 'var(--sg-vahi-sepia, #4a2d17)',
      dark: 'light-dark(#000000, #ffffff)',
    }));
  }
  const isDark = () => palette().dark !== '#000000';
  const hair = () => (1.1 * W) / (st.canvas.clientWidth || W) / (fitTo ?? fit).s;

  function sprite(key, x, y, w, h, paint) {
    if (sprites.has(key)) return sprites.get(key);
    const k = st.px * (fitTo ?? fit).s, cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w * k)); cv.height = Math.max(1, Math.ceil(h * k));
    const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, -x * k, -y * k); paint(g);
    const out = { cv, x, y, w: cv.width / k, h: cv.height / k };
    sprites.set(key, out); return out;
  }
  const put = (g, s) => g.drawImage(s.cv, s.x, s.y, s.w, s.h);

  // ── oiled Goan teak planks filling the stage ───────────────────────────
  const SEAMS = [0, 158, 318, 476, 638, H];

  function table(g) {
    const c = palette(), dark = isDark(), nz = makeNoise(29), r = rng('teak-planks');
    const baseTeak = dark ? mixHex(c.teak, '#3a2210', 0.45) : mixHex(c.teak, '#8f5f32', 0.18);
    const darkG = dark ? '#1c0c04' : mixHex(c.sepia, '#261105', 0.45);
    const warmG = dark ? '#8a5b32' : mixHex(baseTeak, '#dfb074', 0.45);
    const tones = [-0.07, 0.04, -0.02, 0.06, -0.05];
    const knots = [null, { x: 380, y: 238, rx: 34, ry: 12 }, null, { x: 760, y: 556, rx: 40, ry: 13 }, { x: 265, y: 716, rx: 28, ry: 10 }];

    for (let pl = 0; pl < SEAMS.length - 1; pl++) {
      const y0 = SEAMS[pl], y1 = SEAMS[pl + 1], ph = y1 - y0, t = tones[pl];
      const pCol = t < 0 ? mixHex(baseTeak, '#2a1506', -t * 2.2) : mixHex(baseTeak, '#ddb078', t * 1.8);
      g.save(); g.beginPath(); g.rect(0, y0, W, ph); g.clip();
      g.fillStyle = lgrad(g, 0, y0, W * 0.4, y1, 0, mixHex(pCol, '#f0cca0', dark ? 0.05 : 0.1), 0.55, pCol, 1, mixHex(pCol, '#261206', 0.14));
      g.fillRect(0, y0, W, ph);

      const mw = 84, mh = 18, m = document.createElement('canvas'); m.width = mw; m.height = mh;
      const mg = m.getContext('2d'), img = mg.createImageData(mw, mh);
      const [dr, dg, db] = hexToRgb(darkG), [lr, lg2, lb] = hexToRgb(warmG);
      for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
        const v = nz.fbm(x * 0.07 + pl * 11, y * 0.28 + pl * 5, 0.4, 3), i = (y * mw + x) * 4, dk = v < 0;
        img.data[i] = dk ? dr : lr; img.data[i + 1] = dk ? dg : lg2; img.data[i + 2] = dk ? db : lb;
        img.data[i + 3] = Math.min(255, Math.abs(v) * 105);
      }
      mg.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, y0, W, ph);

      const knot = knots[pl], fig = r.range(0, 80); g.lineCap = 'round';
      for (let k = 0; k < 20; k++) {
        const base = y0 + ((k + 0.5) / 20) * ph + r.range(-2.5, 2.5), warm = k % 4 === 1;
        g.strokeStyle = warm ? warmG : darkG; g.globalAlpha = warm ? r.range(0.08, 0.16) : r.range(0.11, 0.25); g.lineWidth = r.range(0.6, 1.45);
        g.beginPath(); let draw = false;
        for (let x = -10; x <= W + 10; x += 14) {
          if (nz(x * 0.006, k * 1.7, pl) > 0.42) { draw = false; continue; }
          let yy = base + nz((x + fig * 35) * 0.0016, base * 0.012, pl * 2.3) * 18 + Math.sin(x * 0.004 + k * 0.9) * 2.8;
          if (knot) {
            const dx = (x - knot.x) / (knot.rx * 2.1), dy = yy - knot.y;
            yy += Math.sign(dy || 1) * Math.exp(-(dx * dx + (dy / (knot.ry * 2.4)) ** 2) * 1.4) * knot.ry * 0.85;
          }
          if (!draw) { g.moveTo(x, yy); draw = true; } else g.lineTo(x, yy);
        }
        g.stroke();
      }
      if (knot) {
        g.globalAlpha = 1; g.save(); g.translate(knot.x, knot.y); g.scale(1, knot.ry / knot.rx);
        circ(g, 0, 0, knot.rx, rgrad(g, 0, 0, 1, 0, 0, knot.rx, 0, 'rgba(28,12,4,0.52)', 0.5, 'rgba(48,24,8,0.22)', 1, 'rgba(48,24,8,0)'));
        g.lineWidth = 0.8;
        for (let ring = 0.32; ring <= 0.95; ring += 0.22) { g.globalAlpha = 0.24 * (1.1 - ring); circ(g, 0, 0, knot.rx * ring, 0, darkG); }
        g.restore();
      }
      g.restore();
    }

    for (const y of SEAMS.slice(1, -1)) {
      g.fillStyle = lgrad(g, 0, y - 5, 0, y + 4, 0, 'rgba(24,10,2,0)', 0.5, 'rgba(24,10,2,0.34)', 1, 'rgba(24,10,2,0)');
      g.fillRect(0, y - 5, W, 9);
      g.strokeStyle = dark ? 'rgba(12,6,2,0.72)' : 'rgba(32,14,4,0.68)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      g.strokeStyle = dark ? 'rgba(215,155,90,0.12)' : 'rgba(255,226,184,0.28)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(0, y + 1.5); g.lineTo(W, y + 1.5); g.stroke();
    }

    if (!dark) {
      g.fillStyle = lgrad(g, 0, 0, W * 0.85, H * 0.88, 0, 'rgba(255,244,218,0.24)', 0.45, 'rgba(255,238,204,0.06)', 1, 'rgba(42,20,6,0.22)');
      g.fillRect(0, 0, W, H);
    }
    g.fillStyle = rgrad(g, W * 0.48, H * 0.45, H * 0.32, W * 0.5, H * 0.5, W * 0.72, 0, 'rgba(20,10,4,0)', 1, dark ? 'rgba(12,8,6,0.36)' : 'rgba(34,16,5,0.22)');
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.045; g.fillStyle = grainPattern(g, '#2a1606', { lo: 0, hi: 0.7 }); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  }

  function eveningLayers() {
    const shade = st.cached('lamp-shade', g => {
      g.fillStyle = rgrad(g, W * 0.56, H * 0.41, 75, W * 0.54, H * 0.46, W * 0.76, 0, 'rgba(255,228,182,1)', 0.42, 'rgba(196,162,130,1)', 0.76, 'rgba(104,96,116,1)', 1, 'rgba(48,50,74,1)');
      g.fillRect(0, 0, W, H);
    });
    const glow = st.cached('lamp-glow', g => {
      g.fillStyle = rgrad(g, W * 0.56, H * 0.41, 10, W * 0.56, H * 0.41, W * 0.5, 0, 'rgba(255,194,112,0.18)', 0.5, 'rgba(255,172,88,0.06)', 1, 'rgba(255,172,88,0)');
      g.fillRect(0, 0, W, H);
    });
    return { shade, glow };
  }

  function quietGround(g) {
    const c = palette(), hw = (1.1 * W) / (st.canvas.clientWidth || W);
    g.fillStyle = c.paper; g.fillRect(0, 0, W, H);
    g.strokeStyle = c.pencil; g.lineWidth = hw * 0.7; g.globalAlpha = 0.35;
    for (const y of SEAMS.slice(1, -1)) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.globalAlpha = 1;
  }

  // ── papers ───────────────────────────────────────────────────────────────
  function outline(p) {
    const w = p.w, h = p.h, r = rng(`edge:${p.content}`);
    if (p.kind === 'receipt') {
      const t = [], b = [], n = Math.max(12, Math.round(w / 4.8));
      for (let i = 0; i <= n; i++) {
        const x = -w / 2 + (i / n) * w;
        t.push([x, -h / 2 + (i % 2 ? 1.8 : -1.4) + r.range(-0.5, 0.5)]);
        b.push([x, h / 2 + (i % 2 ? -1.8 : 1.5) + r.range(-0.6, 0.6)]);
      }
      return [...t, ...b.reverse()];
    }
    if (p.kind === 'chit') {
      const pts = [[w / 2, -h / 2], [w / 2, h / 2]];
      for (let i = 0; i <= 14; i++) pts.push([-w / 2 + (i % 3 === 1 ? 2.4 : 0) + r.range(-1.3, 1.3), h / 2 - (i / 14) * h]);
      return pts;
    }
    if (p.kind === 'billbook') {
      const pts = [], n = Math.max(16, Math.round(w / 7));
      for (let i = 0; i <= n; i++) pts.push([-w / 2 + (i / n) * w, -h / 2 + (i % 2 ? 1.1 : -0.9) + r.range(-0.3, 0.3)]);
      pts.push([w / 2, h / 2], [-w / 2, h / 2]); return pts;
    }
    return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  }

  function paintPaper(g, p, mode) {
    const c = palette(), hw = hair(), r = rng(`paper:${p.content}`), w = p.w, h = p.h, x0 = -w / 2, y0 = -h / 2;
    const shape = outline(p), path = toPath(shape), hairline = mode === 'hair', penInk = c.indigo, printInk = hairline ? c.pencil : '#494658';
    if (!hairline) {
      const base = { receipt: '#f4f4ee', invoice: c.sheet, billbook: p.tint > 0.5 ? '#f3ded9' : '#f3e7bd', chit: '#f5eed8' }[p.kind];
      g.fillStyle = lgrad(g, x0, y0, x0 + w, y0 + h, 0, mixHex(base, '#ffffff', 0.2), 0.55, base, 1, mixHex(base, '#9c8b6e', 0.14));
      g.fill(path); g.save(); g.clip(path);
      if (p.kind === 'receipt') {
        g.fillStyle = lgrad(g, x0, 0, x0 + w, 0, 0, 'rgba(60,50,35,0.08)', 0.35, 'rgba(255,255,255,0.22)', 1, 'rgba(60,50,35,0.12)');
        g.fillRect(x0, y0, w, h);
      }
      g.fillStyle = grainPattern(g, '#6b5a3e', { lo: 0, hi: 0.25 }); g.globalAlpha = 0.08; g.fillRect(x0 - 4, y0 - 4, w + 8, h + 8); g.globalAlpha = 1;
      g.restore();
    } else { g.fillStyle = c.paper; g.fill(path); }

    g.save(); g.clip(path);
    const line = (x1, y1, x2, y2, color, width = 0.9, alpha = 0.8) => {
      g.strokeStyle = color; g.globalAlpha = hairline ? Math.min(1, alpha + 0.2) : alpha; g.lineWidth = hairline ? hw * 0.75 : width;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.globalAlpha = 1;
    };
    const dashes = (x, y, len, color, width = 1.6, alpha = 0.75) => {
      let xx = x; const rr = rng(`d:${p.content}:${Math.round(x * 7 + y * 13)}`);
      while (xx < x + len - 2) { const l = Math.min(x + len - xx, rr.range(3, 9)); line(xx, y, xx + l, y, color, width, alpha); xx += l + rr.range(1.5, 3); }
    };
    const hand = (x, y, len, hgt, seed, color, alpha, width = 1.15, slant = 0.25) => {
      if (hairline) { dashes(x, y, len, c.pencil, 1, 0.8); return; }
      for (const wd of scribble(x, y, len, hgt, seed, slant)) ink(g, wd, { width, color, alpha, jitter: 0.35, seed, taper: 4 });
    };

    if (p.kind === 'receipt') {
      const fade = hairline ? 1 : 0.55 + 0.45 * p.ink;
      if (!hairline) { g.fillStyle = 'rgba(70,68,84,0.07)'; g.fillRect(x0, y0 + 10, w, 19); }
      dashes(-w * 0.24, y0 + 16, w * 0.48, printInk, 2.2, 0.8 * fade); dashes(-w * 0.16, y0 + 24, w * 0.32, printInk, 1.2, 0.6 * fade);
      for (let x = x0 + 6; x < -x0 - 6; x += 5) line(x, y0 + 32, x + 2.5, y0 + 32, printInk, 0.8, 0.5 * fade);
      let y = y0 + 42;
      for (let i = 0, rows = r.int(6, 9); i < rows; i++, y += 9.5) { dashes(x0 + 7, y, r.range(w * 0.3, w * 0.55), printInk, 1.3, 0.7 * fade); dashes(-x0 - 21, y, 14, printInk, 1.3, 0.7 * fade); }
      for (let x = x0 + 6; x < -x0 - 6; x += 5) line(x, y + 1, x + 2.5, y + 1, printInk, 0.8, 0.5 * fade);
      if (!hairline) { g.fillStyle = 'rgba(70,68,84,0.06)'; g.fillRect(x0 + 4, y + 5, w - 8, 12); }
      dashes(x0 + 7, y + 11, w * 0.3, printInk, 2.1, 0.85 * fade); dashes(-x0 - 27, y + 11, 20, printInk, 2.1, 0.85 * fade);
      let bx = -w * 0.3; const by = h / 2 - 26;
      while (bx < w * 0.3) { const bw = r.pick([0.8, 1.2, 2]); line(bx, by, bx, by + 12, printInk, bw, 0.7 * fade); bx += bw + r.pick([1.2, 1.8, 2.6]); }
      if (!hairline && p.ink > 0.4) hand(x0 + 10, y + 30, 34, 6, p.content, c.indigo, 0.72);
    } else if (p.kind === 'invoice') {
      const acc = [c.sea, c.mango, c.laterite][Math.floor(p.tint * 3) % 3];
      if (!hairline) {
        g.globalAlpha = 0.85; circ(g, x0 + 20, y0 + 20, 8, acc);
        g.lineWidth = 1; g.globalAlpha = 0.4; circ(g, x0 + 20, y0 + 20, 4.5, 0, '#ffffff'); g.globalAlpha = 1;
      } else { g.lineWidth = hw * 0.8; circ(g, x0 + 20, y0 + 20, 8, 0, c.pencil); }
      dashes(x0 + 34, y0 + 16, w * 0.35, printInk, 2, 0.8); dashes(x0 + 34, y0 + 24, w * 0.25, printInk, 1, 0.55);
      dashes(-x0 - 12 - w * 0.22, y0 + 18, w * 0.22, printInk, 2.6, 0.8);
      for (let i = 0; i < 3; i++) dashes(x0 + 12, y0 + 44 + i * 7, r.range(w * 0.25, w * 0.4), printInk, 1, 0.5);
      const ty = y0 + 72, th = h * 0.5, cols = [x0 + 12, x0 + 12 + w * 0.5, x0 + 12 + w * 0.66, -x0 - 12];
      if (!hairline) { g.fillStyle = acc; g.globalAlpha = 0.26; g.fillRect(cols[0], ty, cols[3] - cols[0], 9); g.globalAlpha = 1; }
      for (let i = 0; i <= 6; i++) line(cols[0], ty + 9 + i * (th - 9) / 6, cols[3], ty + 9 + i * (th - 9) / 6, printInk, 0.6, 0.35);
      for (const cx of cols) line(cx, ty, cx, ty + th, printInk, 0.6, 0.35);
      for (let i = 0; i < 5; i++) {
        const yy = ty + 9 + (i + 0.62) * (th - 9) / 6;
        dashes(cols[0] + 3, yy, r.range(18, cols[1] - cols[0] - 10), printInk, 1, 0.6); dashes(cols[3] - 16, yy, 12, printInk, 1, 0.6);
      }
      g.strokeStyle = printInk; g.lineWidth = hairline ? hw * 0.75 : 1; g.globalAlpha = 0.6; g.strokeRect(cols[2], ty + th + 4, cols[3] - cols[2], 12); g.globalAlpha = 1;
      hand(cols[1] - 30, h / 2 - 14, 44, 7, p.content % 97, penInk, 0.85, 1.2, 0.4);
      for (const fy of [y0 + h / 3, y0 + (2 * h) / 3]) {
        line(x0, fy, -x0, fy, hairline ? c.pencil : '#9e9177', hairline ? hw * 0.7 : 0.8, 0.42);
        if (!hairline) line(x0, fy + 1.1, -x0, fy + 1.1, '#ffffff', 0.9, 0.45);
      }
    } else if (p.kind === 'billbook') {
      const rule = hairline ? c.pencil : (p.tint > 0.5 ? '#c0504a' : '#3f64a8'), carbon = '#32428d';
      for (let y = y0 + 6; y < -y0 - 4; y += 5.5) {
        if (hairline) line(x0 + 26, y, x0 + 26, y + 2, rule, 1, 0.6); else circ(g, x0 + 26, y, 1.1, 'rgba(70,45,25,0.45)');
      }
      if (!hairline) { g.fillStyle = rule; g.globalAlpha = 0.14; g.fillRect(x0 + 30, y0 + 6, w - 36, 16); g.globalAlpha = 1; }
      for (let i = 0; i < 5; i++) line(x0 + 30, y0 + 34 + i * 14, -x0 - 6, y0 + 34 + i * 14, rule, 0.6, 0.5);
      line(-x0 - 40, y0 + 26, -x0 - 40, -y0 - 8, rule, 0.6, 0.5);
      for (let i = 0; i < 4; i++) hand(x0 + 34, y0 + 32 + i * 14, r.range(50, 90), 6, p.content + i, carbon, 0.56, 1.2);
      hand(-x0 - 36, y0 + 88, 28, 7, p.content + 9, carbon, 0.64, 1.3); hand(x0 + 5, y0 + 40, 15, 5, p.content + 11, carbon, 0.5, 1);
    } else {
      const rule = hairline ? c.pencil : '#8fb0d0', lead = '#52555d';
      for (let y = y0 + 12; y < -y0; y += 10) line(x0, y, -x0, y, rule, 0.6, 0.5);
      line(x0 + 14, y0, x0 + 14, -y0, hairline ? c.pencil : '#d27a7a', 0.7, 0.52);
      for (let i = 0; i < 4; i++) hand(x0 + 18, y0 + 20 + i * 12, r.range(30, w - 34), 7, p.content + i * 3, lead, 0.78, 1.1, 0.35);
      if (!hairline) ink(g, [[x0 + 20, y0 + 70], [-x0 - 12, y0 + 68]], { width: 1, color: lead, alpha: 0.7, jitter: 0.8, seed: 5, taper: 6 });
      line(x0 + w * 0.2, y0, x0 + w * 0.6, -y0, hairline ? c.pencil : '#a69a7e', 0.8, 0.32);
      if (!hairline) line(x0 + w * 0.2 + 1.2, y0, x0 + w * 0.6 + 1.2, -y0, '#ffffff', 0.9, 0.38);
    }
    g.restore();
    if (hairline) { g.strokeStyle = c.ink; g.lineWidth = hw; g.stroke(path); }
    else ink(g, shape, { width: 0.75, color: '#584a36', alpha: 0.45, closed: true, jitter: 0.18, seed: p.i });
  }

  const paperSprite = (p, mode) => sprite(`p${p.i}|${mode}`, -p.w / 2 - 4, -p.h / 2 - 4, p.w + 8, p.h + 8, g => paintPaper(g, p, mode));
  const shadowSprite = p => sprite(`s${p.i}`, -p.w / 2 - 16, -p.h / 2 - 16, p.w + 32, p.h + 32, g => {
    g.save(); g.shadowColor = 'rgba(20,9,2,0.44)'; g.shadowBlur = 9;
    g.fillStyle = 'rgba(20,9,2,0.28)'; g.fill(toPath(outline(p))); g.restore();
  });

  function drawPaper(g, p, pose, mode, quality) {
    const sc = 1 + pose.lift * 0.036;
    if (mode === 'ink') {
      const off = 1.8 + pose.lift * 18, shSc = sc * (1 + pose.lift * 0.03);
      g.save(); g.translate(pose.x + off * 0.78, pose.y + off); g.rotate(pose.a); g.scale(shSc, shSc);
      g.globalAlpha = (0.76 - pose.lift * 0.32) * (quality < 0.5 ? 0.8 : 1);
      put(g, shadowSprite(p)); g.restore();
    }
    g.save(); g.translate(pose.x, pose.y); g.rotate(pose.a); g.scale(sc, sc);
    put(g, paperSprite(p, mode)); g.restore();
  }

  // ── the book: woven red khadi cloth + cotton cord + ledger pages ───────
  const spine = BOOK.x, top = BOOK.y - BOOK.ph / 2, pw = BOOK.pw, ph = BOOK.ph, cl = BOOK.cloth;

  function cloth(g, x, y, w, h, mode, seed, side = 0) {
    const c = palette();
    if (mode === 'hair') { g.fillStyle = c.paper; g.fillRect(x, y, w, h); g.strokeStyle = c.ink; g.lineWidth = hair(); g.strokeRect(x, y, w, h); return; }
    const base = c.cloth, r = rng(`khadi:${seed}`);
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, 5); g.clip();
    g.fillStyle = lgrad(g, x, y, x + w, y + h, 0, mixHex(base, '#e46a56', 0.16), 0.5, base, 1, mixHex(base, '#2c0706', 0.32));
    g.fillRect(x, y, w, h);
    g.lineWidth = 0.55; g.strokeStyle = mixHex(base, '#220504', 0.55); g.beginPath();
    for (let yy = y + 1; yy < y + h; yy += 2.6) { g.moveTo(x, yy); g.lineTo(x + w, yy + r.range(-0.4, 0.4)); }
    g.globalAlpha = 0.16; g.stroke();
    g.strokeStyle = mixHex(base, '#f4b09c', 0.5); g.beginPath();
    for (let xx = x + 1.5; xx < x + w; xx += 2.8) { g.moveTo(xx, y); g.lineTo(xx + r.range(-0.4, 0.4), y + h); }
    g.globalAlpha = 0.1; g.stroke(); g.globalAlpha = 1;
    for (const [cx, cy] of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) {
      g.fillStyle = rgrad(g, cx, cy, 2, cx, cy, 42, 0, 'rgba(30,6,5,0.22)', 1, 'rgba(30,6,5,0)'); g.fillRect(x, y, w, h);
    }
    g.strokeStyle = 'rgba(255,214,196,0.24)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x + 2, y + h - 4); g.lineTo(x + 2, y + 2); g.lineTo(x + w - 4, y + 2); g.stroke();
    g.strokeStyle = 'rgba(28,6,4,0.42)'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(x + w - 1, y + 4); g.lineTo(x + w - 1, y + h - 1); g.lineTo(x + 4, y + h - 1); g.stroke();
    if (side === 0) {
      g.fillStyle = lgrad(g, x + 11, 0, x + 18, 0, 0, 'rgba(24,4,3,0)', 0.5, 'rgba(24,4,3,0.42)', 1, 'rgba(255,190,170,0.16)');
      g.fillRect(x + 11, y, 7, h);
    }
    g.restore();
    g.lineWidth = 1.1; rr(g, x, y, w, h, 5, 0, mixHex(base, '#1c0403', 0.6));
  }

  function page(g, x, side, mode) {
    const c = palette(), hairline = mode === 'hair', hw = hair(), w = pw, h = ph, y = top;
    if (!hairline) {
      for (let i = 4; i >= 1; i--) {
        const ex = side > 0 ? x + w + i * 1.1 : x - i * 1.1;
        g.fillStyle = i % 2 ? '#e3d8be' : '#cfc2a4'; g.fillRect(side > 0 ? x + w : ex, y + i * 0.6, i * 1.1, h - i * 1.2);
      }
      g.fillStyle = lgrad(g, x, y, x + w, y + h, 0, mixHex(c.sheet, '#ffffff', 0.25), 1, mixHex(c.sheet, '#d8ccb2', 0.35));
      g.fillRect(x, y, w, h);
      const gx = side > 0 ? x : x + w;
      g.fillStyle = lgrad(g, gx, 0, gx + side * 46, 0, 0, 'rgba(38,20,8,0.42)', 0.28, 'rgba(58,34,14,0.18)', 0.75, 'rgba(255,250,238,0.14)', 1, 'rgba(58,34,14,0)');
      g.fillRect(x, y, w, h);
      g.fillStyle = grainPattern(g, '#6b5a3e', { lo: 0, hi: 0.25 }); g.globalAlpha = 0.08; g.fillRect(x, y, w, h); g.globalAlpha = 1;
    } else { g.fillStyle = c.paper; g.fillRect(x, y, w, h); g.strokeStyle = c.ink; g.lineWidth = hw; g.strokeRect(x, y, w, h); }

    const blue = hairline ? c.pencil : '#93acc9', red = hairline ? c.pencil : '#c76154';
    g.lineWidth = hairline ? hw * 0.7 : 0.7; g.strokeStyle = blue; g.globalAlpha = 0.8; g.beginPath();
    for (let yy = top + 56; yy < top + h - 10; yy += 25) { g.moveTo(x + 6, yy); g.lineTo(x + w - 6, yy); }
    g.stroke(); g.strokeStyle = red; g.beginPath();
    const cols = side > 0 ? [x + 26, x + w - 58, x + w - 22] : [x + 22, x + w - 62, x + w - 26];
    for (const cx of cols) { g.moveTo(cx, top + 30); g.lineTo(cx, top + h - 8); }
    g.moveTo(x + 6, top + 44); g.lineTo(x + w - 6, top + 44); g.stroke(); g.globalAlpha = 1;
    if (hairline || side >= 0) return;
    for (let n = 0; n < 8; n++) {
      const yy = top + 52 + n * 25, o = { width: 0.95, color: c.indigo, alpha: 0.34, jitter: 0.4, taper: 3 };
      for (const wd of scribble(x + 4, yy, 14, 6, 400 + n)) ink(g, wd, { ...o, seed: n });
      for (const wd of scribble(x + 28, yy, 60 + ((n * 37) % 60), 6, 500 + n)) ink(g, wd, { ...o, seed: n + 1 });
      for (const wd of scribble(x + w - 56, yy, 26, 6, 600 + n)) ink(g, wd, { ...o, seed: n + 2 });
    }
  }

  const halfSprite = (side, mode) => sprite(`half${side}|${mode}`, side > 0 ? spine : spine - pw - cl - 2, top - cl - 2, pw + cl + 4, ph + cl * 2 + 4, g => {
    cloth(g, side > 0 ? spine : spine - pw - cl, top - cl, pw + cl, ph + cl * 2, mode, side > 0 ? 6 : 5, side);
    page(g, side > 0 ? spine : spine - pw, side, mode);
  });
  const coverSprite = mode => sprite(`cover|${mode}`, spine - 3, top - cl - 3, pw + cl + 6, ph + cl * 2 + 6, g => {
    cloth(g, spine - 2, top - cl - 2, pw + cl + 4, ph + cl * 2 + 4, mode, 7, 0); label(g, mode);
  });
  function entryWords(e, desk) {
    const L = entryLine(e.rank), P = desk.papers[e.i];
    return [...scribble(L.x0 - 22, L.y, 18 * P.entry.date, 6.5, 1000 + e.i), ...scribble(L.x0 + 6, L.y, 104 * P.entry.words, 6.5, 2000 + e.i), ...scribble(L.x1 - 34, L.y, 30 * P.entry.amount, 6.5, 3000 + e.i)];
  }
  function entryInk(g, e, mode, desk) {
    const c = palette(), words = entryWords(e, desk);
    if (mode === 'hair') {
      g.strokeStyle = c.pencil; g.lineWidth = hair() * 0.9; g.lineCap = 'round';
      let left = Math.round(words.reduce((s, w) => s + w.length, 0) * e.written);
      g.beginPath();
      for (const w of words) { const part = w.slice(0, Math.max(0, Math.min(w.length, left))); left -= w.length; part.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); }
      g.stroke(); return;
    }
    drawScribble(g, words, e.written, { width: 1.3, color: c.indigo, alpha: 0.92, jitter: 0.35, seed: e.i, taper: 4 });
  }
  const entriesSprite = (d, mode) => {
    const done = d.entries.filter(e => e.written >= 1).sort((a, b) => a.rank - b.rank);
    return sprite(`entries${done.map(e => e.i).join('.')}|${mode}`, spine, top, pw, ph, g => { for (const e of done) entryInk(g, e, mode, d.desk); });
  };

  function label(g, mode) {
    const c = palette(), x = spine + pw / 2 - 44, y = top + 56, w = 88, h = 56;
    if (mode === 'hair') { g.strokeStyle = c.ink; g.lineWidth = hair(); g.strokeRect(x, y, w, h); g.strokeStyle = c.pencil; g.strokeRect(x + 5, y + 5, w - 10, h - 10); return; }
    g.save(); g.shadowColor = 'rgba(24,5,3,0.45)'; g.shadowBlur = 4.5; g.shadowOffsetX = 1.8; g.shadowOffsetY = 2.4;
    g.fillStyle = lgrad(g, x, y, x + w, y + h, 0, '#f3e9ce', 0.75, '#e8dab9', 1, '#ddd0ab'); g.fillRect(x, y, w, h); g.restore();
    g.strokeStyle = 'rgba(138,42,32,0.72)'; g.lineWidth = 0.9; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
    g.strokeStyle = 'rgba(138,42,32,0.38)'; g.lineWidth = 0.6; g.strokeRect(x + 6.5, y + 6.5, w - 13, h - 13);
    g.strokeStyle = 'rgba(105,88,68,0.28)'; g.beginPath(); g.moveTo(x + 14, y + 24); g.lineTo(x + w - 14, y + 24); g.moveTo(x + 18, y + 34); g.lineTo(x + w - 18, y + 34); g.stroke();
    ink(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { width: 0.85, color: '#6b3b24', alpha: 0.65, closed: true, jitter: 0.25, seed: 12 });
  }

  function string(g, wind, mode) {
    const c = palette(), x0 = spine - 2, x1 = spine + pw + cl + 2, yA = BOOK.y + 40, yB = BOOK.y + 50, kx = spine + pw * 0.5;
    const legs = [[[x0, yA], [x1, yA - 2]], [[x1, yB - 2], [x0, yB]], [[kx, yA + 1], [kx - 14, yA + 38], [kx - 24, yA + 72]]];
    legs.forEach((leg, i) => {
      const u = clamp(wind * legs.length - i); if (u <= 0) return;
      const pts = [leg[0]];
      for (let j = 1; j < leg.length; j++) pts.push(j < leg.length - 1 ? leg[j] : [lerp(leg[j - 1][0], leg[j][0], u), lerp(leg[j - 1][1], leg[j][1], u)]);
      if (mode === 'hair') { g.strokeStyle = c.ink; g.lineWidth = hair(); g.beginPath(); pts.forEach((q, n) => (n ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); return; }
      ink(g, pts.map(([x, y]) => [x + 1.4, y + 2.2]), { width: 3.1, color: '#280d07', alpha: 0.4, jitter: 0.35, seed: 30 + i, taper: 2 });
      ink(g, pts, { width: 2.3, color: '#cfc0a0', alpha: 0.96, jitter: 0.35, seed: 20 + i, taper: 2 });
      ink(g, pts.map(([x, y]) => [x - 0.3, y - 0.4]), { width: 1.1, color: '#f2e8d2', alpha: 0.88, jitter: 0.5, seed: 40 + i, taper: 2 });
    });
    if (wind >= 1 && mode !== 'hair') {
      circ(g, kx + 1.2, yA + 2.4, 4, 'rgba(28,8,4,0.4)');
      circ(g, kx, yA + 1, 3.8, '#e4d6b8');
      circ(g, kx - 0.8, yA, 1.6, '#f5ecd6');
      g.strokeStyle = '#eadec4'; g.lineWidth = 0.9; g.beginPath();
      g.moveTo(kx - 24, yA + 72); g.lineTo(kx - 27, yA + 79); g.moveTo(kx - 24, yA + 72); g.lineTo(kx - 21, yA + 80); g.stroke();
    }
  }

  function bookShadow(g, x, w, a = 0.32) {
    g.save(); g.shadowColor = `rgba(18,7,2,${a})`; g.shadowBlur = 14; g.shadowOffsetX = 6; g.shadowOffsetY = 9;
    g.fillStyle = `rgba(18,7,2,${a * 0.65})`; g.fillRect(x + 2, top - cl + 2, w - 4, ph + cl * 2 - 4); g.restore();
  }

  function drawBook(g, d, close, wind, mode) {
    const writing = d.entries.find(e => e.written > 0 && e.written < 1);
    if (close <= 0) {
      if (mode === 'ink') bookShadow(g, spine - pw - cl, pw * 2 + cl * 2);
      put(g, halfSprite(-1, mode)); put(g, halfSprite(1, mode)); put(g, entriesSprite(d, mode));
      if (writing) entryInk(g, writing, mode, d.desk);
      if (mode === 'ink') {
        g.fillStyle = 'rgba(34,16,6,0.42)'; g.fillRect(spine - 1.2, top, 2.4, ph);
        g.strokeStyle = 'rgba(235,220,192,0.55)'; g.lineWidth = 0.8;
        g.beginPath(); for (const sy of [top + 48, BOOK.y, top + ph - 48]) { g.moveTo(spine, sy - 6); g.lineTo(spine, sy + 6); } g.stroke();
      }
      return;
    }
    if (mode === 'ink') bookShadow(g, spine - cl, pw + cl * 2);
    const sx = Math.cos(Math.PI * close);
    if (close < 1) { put(g, halfSprite(1, mode)); put(g, entriesSprite(d, mode)); }
    if (sx > 0) {
      g.save(); g.translate(spine, 0); g.scale(sx, 1); g.translate(-spine, 0);
      put(g, halfSprite(-1, mode));
      if (mode === 'ink') { g.fillStyle = `rgba(32,14,4,${0.42 * (1 - sx)})`; g.fillRect(spine - pw, top, pw, ph); }
      g.restore();
    } else {
      const k = -sx;
      g.save(); g.translate(spine, 0); g.scale(k, 1); g.translate(-spine, 0);
      if (mode === 'ink' && close < 1) { g.fillStyle = `rgba(24,10,3,${0.25 * k})`; g.fillRect(spine + 6, top - cl + 8, pw + cl, ph + cl * 2); }
      put(g, coverSprite(mode));
      if (mode === 'ink' && close < 1) { g.fillStyle = `rgba(32,14,4,${0.36 * (1 - k)})`; g.fillRect(spine, top - cl, pw + cl, ph + cl * 2); }
      g.restore();
      if (close >= 1) string(g, wind, mode);
    }
  }

  // ── steel binder clip & fountain pen ────────────────────────────────────
  function clip(g, u, mode) {
    if (u <= 0) return;
    const c = palette(), x = STACK.x - 94 + 34, y = STACK.y - 108 - 6 - (1 - u) * 26;
    if (mode === 'hair') { g.strokeStyle = c.ink; g.lineWidth = hair(); g.strokeRect(x, y, 44, 18); g.beginPath(); g.moveTo(x + 8, y); g.lineTo(x + 4, y - 16); g.lineTo(x + 40, y - 16); g.lineTo(x + 36, y); g.stroke(); return; }
    g.save(); g.globalAlpha = u;
    g.fillStyle = 'rgba(20,10,4,0.34)'; g.fillRect(x + 2.5, y + 4, 44, 18);
    g.fillStyle = lgrad(g, x, y, x, y + 18, 0, '#444b5a', 0.5, '#1f242e', 1, '#12151c'); g.fillRect(x, y, 44, 18);
    ink(g, [[x + 8, y + 2], [x + 4, y - 16], [x + 40, y - 16], [x + 36, y + 2]], { width: 1.8, color: '#cfd4de', jitter: 0.15, seed: 4, taper: 0 });
    g.strokeStyle = 'rgba(255,255,255,0.42)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 2, y + 2.5); g.lineTo(x + 42, y + 2.5); g.stroke();
    g.restore();
  }

  const LEN = 152, RAD = 4.8;
  const penSprite = mode => sprite(`pen|${mode}`, -2, -RAD - 3, LEN + 6, RAD * 2 + 6, g => {
    const c = palette();
    if (mode === 'hair') {
      g.strokeStyle = c.ink; g.lineWidth = hair();
      g.beginPath(); g.moveTo(0, 0); g.lineTo(16, -RAD * 0.72); g.lineTo(LEN, -RAD); g.lineTo(LEN, RAD); g.lineTo(16, RAD * 0.72); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(LEN - 54, -RAD); g.lineTo(LEN - 54, RAD); g.stroke(); return;
    }
    g.fillStyle = lgrad(g, 0, -3, 0, 3, 0, '#f3d488', 0.5, '#c9983c', 1, '#7c5818');
    g.beginPath(); g.moveTo(0, 0); g.lineTo(16, -3.4); g.lineTo(16, 3.4); g.closePath(); g.fill();
    g.strokeStyle = '#3a2408'; g.lineWidth = 0.65; g.beginPath(); g.moveTo(0, 0); g.lineTo(11, 0); g.stroke();
    circ(g, 11, 0, 0.9, '#3a2408');
    g.fillStyle = '#1e2747'; g.fillRect(15, -3.7, 13, 7.4);
    g.fillStyle = '#d4a64a'; g.fillRect(28, -4.4, 3, 8.8);
    g.fillStyle = lgrad(g, 0, -RAD, 0, RAD, 0, '#fffdf8', 0.45, '#e8e2d4', 1, '#9c9482');
    g.beginPath(); g.moveTo(31, -4.3); g.lineTo(LEN - 52, -RAD); g.lineTo(LEN - 52, RAD); g.lineTo(31, 4.3); g.closePath(); g.fill();
    rr(g, LEN - 54, -RAD - 0.7, 54, RAD * 2 + 1.4, [1, 4, 4, 1], lgrad(g, 0, -RAD, 0, RAD, 0, '#5466a8', 0.45, c.indigo, 1, '#111630'));
    g.fillStyle = '#d4a64a'; g.fillRect(LEN - 54, -RAD - 0.7, 3.2, RAD * 2 + 1.4);
    g.fillStyle = 'rgba(8,10,24,0.45)'; g.fillRect(LEN - 45, -0.5, 39, 2.5);
    rr(g, LEN - 46, -1.5, 39, 2.8, 1.2, lgrad(g, 0, -1.6, 0, 1.4, 0, '#f3d488', 1, '#9b7124'));
  });

  function pen(g, P, mode) {
    if (mode === 'ink') {
      const capOff = P.writing ? 9 : 4.5;
      g.save(); g.translate(P.x, P.y); g.rotate(P.a);
      g.fillStyle = 'rgba(20,9,2,0.28)'; g.beginPath();
      g.moveTo(1.5, 1.5); g.lineTo(18, -RAD + 2.5); g.lineTo(LEN + capOff * 0.7, -RAD + capOff);
      g.lineTo(LEN + capOff * 0.7, RAD + capOff); g.lineTo(18, RAD + 2.5); g.closePath(); g.fill(); g.restore();
    }
    g.save(); g.translate(P.x, P.y); g.rotate(P.a); put(g, penSprite(mode)); g.restore();
  }

  // ── brushed steel tumbler & vintage desk calculator ─────────────────────
  const tumblerSprite = mode => sprite(`tumbler|${mode}`, TUMBLER.x - TUMBLER.r - 18, TUMBLER.y - TUMBLER.r - 18, TUMBLER.r * 2 + 44, TUMBLER.r * 2 + 44, g => {
    const c = palette(), { x, y, r } = TUMBLER;
    if (mode === 'hair') {
      g.lineWidth = hair(); circ(g, x, y, r, 0, c.ink); circ(g, x, y, r - 5, 0, c.ink);
      for (const [dx, dy] of [[-18, -14], [16, -16], [-14, 18], [18, 15], [2, -2]]) {
        g.strokeStyle = c.pencil; g.beginPath(); g.moveTo(x + dx * 0.4, y + dy * 0.4); g.lineTo(x + dx, y + dy); g.stroke();
        circ(g, x + dx, y + dy, 4.5, 0, c.pencil);
      }
      return;
    }
    g.save(); g.shadowColor = 'rgba(16,8,2,0.42)'; g.shadowBlur = 13; g.shadowOffsetX = 7; g.shadowOffsetY = 9;
    circ(g, x, y, r, 'rgba(16,8,2,0.34)'); g.restore();

    circ(g, x, y, r, lgrad(g, x - r, y - r, x + r, y + r, 0, '#f4f6f7', 0.28, '#acb3ba', 0.55, '#eaedef', 0.85, '#767d85', 1, '#555b62'));
    circ(g, x, y, r - 4.5, rgrad(g, x + 6, y + 6, 4, x, y, r - 4.5, 0, '#444952', 0.58, '#282c32', 1, '#14171c'));

    const items = [
      { bx: x - 6, by: y + 4, tx: x - 24, ty: y - 22, w: 7.5, body: '#e5b34c', top: '#d87e76', band: '#d8dce0', hex: true },
      { bx: x - 4, by: y - 2, tx: x + 22, ty: y - 23, w: 9.2, body: '#24325c', top: '#2c3d70', band: '#d4a64a', clip: true },
      { bx: x + 5, by: y + 2, tx: x - 20, ty: y + 23, w: 8, body: '#b34e34', top: '#c9c6be', band: '#9a3a22', clip: true },
      { bx: x + 4, by: y - 4, tx: x + 21, ty: y + 19, w: 7.6, body: '#1e222a', top: '#adb3bc', band: '#4a505a' },
      { bx: x - 1, by: y + 6, tx: x + 2, ty: y - 1, w: 8.4, body: '#ebe5d6', top: '#d8d0be', band: '#c8963e', clip: true },
    ];
    for (const it of items) {
      const ang = Math.atan2(it.ty - it.by, it.tx - it.bx), len = Math.hypot(it.tx - it.bx, it.ty - it.by);
      g.save(); g.beginPath(); g.arc(x, y, r - 4.8, 0, TAU); g.clip();
      g.strokeStyle = 'rgba(8,8,10,0.52)'; g.lineWidth = it.w * 0.9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(it.bx + 4, it.by + 5); g.lineTo(it.tx + 4, it.ty + 5); g.stroke();
      g.translate(it.bx, it.by); g.rotate(ang);
      rr(g, 0, -it.w / 2, len, it.w, it.hex ? 1.5 : it.w / 2, lgrad(g, 0, -it.w / 2, 0, it.w / 2, 0, mixHex(it.body, '#ffffff', 0.34), 0.5, it.body, 1, mixHex(it.body, '#000000', 0.48)));
      if (it.hex) { g.strokeStyle = 'rgba(255,245,200,0.45)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -1.2); g.lineTo(len - 8, -1.2); g.stroke(); }
      g.fillStyle = it.band; g.fillRect(Math.max(0, len - 8), -it.w / 2, 3.2, it.w);
      circ(g, len, 0, it.w * 0.46, it.top); circ(g, len - 1.2, -1.2, it.w * 0.2, 'rgba(255,255,255,0.34)');
      if (it.clip) { g.fillStyle = '#e0b354'; g.fillRect(Math.max(2, len - 16), -1.1, 14.5, 2.2); }
      g.restore();
    }
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r - 1.6, Math.PI * 0.9, Math.PI * 1.68); g.stroke();
    g.lineWidth = 0.7; circ(g, x, y, r - 2.9, 0, 'rgba(255,255,255,0.22)');
    g.lineWidth = 1.2; circ(g, x, y, r - 4.4, 0, 'rgba(25,28,32,0.55)');
    g.lineWidth = 1.1; circ(g, x, y, r, 0, '#24282e');
  });

  const calcSprite = mode => sprite(`calc|${mode}`, -CALC.w / 2 - 16, -CALC.h / 2 - 16, CALC.w + 38, CALC.h + 38, g => {
    const c = palette(), w = CALC.w, h = CALC.h, x0 = -w / 2, y0 = -h / 2;
    if (mode === 'hair') {
      g.lineWidth = hair(); rr(g, x0, y0, w, h, 10, 0, c.ink);
      g.strokeRect(x0 + 13, y0 + 15, w - 58, 35); g.strokeRect(x0 + w - 41, y0 + 15, 28, 16);
      g.strokeStyle = c.pencil;
      for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) g.strokeRect(x0 + 14 + i * 32, y0 + 66 + j * 25, 24, 17);
      return;
    }
    g.save(); g.shadowColor = 'rgba(16,8,2,0.44)'; g.shadowBlur = 14; g.shadowOffsetX = 7; g.shadowOffsetY = 10;
    rr(g, x0, y0, w, h, 11, 'rgba(16,8,2,0.34)'); g.restore();

    g.lineWidth = 1.4; rr(g, x0, y0, w, h, 11, lgrad(g, x0, y0, x0 + w, y0 + h, 0, '#494e57', 0.5, '#33373e', 1, '#202329'), '#14161a');
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x0 + 11, y0 + 1.2); g.lineTo(x0 + w - 12, y0 + 1.2); g.moveTo(x0 + 1.2, y0 + 11); g.lineTo(x0 + 1.2, y0 + h - 12); g.stroke();
    rr(g, x0 + 9, y0 + 10, w - 18, 44, 5, lgrad(g, x0 + 9, y0 + 10, x0 + w - 9, y0 + 54, 0, '#787e87', 0.5, '#525760', 1, '#3a3e45'));

    const dx = x0 + 14, dy = y0 + 15, dw = w - 60, dh = 34;
    rr(g, dx, dy, dw, dh, 3, lgrad(g, dx, dy, dx, dy + dh, 0, '#8d9b79', 0.3, '#a4b290', 1, '#98a684'));
    g.fillStyle = 'rgba(22,28,18,0.28)'; g.fillRect(dx, dy, dw, 3.5); g.fillRect(dx, dy, 3, dh);
    g.strokeStyle = 'rgba(42,54,32,0.13)'; g.lineWidth = 1.2; g.beginPath();
    for (let d = 0; d < 6; d++) {
      const sx = dx + 14 + d * 12, sy = dy + 10;
      g.moveTo(sx, sy); g.lineTo(sx + 5.5, sy); g.moveTo(sx, sy + 7); g.lineTo(sx + 5.5, sy + 7); g.moveTo(sx, sy + 14); g.lineTo(sx + 5.5, sy + 14);
      g.moveTo(sx + 6, sy + 1); g.lineTo(sx + 6, sy + 6); g.moveTo(sx + 6, sy + 8); g.lineTo(sx + 6, sy + 13);
    }
    g.stroke();
    g.save(); g.beginPath(); g.roundRect(dx, dy, dw, dh, 3); g.clip();
    g.fillStyle = 'rgba(255,255,244,0.16)'; g.beginPath(); g.moveTo(dx + 8, dy); g.lineTo(dx + 38, dy); g.lineTo(dx + 18, dy + dh); g.lineTo(dx - 8, dy + dh); g.closePath(); g.fill();
    g.restore();
    g.lineWidth = 1; rr(g, dx, dy, dw, dh, 3, 0, '#1d2024');

    const sx = dx + dw + 5, sy = dy + 2, sw = 27, sh = 14;
    g.lineWidth = 0.8; rr(g, sx, sy, sw, sh, 2, '#382226', '#181a1f');
    g.strokeStyle = 'rgba(220,185,175,0.22)'; g.lineWidth = 0.7; g.beginPath();
    for (let i = 1; i < 4; i++) { g.moveTo(sx + (sw * i) / 4, sy + 1); g.lineTo(sx + (sw * i) / 4, sy + sh - 1); }
    g.stroke();

    for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) {
      const bx = x0 + 14 + i * 32, by = y0 + 66 + j * 25, col = i === 3 && j > 2 ? '#c46230' : j === 0 ? '#747982' : '#e6e0d2';
      rr(g, bx - 0.8, by - 0.5, 25.6, 19.2, 4, '#181a1f');
      g.lineWidth = 0.7; rr(g, bx, by, 24, 17, 3.5, lgrad(g, bx, by, bx, by + 17, 0, mixHex(col, '#ffffff', 0.24), 0.55, col, 1, mixHex(col, '#1c1814', 0.22)), 'rgba(18,16,14,0.45)');
      g.strokeStyle = 'rgba(255,255,255,0.38)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(bx + 3, by + 1.5); g.lineTo(bx + 21, by + 1.5); g.stroke();
    }
  });

  function furniture(g, mode) {
    put(g, tumblerSprite(mode));
    g.save(); g.translate(CALC.x, CALC.y); g.rotate(CALC.a); put(g, calcSprite(mode)); g.restore();
  }

  // ── frame loop ───────────────────────────────────────────────────────────
  function posesFor(d, frame) {
    const out = d.papers.map(p => ({ x: p.x + nudge[p.i].x, y: p.y + nudge[p.i].y, a: p.a, lift: p.lift, k: p.k }));
    if (trans?.from) {
      const u = clamp((frame.time - trans.t0) / 0.9), e = 1 - Math.pow(1 - u, 3);
      d.papers.forEach((p, idx) => {
        const f = trans.from[p.i]; if (!f) return;
        const off = scatterOffset(out[idx], trans.at, u);
        out[idx] = { x: lerp(f.x, out[idx].x, e) + off.x, y: lerp(f.y, out[idx].y, e) + off.y, a: lerp(f.a, out[idx].a, e) + Math.sin(u * Math.PI) * 0.5 * (p.i % 2 ? 1 : -1), lift: Math.sin(u * Math.PI), k: out[idx].k };
      });
    }
    return out;
  }

  function pushPapers(d, frame) {
    const p = frame.pointer;
    if (reg !== 'playful' || frame.still || !p.inside) { prevPointer = null; return false; }
    const lx = (p.x - fit.tx) / fit.s, ly = (p.y - fit.ty) / fit.s;
    const dx = prevPointer ? lx - prevPointer[0] : 0, dy = prevPointer ? ly - prevPointer[1] : 0;
    prevPointer = [lx, ly]; if (Math.hypot(dx, dy) < 0.5) return false;
    let any = false;
    for (const q of d.papers) {
      if (q.k > 0) continue;
      const n = nudge[q.i], P = d.desk.papers[q.i], dist = Math.hypot(q.x + n.x - lx, q.y + n.y - ly), reach = Math.hypot(P.w, P.h) * 0.45;
      if (dist < reach) { const f = (1 - dist / reach) * 0.6; n.x = clamp(n.x + dx * f, -120, 120); n.y = clamp(n.y + dy * f, -120, 120); any = true; }
    }
    return any;
  }
  function relax(d) {
    let any = false;
    for (const q of d.papers) { const n = nudge[q.i]; if (q.k > 0 && (Math.abs(n.x) > 0.05 || Math.abs(n.y) > 0.05)) { n.x *= 0.9; n.y *= 0.9; any = true; } }
    return any;
  }

  return {
    render(d, frame) {
      const fk = frame.calm.map(r => `${r.x | 0},${r.y | 0},${r.w | 0},${r.h | 0}`).join(';');
      if (fk !== fitKey) {
        const next = fitAround(frame.calm, actionBox(d.seed));
        fitFrom = fitKey && !frame.still && reg !== 'quiet' ? { ...fit } : null; fitTo = next; fitAt = frame.time;
        fitKey = fk; sprites = new Map(); lastKey = ''; if (!fitFrom) fit = next;
      }
      let gliding = false;
      if (fitFrom) {
        const u = clamp((frame.time - fitAt) / 0.6), e = u * u * (3 - 2 * u);
        fit = { s: lerp(fitFrom.s, fitTo.s, e), tx: lerp(fitFrom.tx, fitTo.tx, e), ty: lerp(fitFrom.ty, fitTo.ty, e) };
        gliding = u < 1; if (!gliding) { fit = fitTo; fitFrom = null; }
      }
      const mode = reg === 'quiet' ? 'hair' : 'ink', dark = isDark(), sk = `${d.seed}|${mode}|${dark}|${st.canvas.width}`;
      if (spriteKey !== sk) { spriteKey = sk; sprites = new Map(); lastKey = ''; }
      if (frame.epoch !== epoch) {
        if (epoch >= 0 && lastPoses && trans && !trans.from) trans = { ...trans, from: lastPoses, close: lastClose, t0: frame.time };
        epoch = frame.epoch;
      }
      if (trans && (!trans.from || frame.time - trans.t0 > 0.9)) trans = null;
      const pushed = pushPapers(d, frame), relaxed = relax(d);
      const kb = frame.pointer.keyboard && frame.pointer.inside && reg === 'playful' ? `${frame.pointer.x | 0},${frame.pointer.y | 0}` : '';
      const key = `${d.done.toFixed(4)}|${d.close.toFixed(4)}|${d.wind.toFixed(4)}|${fitKey}|${mode}|${frame.still}|${kb}`;
      if (!trans && !pushed && !relaxed && !gliding && key === lastKey) return;
      lastKey = key;

      const g = st.begin();
      if (mode === 'hair') quietGround(g);
      else st.blit(st.cached(`table|${dark}`, gg => table(gg)));

      g.save(); g.transform(fit.s, 0, 0, fit.s, fit.tx, fit.ty);
      const poses = posesFor(d, frame), idx = new Map(d.papers.map((p, n) => [p.i, n]));
      const P = i => d.desk.papers[i], pose = i => poses[idx.get(i)];
      const close = trans ? lerp(trans.close, d.close, clamp((frame.time - trans.t0) / 0.9)) : d.close;
      furniture(g, mode);
      if (!trans) for (const p of [...d.papers].filter(p => p.k >= 1).sort((a, b) => a.rank - b.rank)) drawPaper(g, P(p.i), pose(p.i), mode, frame.quality);
      if (!trans) clip(g, smoothstep(0.35, 1, d.close), mode);
      drawBook(g, d, close, trans ? 0 : d.wind, mode);
      for (const i of d.desk.drawOrder) if (trans || d.papers[idx.get(i)].k === 0) drawPaper(g, P(i), pose(i), mode, frame.quality);
      if (!trans) for (const p of d.papers) if (p.k > 0 && p.k < 1) drawPaper(g, P(p.i), pose(p.i), mode, frame.quality);
      pen(g, trans ? { ...PEN_REST, writing: false } : d.pen, mode);
      g.restore();

      if (mode === 'ink' && dark) {
        const { shade, glow } = eveningLayers();
        g.save(); g.globalCompositeOperation = 'multiply'; st.blit(shade);
        g.globalCompositeOperation = 'screen'; st.blit(glow); g.restore();
      }

      const p = frame.pointer;
      if (kb) {
        g.save(); g.lineWidth = 3; circ(g, p.x, p.y, 16, 0, 'rgba(20,8,4,0.55)');
        g.lineWidth = 1.6; g.strokeStyle = '#fbf8ef'; g.stroke(); g.restore();
      }
      lastPoses = {}; d.papers.forEach((q, n) => { lastPoses[q.i] = poses[n]; }); lastClose = close;
    },
    setRegister(r) { reg = r; lastKey = ''; invalidate(); },
    restyle() { colors = null; sprites = new Map(); st.memo.clear(); lastKey = ''; invalidate(); },
    activate(p) {
      if (reg !== 'playful') return;
      trans = { at: p ? { x: (p.x - fit.tx) / fit.s, y: (p.y - fit.ty) / fit.s } : { x: BOOK.x, y: BOOK.y } };
      for (const n of nudge) { n.x = n.y = 0; }
      scene?.reseed();
    },
    destroy() { st.destroy(); sprites = new Map(); },
  };
}
