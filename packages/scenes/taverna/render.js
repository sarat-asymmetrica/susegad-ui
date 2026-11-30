// Taverna: the canvas renderer. Owns every side effect.
// quiet: hairline ink elevation | warm: rainy alley, teak, glass, bulb | playful: chimes & wipe

import { stage, rng, clamp, lerp, smoothstep, TAU, hatch, toPath, grainPattern } from '../../engine/index.js';
import { readColors } from '../../core/colors.js';
import { soundOn } from '../../sound/index.js';
import { W, H, WINDOW, BOTTLES, JUG, model } from './model.js';

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const WI = { x0: WINDOW.x0 + WINDOW.frame, y0: WINDOW.y0 + WINDOW.frame, x1: WINDOW.x1 - WINDOW.frame, y1: WINDOW.y1 - WINDOW.frame };
WI.w = WI.x1 - WI.x0; WI.h = WI.y1 - WI.y0;

const lin = (g, x0, y0, x1, y1, s) => { const gr = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of s) gr.addColorStop(o, c); return gr; };
const rad = (g, x0, y0, r0, x1, y1, r1, s) => { const gr = g.createRadialGradient(x0, y0, r0, x1, y1, r1); for (const [o, c] of s) gr.addColorStop(o, c); return gr; };
const fr = (g, f, x, y, w, h) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
const seg = (g, x0, y0, x1, y1, s, lw) => { if (s) g.strokeStyle = s; if (lw) g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const dot = (g, x, y, rx, ry, f, s, lw, rot = 0, a0 = 0, a1 = TAU) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, a0, a1); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; if (lw) g.lineWidth = lw; g.stroke(); } };
const clipWin = g => { g.beginPath(); g.rect(WI.x0, WI.y0, WI.w, WI.h); g.clip(); };
const paintP = (g, p, f, s, lw) => { if (f) { g.fillStyle = f; g.fill(p); } if (s) { g.strokeStyle = s; if (lw) g.lineWidth = lw; g.stroke(p); } };
const poly = (g, pts, f, s, lw) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; if (lw) g.lineWidth = lw; g.stroke(); } };
const strokePts = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); g.stroke(); };

function panesPath() {
  const p = new Path2D(), xs = [WI.x0, ...WINDOW.bars.flatMap(b => [b - 12, b + 12]), WI.x1], ys = [WI.y0, WINDOW.crossbar.y - 10, WINDOW.crossbar.y + 10, WI.y1];
  for (let j = 0; j < ys.length; j += 2) for (let i = 0; i < xs.length; i += 2) p.rect(xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j]);
  return p;
}

function woodGrain(g, x, y, w, h, vert, seed, dk, lt, n = 14) {
  const r = rng(seed); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const l = i % 3 === 0; g.strokeStyle = l ? lt : dk; g.globalAlpha = l ? r.range(0.08, 0.18) : r.range(0.14, 0.32); g.lineWidth = r.range(0.6, 1.5); g.beginPath();
    if (vert) { const px = x + r.range(1.5, Math.max(2, w - 1.5)); g.moveTo(px, y); g.quadraticCurveTo(px + r.range(-3.5, 3.5), y + h * 0.5, px + r.range(-2, 2), y + h); }
    else { const py = y + r.range(1.5, Math.max(2, h - 1.5)); g.moveTo(x, py); g.quadraticCurveTo(x + w * 0.5, py + r.range(-4, 4), x + w, py + r.range(-2.5, 2.5)); }
    g.stroke();
  }
  g.restore();
}

function traceBottle(b) {
  const { x: bx, y: by, w: bw, h: bh, neckW: nw, neckH: nh, glass } = b;
  const p = new Path2D(), bot = by + bh, hw = bw * 0.5, hnw = nw * 0.5, lip = hnw * 1.24;
  const shY = by + nh + (glass === 'olive' ? 28 : 22), bY = by + nh + (bh - nh) * (glass === 'olive' ? 0.58 : 0.36);
  p.moveTo(bx - lip + 2, by); p.lineTo(bx + lip - 2, by); p.quadraticCurveTo(bx + lip, by, bx + lip, by + 4); p.lineTo(bx + lip, by + 7);
  p.quadraticCurveTo(bx + lip, by + 10, bx + hnw, by + 11); p.lineTo(bx + hnw, by + nh * 0.85);
  p.bezierCurveTo(bx + hnw, by + nh + 6, bx + hw, shY - 6, bx + hw, bY); p.bezierCurveTo(bx + hw, bot - 16, bx + hw * 0.94, bot - 2, bx + hw * 0.82, bot);
  p.quadraticCurveTo(bx, bot + 3, bx - hw * 0.82, bot); p.bezierCurveTo(bx - hw * 0.94, bot - 2, bx - hw, bot - 16, bx - hw, bY);
  p.bezierCurveTo(bx - hw, shY - 6, bx - hnw, by + nh + 6, bx - hnw, by + nh * 0.85);
  p.lineTo(bx - hnw, by + 11); p.quadraticCurveTo(bx - lip, by + 10, bx - lip, by + 7); p.lineTo(bx - lip, by + 4); p.quadraticCurveTo(bx - lip, by, bx - lip + 2, by);
  p.closePath(); return p;
}

function traceJug(jug) {
  const { x: jx, y: jy, w: jw, h: jh, neckW: nw } = jug;
  const p = new Path2D(), bot = jy + jh, ft = jw * 0.34, bl = jw * 0.52, nk = nw * 0.48, rm = nw * 0.58;
  p.moveTo(jx - rm + 3, jy); p.lineTo(jx + rm - 3, jy); p.quadraticCurveTo(jx + rm + 2, jy + 3, jx + rm, jy + 9); p.quadraticCurveTo(jx + nk, jy + 13, jx + nk, jy + 22);
  p.bezierCurveTo(jx + jw * 0.34, jy + jh * 0.24, jx + bl, jy + jh * 0.38, jx + bl, jy + jh * 0.56);
  p.bezierCurveTo(jx + bl, jy + jh * 0.78, jx + ft + 8, bot - 10, jx + ft, bot); p.quadraticCurveTo(jx, bot + 3, jx - ft, bot);
  p.bezierCurveTo(jx - ft - 8, bot - 10, jx - bl, jy + jh * 0.78, jx - bl, jy + jh * 0.56);
  p.bezierCurveTo(jx - bl, jy + jh * 0.38, jx - jw * 0.34, jy + jh * 0.24, jx - nk, jy + 22);
  p.quadraticCurveTo(jx - nk, jy + 13, jx - rm, jy + 9); p.quadraticCurveTo(jx - rm - 2, jy + 3, jx - rm + 3, jy);
  p.closePath(); return p;
}

function addGrain(g, a = 0.035) {
  g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a;
  fr(g, grainPattern(g, '#2e2418', { lo: 0, hi: 0.75 }), 0, 0, W, H); g.restore();
}

export function createRenderer(el, { register = 'warm', palette: cp, seed = 1, invalidate } = {}) {
  const isCv = el?.tagName === 'CANVAS', host = isCv ? el.parentElement || el : el;
  const st = isCv ? { canvas: el, ctx: el.getContext('2d'), W, H, px: 1, memo: new Map(),
    begin: () => { const g = el.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; return g; },
    layer: fn => { const c = document.createElement('canvas'); c.width = W; c.height = H; fn?.(c.getContext('2d'), st); return c; },
    cached: (k, fn) => st.memo.get(k) || st.memo.set(k, st.layer(fn)).get(k),
    blit: (l, g = st.ctx) => g.drawImage(l, 0, 0, W, H), destroy: () => st.memo.clear(),
  } : stage(host, { W, H });

  const PANES = panesPath(), fogC = document.createElement('canvas');
  fogC.width = Math.round(WI.w / 2); fogC.height = Math.round(WI.h / 2);
  const fg = fogC.getContext('2d');
  let reg = register, colors = null, lastKey = '', chimes = [], wipes = [], curWipe = null, ac = null;
  if (st.onresize !== undefined) st.onresize = () => { lastKey = ''; invalidate?.(); };

  const pal = () => (colors ??= (cp || readColors(host?.isConnected ? host : document.body || document.documentElement, {
    paper: 'var(--sg-paper, light-dark(#f2ede3, #131722))', ink: 'var(--sg-ink, light-dark(#1b2438, #ebe5d8))',
    pencil: 'var(--sg-pencil, light-dark(#7e859b, #757062))', dark: 'light-dark(#000000, #ffffff)',
  })));
  const isDark = () => pal().dark !== '#000000';
  const hair = () => (1.1 * W) / (st.canvas.clientWidth || W);

  function playChime(freq = 520) {
    try {
      if (!soundOn()) return;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac ??= new AC(); if (ac.state === 'suspended') ac.resume();
      const now = ac.currentTime;
      for (const [m, lv, dec] of [[1, 0.16, 1.1], [2.76, 0.07, 0.6], [5.4, 0.03, 0.32]]) {
        const osc = ac.createOscillator(), g = ac.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(freq * m, now);
        g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(lv, now + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, now + dec);
        osc.connect(g); g.connect(ac.destination); osc.start(now); osc.stop(now + dec + 0.05);
      }
    } catch { /* audio optional */ }
  }

  function drawStreetlamp(g, sl, hairM, c, hw) {
    const bx = 308, by = sl.y - 8;
    if (hairM) {
      g.strokeStyle = c.ink; g.lineWidth = hw * 1.1; seg(g, bx, by - 20, bx, by + 42);
      g.beginPath(); g.moveTo(bx, by); g.bezierCurveTo(bx + 36, by - 34, sl.x - 28, sl.y - 50, sl.x, sl.y - 36);
      g.moveTo(bx, by + 24); g.quadraticCurveTo(bx + 42, by + 16, sl.x - 32, sl.y - 34); g.stroke();
      strokePts(g, [[sl.x - 20, sl.y - 16], [sl.x, sl.y - 34], [sl.x + 20, sl.y - 16]], true);
      strokePts(g, [[sl.x - 16, sl.y - 16], [sl.x - 11, sl.y + 14], [sl.x + 11, sl.y + 14], [sl.x + 16, sl.y - 16]]);
      seg(g, sl.x, sl.y - 16, sl.x, sl.y + 14); dot(g, sl.x, sl.y - 2, 5, 5, null, c.pencil); return;
    }

    g.save(); g.globalCompositeOperation = 'lighter';
    dot(g, sl.x, sl.y, sl.glowR * 1.35, sl.glowR * 1.35, rad(g, sl.x, sl.y, 4, sl.x, sl.y, sl.glowR * 1.35, [[0, 'rgba(255,224,150,0.62)'], [0.22, 'rgba(242,168,59,0.28)'], [0.58, 'rgba(200,120,40,0.09)'], [1, 'rgba(180,100,30,0)']]));
    // Soft feathered 3-layer mist cone (no laser-sharp edges)
    for (const [sp, a] of [[210, 0.055], [145, 0.075], [88, 0.085]]) {
      poly(g, [[sl.x - 16, sl.y + 8], [sl.x + 16, sl.y + 8], [sl.x + sp, WINDOW.y1], [sl.x - sp * 0.92, WINDOW.y1]],
        lin(g, sl.x, sl.y, sl.x, WINDOW.y1, [[0, `rgba(255,204,116,${a})`], [0.55, `rgba(242,168,59,${(a * 0.42).toFixed(3)})`], [1, 'rgba(242,168,59,0)']]));
    }
    g.restore();

    g.save(); g.lineCap = 'round'; fr(g, '#121620', bx - 3, by - 20, 6, 62);
    g.strokeStyle = '#121620'; g.lineWidth = 3.8; g.beginPath(); g.moveTo(bx, by); g.bezierCurveTo(bx + 36, by - 34, sl.x - 26, sl.y - 52, sl.x, sl.y - 36); g.stroke();
    g.lineWidth = 2.2; g.beginPath(); g.moveTo(bx, by + 24); g.quadraticCurveTo(bx + 42, by + 16, sl.x - 30, sl.y - 34); g.stroke();
    g.lineWidth = 1.6; g.beginPath(); g.arc(bx + 20, by + 6, 8, Math.PI * 0.2, Math.PI * 1.85); g.stroke();
    g.strokeStyle = 'rgba(255,210,140,0.28)'; g.lineWidth = 1; g.beginPath(); g.moveTo(bx + 2, by - 1); g.bezierCurveTo(bx + 36, by - 35, sl.x - 26, sl.y - 53, sl.x, sl.y - 37); g.stroke();
    poly(g, [[sl.x - 16, sl.y - 16], [sl.x + 16, sl.y - 16], [sl.x + 11, sl.y + 14], [sl.x - 11, sl.y + 14]],
      rad(g, sl.x, sl.y - 2, 2, sl.x, sl.y, 18, [[0, '#fffbe6'], [0.45, '#ffd478'], [1, 'rgba(225,130,35,0.65)']]));
    poly(g, [[sl.x - 22, sl.y - 15], [sl.x, sl.y - 34], [sl.x + 22, sl.y - 15]], '#141822');
    dot(g, sl.x, sl.y - 36, 3, 3, '#141822');
    g.strokeStyle = '#141822'; g.lineWidth = 2; strokePts(g, [[sl.x - 16, sl.y - 16], [sl.x - 11, sl.y + 14], [sl.x + 11, sl.y + 14], [sl.x + 16, sl.y - 16]]);
    seg(g, sl.x, sl.y - 16, sl.x, sl.y + 14); fr(g, '#141822', sl.x - 3, sl.y + 14, 6, 4); g.restore();
  }

  function drawAlley(g, mode, d) {
    const c = pal(), dk = isDark(), hairM = mode === 'hair', hw = hair(), sl = d.outside.streetlamp, hY = 338, vpX = 585;
    if (hairM) {
      fr(g, c.paper, 0, 0, W, H); g.save(); clipWin(g);
      g.strokeStyle = c.pencil; g.lineWidth = hw * 0.65;
      strokePts(g, [[WI.x0, 96], [310, 178], [310, 355]]); seg(g, 310, 342, WI.x0, 418);
      strokePts(g, [[WI.x1, 108], [860, 186], [860, 352]]); seg(g, 860, 340, WI.x1, 412);
      strokePts(g, [[310, 224], [500, 240], [660, 232], [860, 248]]);
      const r = rng(`q-cob:${d.seed}`); g.lineWidth = hw * 0.52;
      for (let row = 0; row < 10; row++) {
        const v0 = row / 10, v1 = (row + 1) / 10, y0 = lerp(hY, WI.y1, Math.pow(v0, 1.35)), y1 = lerp(hY, WI.y1, Math.pow(v1, 1.35));
        g.beginPath(); g.moveTo(WI.x0, y0); g.lineTo(WI.x1, y0);
        for (let k = 0; k <= 18; k++) { const xT = lerp(vpX - 420, vpX + 420, (k + (row % 2) * 0.5) / 18) + r.range(-3, 3); g.moveTo(lerp(vpX, xT, lerp(0.55, 1.25, v0)), y0); g.lineTo(lerp(vpX, xT, lerp(0.55, 1.25, v1)), y1); }
        g.stroke();
      }
      drawStreetlamp(g, sl, true, c, hw); g.restore(); return;
    }

    g.save(); clipWin(g);
    fr(g, lin(g, 0, WI.y0, 0, hY + 12, [[0, dk ? '#080c16' : '#0f1624'], [0.55, dk ? '#111a2c' : '#1b2840'], [1, dk ? '#1d2b44' : '#2c3e5e']]), WI.x0, WI.y0, WI.w, hY - WI.y0 + 12);
    poly(g, [[300, hY + 10], [300, 224], [485, 240], [510, 212], [665, 224], [690, 246], [865, 236], [865, hY + 10]], dk ? '#131b2c' : '#1e2b42');
    fr(g, lin(g, 0, 215, 0, hY + 12, [[0, 'rgba(38,54,80,0)'], [0.65, 'rgba(48,66,94,0.36)'], [1, 'rgba(30,42,64,0.55)']]), 290, 215, 590, hY - 200);

    const lW = toPath([[WI.x0, 96], [312, 178], [312, 358], [WI.x0, 425]]);
    paintP(g, lW, lin(g, WI.x0, 200, 320, 240, [[0, dk ? '#141a26' : '#242e42'], [0.7, dk ? '#1b2333' : '#2e3a52'], [1, dk ? '#263044' : '#3a465e']]));
    paintP(g, lW, rad(g, 312, sl.y + 10, 4, 312, sl.y + 10, 140, [[0, 'rgba(242,168,59,0.24)'], [1, 'rgba(242,168,59,0)']]));
    poly(g, [[WI.x0, 86], [318, 174], [312, 184], [WI.x0, 102]], '#0c101a');
    poly(g, [[860, 184], [WI.x1, 104], [WI.x1, 418], [860, 354]], lin(g, 860, 220, WI.x1, 240, [[0, dk ? '#182030' : '#263246'], [1, dk ? '#0f141f' : '#182130']]));
    poly(g, [[854, 178], [WI.x1, 94], [WI.x1, 110], [860, 190]], '#0b0f18');
    poly(g, [[935, 212], [1005, 196], [1005, 294], [935, 302]], 'rgba(8,11,18,0.6)');

    fr(g, lin(g, 0, hY, 0, WI.y1, [[0, dk ? '#141c2c' : '#202c42'], [0.45, dk ? '#101724' : '#1a2438'], [1, dk ? '#0a0f18' : '#121928']]), WI.x0, hY, WI.w, WI.y1 - hY);
    const cr = rng(`cobbles:${d.seed}`), rows = 11, cols = 19;
    for (let row = 0; row < rows; row++) {
      const v0 = row / rows, v1 = (row + 1) / rows, y0 = lerp(hY, WI.y1, v0 ** 1.38), y1 = lerp(hY, WI.y1, v1 ** 1.38), s0 = lerp(0.54, 1.28, v0), s1 = lerp(0.54, 1.28, v1);
      for (let k = 0; k < cols; k++) {
        const u0 = (k + (row % 2) * 0.5) / cols, u1 = (k + 1 + (row % 2) * 0.5) / cols, tX0 = lerp(vpX - 440, vpX + 440, u0), tX1 = lerp(vpX - 440, vpX + 440, u1);
        const ax = lerp(vpX, tX0, s0) + 1.5, bx = lerp(vpX, tX1, s0) - 1.5, cx = lerp(vpX, tX1, s1) - 1.8, dx = lerp(vpX, tX0, s1) + 1.8;
        if (cx < WI.x0 - 20 || ax > WI.x1 + 20) continue;
        const sh = cr(), nr = Math.max(0, 1 - Math.abs((ax + bx) * 0.5 - sl.x) / 240), a = lerp(0.28, 0.55, sh) * lerp(0.65, 1, v0);
        poly(g, [[ax, y0 + 1], [bx, y0 + 1], [cx, y1 - 1.2], [dx, y1 - 1.2]], `rgba(${Math.round((dk ? 28 : 40) + nr * (dk ? 24 : 34))},${Math.round((dk ? 38 : 52) + nr * (dk ? 16 : 22))},${Math.round((dk ? 56 : 74) - nr * 8)},${a.toFixed(3)})`);
        seg(g, ax + 2, y0 + 1.4, bx - 2, y0 + 1.4, nr > 0.35 ? `rgba(255,200,115,${(0.08 + nr * 0.16 * v0).toFixed(3)})` : `rgba(150,180,220,${(0.06 + 0.08 * v0).toFixed(3)})`, lerp(0.6, 1.4, v0));
      }
    }
    const pr = rng(`puddle:${d.seed}`);
    for (const p of d.outside.puddles) {
      g.save(); const pP = new Path2D(); pP.ellipse(p.x, p.y, p.rx * 1.15, p.ry * 0.85, 0, 0, TAU); g.clip(pP);
      fr(g, rad(g, p.x, p.y, 4, p.x, p.y, p.rx * 1.15, [[0, 'rgba(20,30,48,0.82)'], [0.75, 'rgba(14,22,36,0.62)'], [1, 'rgba(12,18,30,0)']]), p.x - p.rx * 1.2, p.y - p.ry, p.rx * 2.4, p.ry * 2);
      const rS = Math.max(0.25, 1 - Math.abs(p.x - sl.x) / 360);
      for (let i = 0; i < 42; i++) {
        const sy = p.y - p.ry * 0.78 + pr() * p.ry * 1.56, sx = lerp(p.x, sl.x, 0.25) + pr.range(-p.rx * 0.65, p.rx * 0.65), len = pr.range(8, 36) * rS;
        const gd = Math.abs(sx - sl.x) < 95 || pr() < 0.45 * rS;
        seg(g, sx - len * 0.5, sy, sx + len * 0.5, sy, gd ? `rgba(255,198,96,${(pr.range(0.14, 0.42) * rS).toFixed(3)})` : `rgba(145,175,220,${pr.range(0.08, 0.22).toFixed(3)})`, pr.range(0.8, 1.8));
      }
      g.restore(); dot(g, p.x, p.y, p.rx * 1.15, p.ry * 0.85, null, 'rgba(170,198,232,0.16)', 0.8, 0, Math.PI * 0.08, Math.PI * 0.92);
    }
    drawStreetlamp(g, sl, false, c, hw); addGrain(g, 0.035); g.restore();
  }

  function drawWindow(g, mode, d) {
    const c = pal(), dk = isDark(), hm = mode === 'hair', hw = hair(), lo = d?.params?.lamp ?? 0.85;
    if (hm) {
      g.strokeStyle = c.ink; g.lineWidth = hw * 1.4;
      for (const r of [rect(WINDOW.x0, WINDOW.y0, WINDOW.x1, WINDOW.y1), rect(WI.x0, WI.y0, WI.x1, WI.y1), rect(0, WINDOW.sill.y, W, H), ...WINDOW.bars.map(b => rect(b - 12, WI.y0, b + 12, WI.y1)), rect(WI.x0, WINDOW.crossbar.y - 10, WI.x1, WINDOW.crossbar.y + 10)]) g.stroke(toPath(r));
      seg(g, 0, WINDOW.sill.y + WINDOW.sill.bevel, W, WINDOW.sill.y + WINDOW.sill.bevel, c.pencil, hw * 0.75);
      hatch(g, rect(0, WINDOW.sill.y + WINDOW.sill.bevel, W, WINDOW.sill.y + WINDOW.sill.bevel + 18), { angle: -0.75, spacing: 5.5, width: hw * 0.55, color: c.pencil, alpha: 0.35, seed: 41 }); return;
    }
    const wg = dk ? lin(g, 0, 0, W, H, [[0, '#121722'], [0.5, '#171d2a'], [1, '#0e121b']]) : lin(g, 0, 0, W, H, [[0, '#d8cfbe'], [0.5, '#e5ddd0'], [1, '#cfc4b1']]);
    fr(g, wg, 0, 0, W, WINDOW.y0); fr(g, wg, 0, WINDOW.y0, WINDOW.x0, WINDOW.sill.y - WINDOW.y0); fr(g, wg, WINDOW.x1, WINDOW.y0, W - WINDOW.x1, WINDOW.sill.y - WINDOW.y0);
    const bulb = d.lamp.bulb; g.save();
    const wM = new Path2D(); wM.rect(0, 0, W, WINDOW.sill.y); wM.rect(WINDOW.x0, WINDOW.y0, WINDOW.x1 - WINDOW.x0, WINDOW.y1 - WINDOW.y0); g.clip(wM, 'evenodd');
    fr(g, rad(g, bulb.x, bulb.bulbY, 20, bulb.x, bulb.bulbY, 560, [[0, `rgba(255,190,92,${(dk ? 0.24 : 0.18) * lo})`], [0.45, `rgba(235,155,65,${(dk ? 0.09 : 0.07) * lo})`], [1, 'rgba(200,120,40,0)']]), 0, 0, W, WINDOW.sill.y);
    fr(g, rad(g, W * 0.5, H * 0.42, 340, W * 0.5, H * 0.42, 780, [[0, 'rgba(0,0,0,0)'], [1, dk ? 'rgba(4,6,12,0.45)' : 'rgba(65,50,35,0.14)']]), 0, 0, W, WINDOW.sill.y);
    g.restore();
    fr(g, lin(g, WINDOW.x0 - 22, 0, WINDOW.x0, 0, [[0, 'rgba(15,10,6,0)'], [1, 'rgba(15,10,6,0.28)']]), WINDOW.x0 - 22, WINDOW.y0, 22, WINDOW.y1 - WINDOW.y0);
    fr(g, lin(g, WINDOW.x1, 0, WINDOW.x1 + 26, 0, [[0, 'rgba(15,10,6,0.32)'], [1, 'rgba(15,10,6,0)']]), WINDOW.x1, WINDOW.y0, 26, WINDOW.y1 - WINDOW.y0);
    const teak = (x, y, w, h, v, sd) => {
      fr(g, v ? lin(g, x, y, x + w, y, [[0, dk ? '#160d08' : '#2b1a10'], [0.35, dk ? '#291910' : '#4a2f1e'], [0.75, dk ? '#1d120b' : '#362114'], [1, dk ? '#0f0905' : '#20130b']])
        : lin(g, x, y, x, y + h, [[0, dk ? '#2b1b11' : '#4e3220'], [0.3, dk ? '#20130c' : '#3b2416'], [1, dk ? '#110a06' : '#21130b']]), x, y, w, h);
      woodGrain(g, x, y, w, h, v, sd, '#0d0704', 'rgba(215,165,115,1)', v ? 8 : 14);
      g.strokeStyle = '#120a05'; g.lineWidth = 1.2; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      v ? seg(g, x + 1.5, y, x + 1.5, y + h, 'rgba(255,206,148,0.16)', 1) : seg(g, x, y + 1.5, x + w, y + 1.5, 'rgba(255,206,148,0.16)', 1);
    };
    for (const a of [[WINDOW.x0, WINDOW.y0, WINDOW.x1 - WINDOW.x0, WINDOW.frame, false, 101], [WINDOW.x0, WINDOW.y0, WINDOW.frame, WINDOW.y1 - WINDOW.y0, true, 102],
      [WI.x1, WINDOW.y0, WINDOW.frame, WINDOW.y1 - WINDOW.y0, true, 103], [WINDOW.x0, WI.y1, WINDOW.x1 - WINDOW.x0, WINDOW.frame, false, 104],
      ...WINDOW.bars.map(bx => [bx - 12, WI.y0, 24, WI.h, true, bx]), [WI.x0, WINDOW.crossbar.y - 10, WI.w, 20, false, 133]]) teak(...a);
    for (const bx of WINDOW.bars) fr(g, lin(g, 0, WINDOW.crossbar.y + 10, 0, WINDOW.crossbar.y + 18, [[0, 'rgba(8,4,2,0.45)'], [1, 'rgba(8,4,2,0)']]), bx - 12, WINDOW.crossbar.y + 10, 24, 8);
    g.save(); g.clip(PANES); fr(g, lin(g, 0, WI.y0, 0, WI.y0 + 14, [[0, 'rgba(8,10,16,0.34)'], [1, 'rgba(8,10,16,0)']]), WI.x0, WI.y0, WI.w, 14); g.restore();
    const sy = WINDOW.sill.y, sb = WINDOW.sill.bevel;
    fr(g, lin(g, 0, sy, 0, sy + sb, [[0, dk ? '#2a1b12' : '#4a301f'], [0.55, dk ? '#362317' : '#593b26'], [1, dk ? '#24170f' : '#3d2718']]), 0, sy, W, sb);
    woodGrain(g, 0, sy, W, sb, false, 144, '#130b06', 'rgba(220,175,125,1)', 18);
    fr(g, rad(g, bulb.x, sy + sb * 0.45, 20, bulb.x, sy + sb * 0.45, 520, [[0, `rgba(255,194,102,${(0.28 * lo).toFixed(3)})`], [0.5, `rgba(230,150,62,${(0.1 * lo).toFixed(3)})`], [1, 'rgba(200,120,40,0)']]), 0, sy, W, sb);
    for (const it of [...BOTTLES, JUG]) {
      const col = it.glass === 'green' ? 'rgba(28,92,54,0.16)' : it.glass === 'olive' ? 'rgba(64,96,36,0.15)' : it.glass === 'amber' ? 'rgba(185,105,34,0.18)' : 'rgba(165,92,46,0.14)';
      fr(g, lin(g, 0, sy + 18, 0, sy + sb, [[0, col], [1, 'rgba(0,0,0,0)']]), it.x - it.w * 0.34, sy + 18, it.w * 0.68, sb - 18);
    }
    fr(g, lin(g, 0, sy + sb, 0, H, [[0, dk ? '#1a110b' : '#2d1c12'], [0.25, dk ? '#150d08' : '#26170e'], [1, dk ? '#0c0704' : '#180e08']]), 0, sy + sb, W, H - (sy + sb));
    woodGrain(g, 0, sy + sb, W, H - (sy + sb), false, 145, '#090503', 'rgba(180,130,88,1)', 22);
    fr(g, lin(g, 0, sy + sb, 0, sy + sb + 16, [[0, 'rgba(6,3,1,0.58)'], [1, 'rgba(6,3,1,0)']]), 0, sy + sb, W, 16);
    seg(g, 0, sy + sb - 0.5, W, sy + sb - 0.5, 'rgba(255,214,162,0.32)', 1.4); seg(g, 0, sy, W, sy, '#120a05', 1.5); seg(g, 0, sy + sb, W, sy + sb);
    addGrain(g, 0.035);
  }

  function drawStillLife(g, mode, d) {
    const c = pal(), dk = isDark(), hairM = mode === 'hair', hw = hair(), lampOn = d?.params?.lamp ?? 0.85;
    const bb = d.stillLife.blackboard, bbR = rect(bb.x, bb.y, bb.x + bb.w, bb.y + bb.h), bbI = rect(bb.x + bb.frame, bb.y + bb.frame, bb.x + bb.w - bb.frame, bb.y + bb.h - bb.frame);

    if (hairM) {
      paintP(g, toPath(bbR), null, c.ink, hw); g.stroke(toPath(bbI));
      for (const l of [[bb.x, bb.y, bb.x + bb.frame, bb.y + bb.frame], [bb.x + bb.w, bb.y, bb.x + bb.w - bb.frame, bb.y + bb.frame],
        [bb.x, bb.y + bb.h, bb.x + bb.frame, bb.y + bb.h - bb.frame], [bb.x + bb.w, bb.y + bb.h, bb.x + bb.w - bb.frame, bb.y + bb.h - bb.frame],
        [bb.peg.x, bb.peg.y, bb.x + 18, bb.y], [bb.peg.x, bb.peg.y, bb.x + bb.w - 18, bb.y]]) seg(g, ...l);
      dot(g, bb.peg.x, bb.peg.y, 4, 4); g.strokeRect(bb.x + bb.frame + 18, bb.y + bb.h - bb.frame - 6, 18, 5);
    } else {
      fr(g, 'rgba(6,4,2,0.44)', bb.x + 6, bb.y + 8, bb.w, bb.h);
      g.strokeStyle = '#a08768'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath();
      g.moveTo(bb.peg.x, bb.peg.y); g.quadraticCurveTo(bb.x + 40, bb.y - 16, bb.x + 18, bb.y + 2);
      g.moveTo(bb.peg.x, bb.peg.y); g.quadraticCurveTo(bb.x + bb.w - 40, bb.y - 16, bb.x + bb.w - 18, bb.y + 2); g.stroke();
      dot(g, bb.peg.x, bb.peg.y, 4.8, 4.8, rad(g, bb.peg.x - 1.5, bb.peg.y - 1.5, 1, bb.peg.x, bb.peg.y, 5, [[0, '#f3d184'], [0.6, '#b08234'], [1, '#4a3210']]));
      paintP(g, toPath(bbR), lin(g, bb.x, bb.y, bb.x + bb.w, bb.y + bb.h, [[0, dk ? '#452b19' : '#5e3b24'], [0.5, dk ? '#301d11' : '#462a18'], [1, dk ? '#1a0f08' : '#2b190d']]));
      woodGrain(g, bb.x, bb.y, bb.w, bb.h, true, 152, '#120a05', 'rgba(220,170,120,1)', 10);
      paintP(g, toPath(bbR), null, '#140b05', 1.4); g.strokeStyle = 'rgba(255,215,165,0.34)'; g.lineWidth = 1.1; strokePts(g, [[bb.x + 1, bb.y + bb.h - 1], [bb.x + 1, bb.y + 1], [bb.x + bb.w - 1, bb.y + 1]]);

      g.save(); g.beginPath(); g.rect(bb.x + bb.frame, bb.y + bb.frame, bb.w - 2 * bb.frame, bb.h - 2 * bb.frame); g.clip();
      fr(g, lin(g, bb.x, bb.y, bb.x + bb.w, bb.y + bb.h, [[0, dk ? '#202834' : '#2a333f'], [0.5, dk ? '#181f28' : '#232a35'], [1, dk ? '#12171f' : '#1b2029']]), bb.x, bb.y, bb.w, bb.h);
      // Subtle dry-cloth chalk dust sweeps + fine dust settled above the ledge
      g.lineCap = 'round';
      for (const [x1, y1, cx, cy, x2, y2, w, a] of [
        [bb.x + 18, bb.y + 52, bb.x + 68, bb.y + 38, bb.x + 114, bb.y + 56, 22, 0.032],
        [bb.x + 22, bb.y + 92, bb.x + 62, bb.y + 104, bb.x + 110, bb.y + 84, 26, 0.028],
        [bb.x + 18, bb.y + 132, bb.x + 70, bb.y + 122, bb.x + 112, bb.y + 138, 20, 0.024],
      ]) {
        g.strokeStyle = `rgba(230,236,242,${a})`; g.lineWidth = w;
        g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke();
      }
      fr(g, lin(g, 0, bb.y + bb.h - bb.frame - 16, 0, bb.y + bb.h - bb.frame, [[0, 'rgba(235,238,242,0)'], [1, 'rgba(235,238,242,0.09)']]), bb.x + bb.frame, bb.y + bb.h - bb.frame - 16, bb.w - 2 * bb.frame, 16);
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3; g.strokeRect(bb.x + bb.frame, bb.y + bb.frame, bb.w - 2 * bb.frame, bb.h - 2 * bb.frame);
      const chX = bb.x + bb.frame + 18, chY = bb.y + bb.h - bb.frame - 5.5;
      fr(g, 'rgba(0,0,0,0.45)', chX + 2, chY + 2, 18, 4.5);
      g.fillStyle = lin(g, chX, chY, chX, chY + 5, [[0, '#f4f2eb'], [1, '#b8b6ad']]); g.beginPath(); g.roundRect(chX, chY, 18, 5, 2); g.fill(); g.restore();
    }

    const jug = d.stillLife.jug, { x: jx, y: jy, w: jw, h: jh } = jug, jP = traceJug(jug);
    if (hairM) {
      paintP(g, jP, null, c.ink, hw * 1.25); dot(g, jx, jy + 3, jug.neckW * 0.46, 3.2, null, c.ink); g.beginPath();
      g.moveTo(jx + jw * 0.25, jy + jh * 0.17); g.bezierCurveTo(jx + jw * 0.64, jy + jh * 0.19, jx + jw * 0.65, jy + jh * 0.54, jx + jw * 0.44, jy + jh * 0.58);
      g.moveTo(jx + jw * 0.27, jy + jh * 0.23); g.bezierCurveTo(jx + jw * 0.54, jy + jh * 0.25, jx + jw * 0.54, jy + jh * 0.48, jx + jw * 0.47, jy + jh * 0.52); g.stroke();
      hatch(g, jP, { angle: 1.48, spacing: 4, width: hw * 0.55, color: c.pencil, alpha: 0.45, seed: 61, bounds: { x: jx - jw, y: jy, w: jw * 2, h: jh } });
    } else {
      dot(g, jx - 6, jy + jh + 1, jw * 0.46, 10, 'rgba(6,3,1,0.52)', null, 0, -0.05);
      dot(g, jx, jy + jh - 1, jw * 0.35, 5.5, 'rgba(4,2,1,0.72)');
      g.save(); g.lineCap = 'round';
      for (const [col, lw, y1, cx1, cx2, y2] of [[dk ? '#3b1c0e' : '#5e2e16', 10, 0.19, 0.62, 0.62, 0.56], ['#d4964c', 3.2, 0.175, 0.6, 0.62, 0.45], ['#1f0c05', 1.4, 0.155, 0.65, 0.66, 0.59]]) {
        g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(jx + jw * 0.25, jy + jh * y1); g.bezierCurveTo(jx + jw * cx1, jy + jh * 0.19, jx + jw * cx2, jy + jh * 0.46, jx + jw * 0.45, jy + jh * y2); g.stroke();
      }
      g.restore();
      g.save(); g.clip(jP);
      fr(g, rad(g, jx + jw * 0.14, jy + jh * 0.36, 6, jx, jy + jh * 0.48, jw * 0.72, [[0, dk ? '#8a4522' : '#b86234'], [0.45, dk ? '#5c2b14' : '#8a431f'], [0.85, dk ? '#38180a' : '#572611'], [1, dk ? '#1f0c05' : '#361509']]), jx - jw, jy - 4, jw * 2, jh + 12);
      g.fillStyle = lin(g, jx - jw * 0.3, jy, jx + jw * 0.3, jy + jh * 0.38, [[0, '#dfa558'], [0.55, '#c07c34'], [1, 'rgba(130,68,25,0.25)']]);
      g.beginPath(); g.moveTo(jx - jw, jy - 4); g.lineTo(jx + jw, jy - 4); g.lineTo(jx + jw, jy + jh * 0.34);
      g.bezierCurveTo(jx + jw * 0.35, jy + jh * 0.42, jx + jw * 0.18, jy + jh * 0.28, jx + jw * 0.06, jy + jh * 0.41);
      g.bezierCurveTo(jx - jw * 0.06, jy + jh * 0.47, jx - jw * 0.2, jy + jh * 0.27, jx - jw * 0.34, jy + jh * 0.38); g.lineTo(jx - jw, jy + jh * 0.32); g.closePath(); g.fill();
      fr(g, lin(g, jx - jw * 0.54, 0, jx - jw * 0.3, 0, [[0, 'rgba(150,185,225,0.22)'], [1, 'rgba(150,185,225,0)']]), jx - jw * 0.55, jy + jh * 0.25, jw * 0.26, jh * 0.7);
      dot(g, jx + jw * 0.18, jy + jh * 0.34, 15, 24, rad(g, jx + jw * 0.18, jy + jh * 0.33, 2, jx + jw * 0.16, jy + jh * 0.36, 26, [[0, `rgba(255,240,205,${(0.55 * lampOn + 0.15).toFixed(3)})`], [0.45, `rgba(255,210,145,${(0.22 * lampOn).toFixed(3)})`], [1, 'rgba(255,200,120,0)']]), null, 0, -0.35);
      g.restore();
      paintP(g, jP, null, '#1b0b04', 1.6); dot(g, jx, jy + 3.5, jug.neckW * 0.38, 3.4, '#1a0b04');
      dot(g, jx, jy + 2.5, jug.neckW * 0.48, 3.6, null, 'rgba(255,215,160,0.35)', 1.1, 0, Math.PI * 1.1, Math.PI * 1.9);
    }

    const gpM = {
      green: { e: '#092013', m: '#175432', g: '#3ca364', l: '#0d361e', c: 'rgba(55,185,95,0.24)' },
      olive: { e: '#131d0b', m: '#35501e', g: '#7ca342', l: '#213612', c: 'rgba(130,175,58,0.22)' },
      amber: { e: '#261105', m: '#783c10', g: '#e08928', l: '#4a2107', c: 'rgba(245,155,48,0.3)' },
    };

    for (const b of d.stillLife.bottles) {
      const { x: bx, y: by, w: bw, h: bh, neckW: nw, neckH: nh } = b, bP = traceBottle(b);
      if (hairM) {
        paintP(g, bP, null, c.ink, hw * 1.2); g.strokeRect(bx - nw * 0.38, by - 13, nw * 0.76, 13);
        seg(g, bx - nw * 0.45, by + 11, bx + nw * 0.45, by + 11); seg(g, bx - bw * 0.42, by + nh + 36, bx + bw * 0.42, by + nh + 36);
        hatch(g, bP, { angle: 1.57, spacing: 3.4, width: hw * 0.55, color: c.pencil, alpha: 0.42, seed: bx, bounds: { x: bx - bw, y: by, w: bw * 2, h: bh } }); continue;
      }

      const gp = gpM[b.glass] || gpM.green, litR = bx > 600, s = litR ? 1 : -1;
      dot(g, bx - s * 6, by + bh + 1, bw * 0.52, 8.5, 'rgba(4,2,1,0.55)');
      dot(g, bx - s * 10, by + bh + 4, bw * 0.55, 8, rad(g, bx - s * 10, by + bh + 4, 2, bx - s * 10, by + bh + 4, bw * 0.55, [[0, gp.c], [1, 'rgba(0,0,0,0)']]));
      dot(g, bx, by + bh, bw * 0.42, 4.5, 'rgba(3,2,1,0.78)');

      g.save(); g.clip(bP);
      fr(g, rad(g, bx + s * 5, by + nh + (bh - nh) * 0.42, 4, bx, by + nh + (bh - nh) * 0.48, bw * 0.72, [[0, gp.g], [0.45, gp.m], [0.86, gp.e], [1, '#050a06']]), bx - bw, by - 4, bw * 2, bh + 10);
      const liqY = by + nh + (b.glass === 'olive' ? 32 : 28);
      g.globalAlpha = 0.65; fr(g, lin(g, 0, liqY, 0, by + bh, [[0, gp.l], [0.5, gp.m], [1, gp.e]]), bx - bw, liqY, bw * 2, by + bh - liqY); g.globalAlpha = 1;
      dot(g, bx, liqY, bw * 0.44, 3.2, null, 'rgba(255,240,200,0.34)', 1.2, 0, 0, Math.PI);
      dot(g, bx, by + bh + 1, bw * 0.24, 11, 'rgba(2,4,2,0.55)', null, 0, 0, Math.PI, TAU);
      g.strokeStyle = 'rgba(255,250,232,0.62)'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(bx + s * nw * 0.3, by + 13); g.lineTo(bx + s * nw * 0.3, by + nh * 0.85);
      g.bezierCurveTo(bx + s * nw * 0.3, by + nh + 8, bx + s * bw * 0.37, by + nh + 24, bx + s * bw * 0.37, by + bh - 12); g.stroke();
      seg(g, bx - s * bw * 0.38, by + nh + 28, bx - s * bw * 0.36, by + bh - 14, litR ? 'rgba(170,210,240,0.3)' : 'rgba(255,210,140,0.34)', 1.4);
      dot(g, bx + s * nw * 0.34, by + 5, 2.8, 1.8, 'rgba(255,255,245,0.72)'); g.restore();

      g.beginPath(); g.moveTo(bx - nw * 0.34, by + 2); g.lineTo(bx - nw * 0.4, by - 13);
      g.quadraticCurveTo(bx, by - 15.5, bx + nw * 0.4, by - 13); g.lineTo(bx + nw * 0.34, by + 2); g.closePath();
      g.fillStyle = lin(g, bx - nw * 0.4, 0, bx + nw * 0.4, 0, [[0, '#8d643d'], [0.45, '#bf9364'], [1, '#5e3d21']]);
      g.fill(); g.strokeStyle = '#2d1a0b'; g.lineWidth = 1.1; g.stroke(); paintP(g, bP, null, '#07110a', 1.5);
    }
    addGrain(g, 0.035);
  }

  function drawOutside(g, d, mode, still) {
    if (mode === 'hair') return;
    const p = d.passerby;
    if (p && p.glow > 0.01) {
      const { height: h, x, feet: fy, swing } = p, gw = p.glow; g.save(); clipWin(g); g.globalCompositeOperation = 'lighter';
      fr(g, rad(g, p.lampX, p.lampY, 4, p.lampX, p.lampY, 245, [[0, `rgba(255,230,175,${(0.76 * gw).toFixed(3)})`], [0.3, `rgba(255,198,114,${(0.3 * gw).toFixed(3)})`], [1, 'rgba(255,175,80,0)']]), p.lampX - 250, p.lampY - 250, 500, 500);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.72 * gw;
      poly(g, [[x - 16, fy], [x - 13, fy - h * 0.48], [x + 13, fy - h * 0.48], [x + 16, fy]], '#111726');
      dot(g, x, fy - h * 0.64, 17, 26, '#111726'); dot(g, x + swing * 10, fy - h * 0.87, 9.5, 9.5, '#111726');
      g.lineCap = 'round'; seg(g, x + 8, fy - h * 0.66, p.lampX, p.lampY - 13, '#111726', 4.8); g.globalAlpha = 1;
      g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,215,145,${(0.55 * gw).toFixed(3)})`; g.lineWidth = 2; strokePts(g, [[x + 16, fy - 6], [x + 13, fy - h * 0.48], [x + 17, fy - h * 0.64]]);
      dot(g, p.lampX, p.lampY, 7.5, 7.5, `rgba(255,244,214,${(0.95 * gw).toFixed(3)})`);
      g.globalCompositeOperation = 'source-over'; dot(g, p.lampX, p.lampY, 10.5, 10.5, null, `rgba(34,26,16,${(0.88 * gw).toFixed(3)})`, 1.8);
      dot(g, p.lampX, p.lampY - 10.5, 4, 4, null, null, 0, 0, Math.PI, TAU); g.restore();
    }
    g.save(); clipWin(g);
    if (!still) {
      const t = d.time, fl = smoothstep(0.96, 1.0, Math.sin(t * 0.8)) * smoothstep(0.8, 1.0, Math.sin(t * 5.3));
      if (fl > 0.02) { g.globalCompositeOperation = 'lighter'; fr(g, `rgba(185,212,255,${(fl * 0.32 * d.params.rain).toFixed(3)})`, WI.x0, WI.y0, WI.w, WI.h); g.globalCompositeOperation = 'source-over'; }
    }
    g.lineCap = 'round';
    for (const s of d.rainStreaks) seg(g, s.x1, s.y1, s.x2, s.y2, s.bright ? `rgba(255,232,168,${Math.min(0.82, s.alpha * 1.15).toFixed(3)})` : `rgba(170,196,224,${(s.alpha * 0.68).toFixed(3)})`, s.bright ? 1.55 : 0.95);
    g.restore();
  }

  function drawGlass(g, d, mode) {
    const c = pal(), hw = hair(), hairM = mode === 'hair';
    if (!hairM && d.condensation.fogAlpha > 0.02) {
      const fw = fogC.width, fh = fogC.height, sx = fw / WI.w, sy = fh / WI.h;
      fg.globalCompositeOperation = 'source-over'; fg.clearRect(0, 0, fw, fh);
      fr(fg, lin(fg, 0, 0, 0, fh, [[0, `rgba(205,220,236,${(d.condensation.fogAlpha * 0.72).toFixed(3)})`], [0.6, `rgba(218,230,242,${(d.condensation.fogAlpha * 0.96).toFixed(3)})`], [1, `rgba(225,235,245,${(d.condensation.fogAlpha * 1.05).toFixed(3)})`]]), 0, 0, fw, fh);
      // Carve delicate clear tracks into condensation along active rivulets
      fg.save(); fg.globalCompositeOperation = 'destination-out'; fg.lineCap = 'round'; fg.lineJoin = 'round';
      fg.strokeStyle = 'rgba(0,0,0,0.68)';
      for (const riv of d.rivulets) {
        if (riv.trail.length < 2) continue;
        fg.lineWidth = Math.max(1.5, riv.r * 1.15) * sx;
        strokePts(fg, riv.trail.map(pt => [(pt[0] - WI.x0) * sx, (pt[1] - WI.y0) * sy]));
      }
      if (wipes.length > 0) {
        for (const wp of wipes) {
          if (wp.points.length < 2) continue;
          const pts = wp.points.map(pt => [(pt[0] - WI.x0) * sx, (pt[1] - WI.y0) * sy]);
          fg.strokeStyle = 'rgba(0,0,0,0.45)'; fg.lineWidth = 48 * sx; strokePts(fg, pts);
          fg.strokeStyle = 'rgba(0,0,0,0.95)'; fg.lineWidth = 30 * sx; strokePts(fg, pts);
        }
      }
      fg.restore();
      g.save(); g.clip(PANES); g.drawImage(fogC, WI.x0, WI.y0, WI.w, WI.h); g.restore();
    }

    g.save(); g.clip(PANES);
    if (!hairM) {
      const br = rng(`glass-beads:${d.seed}`), beads = [];
      g.fillStyle = 'rgba(18,30,44,0.24)'; g.beginPath();
      for (let i = 0; i < 110; i++) { const bx = br.range(WI.x0 + 6, WI.x1 - 6), by = br.range(WI.y0 + 6, WI.y1 - 14), r = br.range(0.85, 2.3); beads.push([bx, by, r]); g.moveTo(bx + r, by); g.arc(bx, by, r, 0, TAU); }
      g.fill(); g.fillStyle = 'rgba(255,252,240,0.52)'; g.beginPath();
      for (const [bx, by, r] of beads) { const q = r * 0.34; g.moveTo(bx - r * 0.25 + q, by - r * 0.25); g.arc(bx - r * 0.25, by - r * 0.25, q, 0, TAU); }
      g.fill();
    }
    for (const riv of d.rivulets) {
      if (hairM) {
        g.strokeStyle = c.pencil; g.lineWidth = hw * 0.65; strokePts(g, riv.trail);
        dot(g, riv.x, riv.y, riv.r, riv.r, null, c.ink);
      } else {
        // Subtle wet edge glint beside the carved clear track (never opaque grey string)
        if (riv.trail.length > 1) { g.strokeStyle = 'rgba(215,232,250,0.13)'; g.lineWidth = Math.max(0.9, riv.r * 0.32); g.lineCap = 'round'; g.lineJoin = 'round'; strokePts(g, riv.trail); }
        const ry = riv.r * 1.15;
        dot(g, riv.x, riv.y, riv.r, ry, 'rgba(175,208,238,0.28)');
        dot(g, riv.x, riv.y, riv.r, ry, null, 'rgba(14,22,34,0.52)', Math.max(0.7, riv.r * 0.18), 0, Math.PI * 1.05, Math.PI * 1.95);
        dot(g, riv.x, riv.y + ry * 0.08, riv.r * 0.72, ry * 0.72, null, 'rgba(255,248,225,0.68)', riv.r * 0.26, 0, Math.PI * 0.18, Math.PI * 0.82);
        dot(g, riv.x - riv.r * 0.34, riv.y - ry * 0.36, riv.r * 0.24, riv.r * 0.24, 'rgba(255,255,255,0.9)');
      }
    }
    g.restore();
  }

  function drawShadows(g, d, mode) {
    const p = d.passerby; if (!p || p.glow <= 0.01 || mode === 'hair') return;
    const sy = WINDOW.sill.y; g.save(); g.globalCompositeOperation = 'lighter';
    fr(g, rad(g, p.lampX, sy + 40, 15, p.lampX, sy + 60, 400, [[0, `rgba(255,216,150,${(0.26 * p.glow).toFixed(3)})`], [0.5, `rgba(255,198,120,${(0.09 * p.glow).toFixed(3)})`], [1, 'rgba(255,190,110,0)']]), p.lampX - 420, sy - 170, 840, H - (sy - 170));
    g.restore();
    // Soft double-layer penumbra + core bar shadows
    for (const [bx, str] of [[WI.x0, 0.3], ...WINDOW.bars.map(b => [b, 0.44]), [WI.x1, 0.3]]) {
      const sB = clamp((bx - p.lampX) / 420, -1, 1) * 165;
      for (const [w, k] of [[28, 0.38], [15, 0.65]]) {
        poly(g, [[bx - w, sy], [bx + w, sy], [bx + sB + w * 1.4, H], [bx + sB - w * 1.4, H]],
          lin(g, 0, sy, 0, H, [[0, `rgba(6,5,12,${(str * k * p.glow).toFixed(3)})`], [0.5, `rgba(6,5,12,${(str * k * 0.72 * p.glow).toFixed(3)})`], [1, `rgba(6,5,12,${(str * k * 0.22 * p.glow).toFixed(3)})`]]));
      }
    }
  }

  function drawBulb(g, d, mode) {
    const c = pal(), hw = hair(), bulb = d.lamp.bulb, sy0 = bulb.cordY, sy1 = bulb.bulbY - 11;
    const bP = new Path2D(); bP.moveTo(bulb.x - 6, sy1);
    bP.bezierCurveTo(bulb.x - 8, bulb.bulbY - 3, bulb.x - bulb.r, bulb.bulbY - 1, bulb.x - bulb.r, bulb.bulbY + 5);
    bP.arc(bulb.x, bulb.bulbY + 5, bulb.r, Math.PI, 0, true);
    bP.bezierCurveTo(bulb.x + bulb.r, bulb.bulbY - 1, bulb.x + 8, bulb.bulbY - 3, bulb.x + 6, sy1); bP.closePath();

    if (mode === 'hair') {
      seg(g, bulb.x, 0, bulb.x, sy0, c.ink, hw * 1.2); g.strokeRect(bulb.x - 7, sy0, 14, sy1 - sy0); g.stroke(bP); dot(g, bulb.x, bulb.bulbY + 6, 5.5, 5.5, null, null, 0, 0, Math.PI, 0); return;
    }
    const hR = bulb.glowR * (0.95 + 0.1 * d.lamp.intensity);
    g.save(); g.globalCompositeOperation = 'lighter';
    dot(g, bulb.x, bulb.bulbY + 4, hR, hR, rad(g, bulb.x, bulb.bulbY + 4, 6, bulb.x, bulb.bulbY + 4, hR, [[0, `rgba(255,210,108,${(0.56 * d.lamp.intensity).toFixed(3)})`], [0.32, `rgba(242,165,56,${(0.22 * d.lamp.intensity).toFixed(3)})`], [0.68, `rgba(215,120,32,${(0.07 * d.lamp.intensity).toFixed(3)})`], [1, 'rgba(190,100,20,0)']]));
    g.restore();

    g.save(); seg(g, bulb.x, 0, bulb.x, sy0, '#171411', 3.2); g.setLineDash([4, 4]); seg(g, bulb.x - 0.8, 0, bulb.x - 0.8, sy0, 'rgba(210,175,125,0.25)', 1); g.setLineDash([]);
    g.fillStyle = lin(g, bulb.x - 7, 0, bulb.x + 7, 0, [[0, '#5a3d12'], [0.35, '#e0b356'], [0.65, '#b8862d'], [1, '#3d280b']]);
    g.beginPath(); g.roundRect(bulb.x - 7, sy0, 14, sy1 - sy0, 2); g.fill(); g.strokeStyle = '#241706'; g.lineWidth = 1; g.stroke(); fr(g, '#d4a346', bulb.x - 8, sy1 - 2.5, 16, 2.5);
    paintP(g, bP, rad(g, bulb.x, bulb.bulbY + 5, 2, bulb.x, bulb.bulbY + 5, bulb.r + 2, [[0, `rgba(255,250,220,${(0.72 * d.lamp.intensity).toFixed(3)})`], [0.6, `rgba(255,218,128,${(0.4 * d.lamp.intensity).toFixed(3)})`], [1, 'rgba(220,160,70,0.2)']]), 'rgba(120,78,28,0.55)', 1.1);
    dot(g, bulb.x, bulb.bulbY + 6, 5.5, 5.5, null, '#ffb52e', 3.8, 0, Math.PI, 0);
    dot(g, bulb.x, bulb.bulbY + 6, 5.5, 5.5, null, '#fffbe8', 1.6, 0, Math.PI, 0); g.restore();

    for (const ch of d.chimes) {
      g.save(); dot(g, ch.x, ch.y, ch.r, ch.r, null, `rgba(255,214,118,${ch.alpha.toFixed(3)})`, 2.2);
      dot(g, ch.x, ch.y, ch.r * 0.72, ch.r * 0.72, null, `rgba(255,244,196,${(ch.alpha * 0.6).toFixed(3)})`, 1.2); g.restore();
    }
  }

  return {
    render(data, frame) {
      const mode = reg === 'quiet' ? 'hair' : 'ink', still = frame?.still || reg === 'quiet', t = frame?.time ?? 0;
      if (reg === 'playful' && !still && frame?.pointer?.down && frame?.pointer?.inside) {
        const pt = [frame.pointer.x, frame.pointer.y];
        if (!curWipe) { curWipe = { points: [pt], t0: t }; wipes.push(curWipe); } else curWipe.points.push(pt);
      } else curWipe = null;

      const d = model({ time: t, seed, register: reg, params: data?.params ?? {}, W, H, chimes, wipes });
      if (chimes.length > 0) chimes = chimes.filter(c => t - c.t0 < 2.2);

      const kb = frame?.pointer?.keyboard && frame?.pointer?.inside && reg === 'playful' ? `${frame.pointer.x | 0},${frame.pointer.y | 0}` : '';
      const key = `${mode}|${isDark()}|${d.seed}|${d.params.rain}|${d.params.lamp}|${d.params.steamer}|${d.settled}|${t.toFixed(2)}|${wipes.length}:${curWipe?.points.length ?? 0}|${chimes.length}|${kb}`;
      if (key === lastKey && d.settled) return; lastKey = key;

      const g = st.begin(), lk = `${mode}|${isDark()}|${d.seed}|${d.params.lamp}`;
      st.blit(st.cached(`alley|${mode}|${isDark()}|${d.seed}`, gg => drawAlley(gg, mode, d)));
      drawOutside(g, d, mode, still);
      st.blit(st.cached(`window|${lk}`, gg => drawWindow(gg, mode, d)));
      drawGlass(g, d, mode);
      st.blit(st.cached(`still|${lk}`, gg => drawStillLife(gg, mode, d)));
      drawShadows(g, d, mode); drawBulb(g, d, mode);

      if (kb) { const p = frame.pointer; g.save(); dot(g, p.x, p.y, 16, 16, null, 'rgba(20,24,40,0.55)', 3); dot(g, p.x, p.y, 16, 16, null, '#fbf8ef', 1.6); g.restore(); }
    },
    setRegister(r) { reg = r; lastKey = ''; invalidate?.(); },
    restyle() { colors = null; st.memo.clear(); lastKey = ''; invalidate?.(); },
    activate(p) {
      if (reg !== 'playful') return;
      const tx = p ? p.x : W / 2, ty = p ? p.y : H / 2; let hit = null, minD = Infinity;
      for (const it of [...BOTTLES, JUG]) {
        const dist = Math.hypot(tx - it.x, ty - (it.y + it.h / 2));
        if (p?.keyboard) { if (dist < minD) { minD = dist; hit = it; } }
        else if (Math.abs(tx - it.x) <= it.w * 0.6 && ty >= it.y && ty <= it.y + it.h + 20) { hit = it; break; }
      }
      if (hit) { chimes.push({ x: hit.x, y: hit.y + hit.h * 0.4, t0: performance.now() / 1000, bottleId: hit.id, freq: hit.chimeFreq || 520 }); playChime(hit.chimeFreq); invalidate?.(); }
      else if (ty < WINDOW.sill.y) { wipes.push({ points: [[tx - 20, ty - 15], [tx + 15, ty + 10], [tx + 5, ty - 20]], t0: performance.now() / 1000 }); invalidate?.(); }
    },
    destroy() { st.destroy(); try { ac?.close(); } catch { /* safe */ } },
  };
}
