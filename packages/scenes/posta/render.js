// Posta: the canvas renderer. Owns every side effect.
// quiet: hairline elevation; warm/playful: luminous Fontainhas sorting room.
import { stage, rng, makeNoise, clamp, lerp, TAU, smoothstep, hexToRgb, ink, hatch, paper, grainPattern } from '../../engine/index.js';
import { readColors } from '../../core/colors.js';
import { soundOn } from '../../sound/index.js';
import { W, H, DESK, WINDOW, RACK, POSTBOX, SCALE, STAMP, scaleAngle, flapOpening, stampState } from './model.js';

const mix = (a, b, t) => '#' + hexToRgb(a).map((v, i) => Math.round(lerp(v, hexToRgb(b)[i], clamp(t, 0, 1))).toString(16).padStart(2, '0')).join('');
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const stp = (gr, s) => { s.forEach((v, i) => typeof v === 'string' ? gr.addColorStop(i / (s.length - 1 || 1), v) : gr.addColorStop(v[0], v[1])); return gr; };
const lg = (g, x0, y0, x1, y1, ...s) => stp(g.createLinearGradient(x0, y0, x1, y1), s);
const rg = (g, x0, y0, r0, x1, y1, r1, ...s) => stp(g.createRadialGradient(x0, y0, r0, x1, y1, r1), s);
const trace = (g, pts, cl = true) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (cl) g.closePath(); };
const fr = (g, x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
const seg = (g, x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const S = (g, c, w = 1) => { g.strokeStyle = c; g.lineWidth = w; };
const rbox = (g, x, y, w, h, r, f, s, lw = 1) => {
  const d = Math.min(r, w * .5, h * .5);
  g.beginPath(); g.moveTo(x + d, y); g.lineTo(x + w - d, y); g.quadraticCurveTo(x + w, y, x + w, y + d);
  g.lineTo(x + w, y + h - d); g.quadraticCurveTo(x + w, y + h, x + w - d, y + h); g.lineTo(x + d, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - d); g.lineTo(x, y + d); g.quadraticCurveTo(x, y, x + d, y); g.closePath();
  if (f) { g.fillStyle = f; g.fill(); } if (s) { S(g, s, lw); g.stroke(); }
};
const el = (g, x, y, rx, ry, f, s, lw = 1) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); if (f) { g.fillStyle = f; g.fill(); } if (s) { S(g, s, lw); g.stroke(); } };
const castEl = (g, x, y, rx, ry, rot, a) => {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, ry / (rx || 1));
  g.fillStyle = rg(g, 0, 0, 0, 0, 0, rx, [0, `rgba(18,9,4,${a})`], [.55, `rgba(18,9,4,${(a * .45).toFixed(2)})`], [1, '#12090400']);
  g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore();
};
const BR_EDGE = '#3d2804', HI_BR = 'rgba(255,248,205,.52)', WIN_IN = [WINDOW.x + 10, WINDOW.y + 10, WINDOW.w - 20, WINDOW.h - 20];

export function createRenderer(host, { register = 'warm', scene, invalidate = () => {} } = {}) {
  const container = host.tagName === 'CANVAS' ? host.parentElement || host : host;
  const st = stage(container, { W, H });
  let reg = register, colors = null, lastKey = '', epoch = -1;
  let fp = [], sp = [], tp = [], pend = null, kbTarget = 0, audioCtx = null;
  let bCache = { key: '', canvas: null }, cScr = null;
  st.onresize = () => { lastKey = ''; invalidate(); };

  function playSound(type) {
    try {
      if (!soundOn()) return;
      audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime, v = { flap: ['triangle', 250, 80, .22, .14, .5], scale: ['sine', 900, 900, .13, .62, .35], stamp: ['square', 150, 42, .26, .12, .7] }[type];
      if (!v) return;
      const [wv, f0, f1, lv, dc, bd] = v, osc = audioCtx.createOscillator(), gn = audioCtx.createGain();
      osc.type = wv; osc.frequency.setValueAtTime(f0, now); osc.frequency.exponentialRampToValueAtTime(f1, now + dc);
      gn.gain.setValueAtTime(1e-4, now); gn.gain.exponentialRampToValueAtTime(lv, now + .004); gn.gain.exponentialRampToValueAtTime(1e-4, now + dc);
      osc.connect(gn); gn.connect(audioCtx.destination); osc.start(now); osc.stop(now + dc + .05);
      const len = Math.ceil(audioCtx.sampleRate * dc), buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2 * lv * bd;
      const ns = audioCtx.createBufferSource(), flt = audioCtx.createBiquadFilter();
      flt.type = 'bandpass'; flt.frequency.value = type === 'scale' ? 2600 : 900; flt.Q.value = 1.1;
      ns.buffer = buf; ns.connect(flt); flt.connect(audioCtx.destination); ns.start(now);
    } catch {}
  }

  function palette() {
    return (colors ??= readColors(container, {
      paper: 'var(--sg-paper, light-dark(#f4efe6, #151926))',
      ink: 'var(--sg-ink, light-dark(#1d2538, #ebe5d8))',
      pencil: 'var(--sg-pencil, light-dark(#8d92a4, #6c695e))',
      crimson: 'var(--sg-posta-crimson, #9e2424)',
      rosewood: 'var(--sg-posta-rosewood, #522119)',
      teak: 'var(--sg-posta-teak, #7d4c28)',
      brass: 'var(--sg-posta-brass, #cca036)',
      carepa: 'var(--sg-posta-carepa, #f0ebdc)',
      mark: 'var(--sg-posta-mark, #58336d)',
      dark: 'light-dark(#000000, #ffffff)',
    }));
  }

  const isDark = () => palette().dark !== '#000000';
  const hair = () => (1.1 * W) / (st.canvas.clientWidth || W);
  const INK = () => (isDark() ? '#111424' : '#1d2538');
  const night = (h, k = .5) => (isDark() ? mix(h, '#10142c', k) : h);
  const cyl = (g, x0, y0, x1, y1, c, hi = .3, sh = .55) => lg(g, x0, y0, x1, y1, [0, mix(c, '#ffd8c4', hi)], [.45, c], [1, mix(c, '#140302', sh)]);
  const bG = (g, x0, y0, x1, y1, dk) => {
    const b = dk ? night(palette().brass, .45) : palette().brass;
    return lg(g, x0, y0, x1, y1, [0, mix(b, '#382204', .48)], [.22, mix(b, '#fff0ba', .35)], [.42, mix(b, '#fff8da', .62)], [.72, b], [1, mix(b, '#2e1c03', .58)]);
  };

  function woodGrain(g, x, y, w, h, n, col, a, vert, seed) {
    const r = rng(seed); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.strokeStyle = col; g.globalAlpha = a; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      g.lineWidth = r.range(.5, 1.3); g.beginPath();
      if (vert) { const gx = x + ((i + .5) / n) * w + r.range(-3, 3); g.moveTo(gx, y); g.bezierCurveTo(gx + r.range(-6, 6), y + h * .33, gx + r.range(-6, 6), y + h * .66, gx + r.range(-3, 3), y + h); }
      else { const gy = y + ((i + .5) / n) * h + r.range(-3, 3); g.moveTo(x, gy); g.bezierCurveTo(x + w * .33, gy + r.range(-8, 8), x + w * .66, gy + r.range(-8, 8), x + w, gy + r.range(-4, 4)); }
      g.stroke();
    }
    g.restore();
  }

  function drawWinGrid(g, dk, hairL) {
    const w = WINDOW, c = palette(), [ix, iy, iw, ih] = WIN_IN, cw = iw / w.cols, ch = ih / w.rows;
    if (hairL) {
      S(g, c.ink, hair()); g.strokeRect(w.x, w.y, w.w, w.h); g.strokeRect(ix, iy, iw, ih); g.beginPath();
      for (let i = 1; i < w.cols; i++) { g.moveTo(ix + i * cw, iy); g.lineTo(ix + i * cw, iy + ih); }
      for (let j = 1; j < w.rows; j++) { g.moveTo(ix, iy + j * ch); g.lineTo(ix + iw, iy + j * ch); }
      g.stroke(); return;
    }
    const rc = dk ? '#2d1c14' : '#5b361f', rh = dk ? 'rgba(180,150,120,.14)' : 'rgba(255,220,175,.28)';
    for (let r0 = 0; r0 < w.rows; r0++) for (let c0 = 0; c0 < w.cols; c0++) {
      const px = ix + c0 * cw, py = iy + r0 * ch;
      fr(g, px, py, cw, 11, lg(g, 0, py, 0, py + 11, 'rgba(24,14,6,.28)', '#180e0600'));
      fr(g, px, py, 9, ch, lg(g, px, 0, px + 9, 0, 'rgba(24,14,6,.22)', '#180e0600'));
    }
    const bar = (x, y, bw, bh, v) => { fr(g, x, y, bw, bh, rc); fr(g, x, y, v ? 1.3 : bw, v ? bh : 1.3, rh); fr(g, v ? x + 3.8 : x, v ? y : y + 3.8, v ? 1.2 : bw, v ? bh : 1.2, 'rgba(14,7,3,.42)'); };
    for (let i = 1; i < w.cols; i++) bar(ix + i * cw - 2.5, iy, 5, ih, 1);
    for (let j = 1; j < w.rows; j++) bar(ix, iy + j * ch - 2.5, iw, 5, 0);
  }

  function paintCarepa(g, dk, seed) {
    const w = WINDOW, [ix, iy, iw, ih] = WIN_IN, cw = iw / w.cols, ch = ih / w.rows, r = rng(`posta:carepa:${seed}`), rg0 = (a, b) => r.range(a, b);
    const ts = dk ? ['135,165,208', '145,178,185', '168,158,198'] : ['236,204,210', '200,224,212', '238,224,186', '210,214,234'];
    fr(g, ix, iy, iw, ih, lg(g, ix, iy, ix + iw, iy + ih, ...(dk ? ['#2a3c59', '#394f72', '#4c6588'] : ['#f8f0dc', '#f2e3c3', '#e7d2aa'])));
    for (let r0 = 0; r0 < w.rows; r0++) for (let c0 = 0; c0 < w.cols; c0++) {
      const px = ix + c0 * cw, py = iy + r0 * ch, l = rg0(0, .5);
      fr(g, px, py, cw, ch, rg(g, px + cw * rg0(.3, .55), py + ch * rg0(.25, .5), 2, px + cw * .5, py + ch * .5, Math.max(cw, ch) * .85,
        dk ? mix('#4b6285', '#6882aa', l) : mix('#faf4e4', '#fffdf6', l), mix(dk ? '#2b3b55' : '#d8c8ad', dk ? '#3a4e6e' : '#e3d6bc', l)));
      const t = r.pick(ts), bx = px + cw * rg0(.25, .75), by = py + ch * rg0(.25, .75), a0 = dk ? rg0(.08, .16) : rg0(.16, .28);
      fr(g, px, py, cw, ch, rg(g, bx, by, 0, bx, by, cw * .58, `rgba(${t},${a0})`, `rgba(${t},0)`));
      g.save(); g.beginPath(); g.rect(px, py, cw, ch); g.clip(); S(g, dk ? 'rgba(205,222,245,.16)' : 'rgba(148,130,98,.26)', .75);
      const ox = px + cw * rg0(.15, .85), oy = py + ch * rg0(1.05, 1.35);
      for (let k = 1; k <= 6; k++) { g.beginPath(); g.arc(ox, oy, ch * (.24 * k + rg0(0, .06)), -Math.PI * .9, -Math.PI * .1); g.stroke(); }
      g.restore();
    }
  }

  function paintBackground(g, mode, seed) {
    const c = palette(), dk = isDark(), hw = hair(), V = (l, d) => (dk ? d : l);
    const { x: px, y: py, w: pw, h: ph, slot: sl } = POSTBOX, { x: wx, y: wy, w: ww, h: wh } = WINDOW, { x: rx, y: ry, w: rw0, h: rh } = RACK, { x: bx, y: by, w: bw, h: bh } = DESK.blotter, { x: ix, y: iy, w: iw, h: ih } = STAMP.inkPad, sc = SCALE;
    const F = (x, y, w, h, f) => fr(g, x, y, w, h, f), L = (x0, y0, x1, y1, ...s) => lg(g, x0, y0, x1, y1, ...s), R = (x0, y0, r0, x1, y1, r1, ...s) => rg(g, x0, y0, r0, x1, y1, r1, ...s);
    const B = (x, y, w, h, r, f, s, lw) => rbox(g, x, y, w, h, r, f, s, lw), E = (x, y, a, b, f, s, lw) => el(g, x, y, a, b, f, s, lw), C = (x, y, a, b, rt, al) => castEl(g, x, y, a, b, rt, al), Q = (x0, y0, x1, y1) => seg(g, x0, y0, x1, y1);
    const ik = (x, y, w, h, lw, sd, a = .84) => ink(g, rect(x, y, x + w, y + h), { width: lw, color: INK(), alpha: a, closed: true, jitter: .16, seed: sd });
    const ikL = (pts, w, sd, t = 0) => ink(g, pts, { width: w, color: INK(), alpha: .8, jitter: .15, seed: sd, taper: t });
    const bg = (x0, y0, x1, y1) => bG(g, x0, y0, x1, y1, dk);

    if (mode === 'hair') {
      const Hr = (x, y, w, h, a = 1) => { g.globalAlpha = a; g.strokeRect(x, y, w, h); };
      const Pr = (x, y, w, h) => g.strokeRect(x, y, w, h);
      F(0, 0, W, H, c.paper); drawWinGrid(g, dk, true);
      S(g, c.ink, hw);
      for (const b of [[wx - 5, wy + wh, ww + 10, 10], [rx - 4, ry - 6, rw0 + 8, 6], [rx, ry, rw0, rh], [bx, by, bw, bh], [430, 510, 230, 210], [ix, iy - 9, iw, 9, .7], [ix, iy, iw, ih], [px + 4, py + 66, pw - 8, 10], [px + 36, py + 92, pw - 72, 28, .75], [sl.x, sl.y, sl.w, sl.h], [px + 2, py + ph - 24, pw - 4, 12], [px - 4, py + ph - 12, pw + 8, 12], [sc.x - 20, sc.y - 14, 40, 8]]) Hr(...b);
      for (const l of [[0, DESK.top, px, DESK.top], [px + pw, DESK.top, W, DESK.top], [0, 768, W, 768], [0, 778, W, 778], [sc.x - 4, sc.y - 14, sc.x - 2.5, sc.pivotY + 12], [sc.x + 4, sc.y - 14, sc.x + 2.5, sc.pivotY + 12]]) Q(...l);
      trace(g, [[px + 12, py + 72], [px + 12, py + ph - 24], [px + pw - 12, py + ph - 24], [px + pw - 12, py + 72]], false); g.stroke();
      g.beginPath(); g.ellipse(px + pw * .5, py + 66, pw * .44, 54, 0, Math.PI, TAU); g.stroke();
      g.beginPath(); g.arc(px + pw * .5, py + 7, 6, 0, TAU); g.stroke();
      E(sc.x, sc.y - 3, 44, 9, null, c.ink, hw); E(sc.x, sc.pivotY, 13, 13, null, c.ink, hw);
      const cw = (rw0 - 18) / RACK.cols, ch = (rh - 18) / RACK.rows;
      for (let r0 = 0; r0 < RACK.rows; r0++) for (let c0 = 0; c0 < RACK.cols; c0++) Hr(rx + 9 + c0 * cw, ry + 9 + r0 * ch, cw - 3, ch - 3, .85);
      g.globalAlpha = .55; S(g, c.pencil, hw * .78);
      for (const b of [[bx + 6, by + 6, bw - 12, bh - 12], [ix + 5, iy + 5, iw - 10, ih - 10], [px + 40, py + 96, pw - 80, 20]]) Pr(...b);
      for (let r0 = 0; r0 < RACK.rows; r0++) for (let c0 = 0; c0 < RACK.cols; c0++) Pr(rx + 9 + c0 * cw + cw * .22, ry + 9 + r0 * ch + ch - 8, cw * .56, 5);
      Q(454, 510, 454, 720); for (let yl = 536; yl < 704; yl += 16) Q(464, yl, 646, yl);
      g.globalAlpha = 1; return;
    }

    paper(g, W, H, { base: c.paper, seed: 41, mottle: .05, grain: .03, vignette: .05, fibers: 26, speck: V('#3a2f22', '#000000') });
    F(0, 0, W, DESK.top, L(0, 0, W, DESK.top, [0, V('#f4e9cf', '#292838')], [.55, V('#e8d5af', '#21202e')], [1, V('#d3bc91', '#161622')]));
    const nz = makeNoise(seed + 19), mc = mk(48, 20), mg = mc.getContext('2d'), mimg = mg.createImageData(48, 20);
    for (let y = 0; y < 20; y++) for (let x = 0; x < 48; x++) {
      const v = nz.fbm(x * .14, y * .14, .4, 3), q = (y * 48 + x) * 4, hi = v > 0;
      mimg.data[q] = hi ? 255 : 55; mimg.data[q + 1] = hi ? 245 : 42; mimg.data[q + 2] = hi ? 220 : 28; mimg.data[q + 3] = Math.min(255, Math.abs(v) * V(42, 28));
    }
    mg.putImageData(mimg, 0, 0); g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(mc, 0, 0, W, DESK.top); g.restore();
    F(0, DESK.top - 22, W, 22, L(0, DESK.top - 22, 0, DESK.top, '#1e100800', V('#37221029', '#05050c73')));

    // Carepa window
    F(wx + 8, wy + 8, ww + 14, wh + 18, L(wx, wy, wx + ww + 22, wy + wh + 22, '#140c0600', V('#2a1a0c33', '#04040a73'), '#140c0600'));
    const fc = V('#5e371f', '#2d1c13'), sy0 = wy + wh;
    F(wx, wy, ww, wh, cyl(g, wx, wy, wx + ww, wy + wh, fc, .2, .4));
    woodGrain(g, wx, wy, ww, wh, 14, '#1a0a03', .22, true, 11);
    paintCarepa(g, dk, seed); drawWinGrid(g, dk, false); ik(wx, wy, ww, wh, 1.8, 9);
    F(wx - 8, sy0, ww + 16, 13, L(0, sy0, 0, sy0 + 13, [0, V('#8e5934', '#472d1f')], [.35, fc], [1, V('#3a1e0d', '#180e08')]));
    F(wx - 7, sy0 + 1, ww + 14, 1.5, '#ffe0b638'); ik(wx - 8, sy0, ww + 16, 13, 1.3, 10);

    // Teak pigeonholes
    B(rx + 8, ry + 10, rw0 + 4, rh + 4, 3, V('#26160838', '#04040a7a'));
    const tk = dk ? night(c.teak, .55) : c.teak, colW = (rw0 - 18) / RACK.cols, rowH = (rh - 18) / RACK.rows;
    F(rx, ry, rw0, rh, cyl(g, rx, ry, rx + rw0, ry + rh, tk, .2, .45));
    woodGrain(g, rx, ry, rw0, rh, 18, '#281307', .24, false, 15);
    F(rx - 6, ry - 8, rw0 + 12, 9, cyl(g, 0, ry - 8, 0, ry + 2, tk, .3, .5)); ik(rx - 6, ry - 8, rw0 + 12, 9, 1.2, 16);
    for (let r0 = 0; r0 < RACK.rows; r0++) for (let c0 = 0; c0 < RACK.cols; c0++) {
      const cx = rx + 9 + c0 * colW, cy = ry + 9 + r0 * rowH, cw = colW - 4, ch = rowH - 5, lx = cx + cw * .22, ly = cy + ch - 1, lw = cw * .56;
      F(cx, cy, cw, ch, L(cx, cy, cx + cw, cy + ch, [0, V('#2e180b', '#160c08')], [.65, V('#462614', '#21130d')], [1, V('#58321b', '#2a1810')]));
      F(cx, cy, cw, 16, L(0, cy, 0, cy + 16, '#0803019e', '#08030100'));
      F(cx, cy, 12, ch, L(cx, 0, cx + 12, 0, '#0803017a', '#08030100'));
      hatch(g, rect(cx + 1, cy + 1, cx + cw * .45, cy + ch * .35), { angle: -.7, spacing: 4.5, seg: [6, 14], width: .45, color: '#140803', alpha: .25, seed: r0 * 5 + c0 });
      F(cx, cy + ch, cw, 1.8, V('#f8d2a057', '#d7aa7829'));
      ik(cx, cy, cw, ch, .9, 20 + r0 * 4 + c0, .72);
      F(lx, ly, lw, 7, bg(lx, ly, lx + lw, ly + 7)); F(lx + 4, ly + 1.5, lw - 8, 4, V('#f1e7cf', '#362e22'));
      F(lx + 8, ly + 3, lw * .36, 1, V('#503e2866', '#d2c3a559')); S(g, BR_EDGE, .65); g.strokeRect(lx, ly, lw, 7);
    }
    ik(rx, ry, rw0, rh, 1.8, 18);

    // Foreshortened rosewood counter
    const cBot = 766, rw = dk ? night(c.rosewood, .52) : c.rosewood;
    F(0, DESK.top, W, cBot - DESK.top, cyl(g, 0, DESK.top, W * .7, cBot, rw, .26, .45));
    if (!dk) F(0, DESK.top, W, cBot - DESK.top, R(380, 560, 20, 420, 580, 420, [0, '#ffd4a833'], [.6, '#ffc38c14'], [1, '#ffc38c00']));
    woodGrain(g, 0, DESK.top, W, cBot - DESK.top, 36, '#1c0603', V(.24, .3), false, 45);
    woodGrain(g, 0, DESK.top, W, cBot - DESK.top, 14, '#a65842', V(.14, .08), false, 46);
    F(0, DESK.top, W, 16, L(0, DESK.top, 0, DESK.top + 16, V('#18080457', '#06040a8c'), '#18080400'));
    F(0, cBot, W, 14, cyl(g, 0, cBot, 0, 780, rw, V(.3, .14), .65));
    F(0, cBot + 1, W, 2, V('#ffdcb947', '#ffd7af1f'));
    F(0, 780, W, H - 780, L(0, 780, 0, H, [0, mix(rw, '#0e0302', .72)], [.45, mix(rw, '#160503', .58)], [1, mix(rw, '#080201', .8)]));
    hatch(g, rect(0, 780, W, 790), { angle: 1.35, spacing: 6, seg: [6, 12], width: .55, color: '#0d0302', alpha: .35, seed: 47 });
    ikL([[0, DESK.top], [W, DESK.top]], 1.5, 48); ikL([[0, cBot], [W, cBot]], 1.6, 49);

    // Green leather blotter & cream manifest
    B(bx + 5, by + 6, bw, bh, 4, V('#12060357', '#04020680'));
    B(bx, by + 3, bw, bh, 3, V('#13241b', '#0d1a14'));
    B(bx, by, bw, bh, 3, L(bx, by, bx + bw, by + bh, V('#355945', '#1f362a'), V('#284535', '#172920'), V('#1c3226', '#101d16')));
    S(g, V('#dab24a75', '#cca03647'), 1); g.strokeRect(bx + 8, by + 8, bw - 16, bh - 16);
    g.lineWidth = .6; g.strokeRect(bx + 12, by + 12, bw - 24, bh - 24);
    for (const [cx, cy, dx, dy] of [[bx, by, 1, 1], [bx + bw, by, -1, 1], [bx + bw, by + bh, -1, -1], [bx, by + bh, 1, -1]]) {
      g.fillStyle = V('#1b3124', '#112018'); trace(g, [[cx, cy], [cx + dx * 22, cy], [cx, cy + dy * 22]]); g.fill();
      S(g, '#dab24a52', .7); Q(cx + dx * 19, cy, cx, cy + dy * 19);
    }
    ik(bx, by, bw, bh, 1.2, 50, .8);

    F(434, 515, 230, 210, V('#0c181247', '#0408066b'));
    F(430, 510, 230, 210, L(430, 510, 660, 720, [0, V('#fbf6e8', '#cdc3aa')], [.65, V('#f2ead4', '#b8ad94')], [1, V('#e5d9bc', '#9f947c')]));
    S(g, V('#aa383073', '#96373773'), .9); Q(456, 520, 456, 710);
    const rM = rng('posta:manifest');
    for (let yl = 536; yl < 708; yl += 16) {
      S(g, V('#8084946b', '#46413759'), .7); Q(442, yl, 648, yl);
      if (rM() < .65) { S(g, V('#5f5a5247', '#37343059'), .7); Q(464, yl - 4, 464 + rM.range(24, 90), yl - 4 + rM.range(-.8, .8)); }
    }
    ik(430, 510, 230, 210, .9, 51, .75);

    // Ink-pad tin
    C(ix + iw * .56, iy + ih + 3, iw * .55, 7, .04, V(.28, .42));
    B(ix + 1, iy - 10, iw - 2, 11, 2, cyl(g, ix, iy - 11, ix + iw, iy, V('#7d838e', '#3c414b'), .28, .45), INK(), .8);
    B(ix, iy, iw, ih, 3, cyl(g, ix, iy, ix + iw, iy + ih, V('#858b96', '#404550'), .28, .45)); ik(ix, iy, iw, ih, 1, 70, .8);
    const mkC = dk ? night(c.mark, .35) : c.mark;
    B(ix + 5, iy + 5, iw - 10, ih - 10, 2, R(ix + iw * .42, iy + ih * .4, 2, ix + iw * .5, iy + ih * .5, iw * .6, [0, mix(mkC, '#8654a3', .25)], [.7, mkC], [1, mix(mkC, '#1d0b28', .55)]), '#120818a6', .8);

    // Heritage Crimson Postbox
    const pbX = px + 10, pbW = pw - 20, pbTop = py + 68, pbBot = py + ph - 20, cr = dk ? night(c.crimson, .45) : c.crimson;
    C(px + pw + 22, py + 275, 58, 165, -.18, V(.18, .34));
    C(px + pw * .68, py + ph + 4, pw * .72, 18, .08, V(.32, .5));
    C(px + pw * .52, py + ph + 2, pw * .58, 10, .02, V(.46, .65));

    F(pbX, pbTop, pbW, pbBot - pbTop, L(pbX, 0, pbX + pbW, 0, [0, mix(cr, '#eb6856', V(.34, .14))], [.28, mix(cr, '#de5244', V(.22, .08))], [.55, cr], [1, mix(cr, '#1e0303', .68)]));
    S(g, '#1c040438', 1); for (const fx of [pbX + 14, pbX + pbW - 14]) Q(fx, pbTop + 16, fx, pbBot - 12);
    g.beginPath(); g.ellipse(px + pw * .5, pbTop, pbW * .51, 56, 0, Math.PI, TAU); g.closePath();
    g.fillStyle = R(px + pw * .34, py + 34, 6, px + pw * .5, pbTop - 12, pbW * .62, [0, mix(cr, '#f27866', V(.42, .18))], [.45, cr], [1, mix(cr, '#240404', .65)]);
    g.fill(); S(g, INK(), 1.6); g.stroke();
    E(px + pw * .5, py + 9, 8.5, 6.5, R(px + pw * .48, py + 6, 1, px + pw * .5, py + 9, 9, [0, mix(cr, '#f48470', V(.45, .2))], [.6, cr], [1, mix(cr, '#1d0303', .7)]), INK(), 1.2);
    B(px + 2, pbTop - 4, pw - 4, 12, 3, cyl(g, px + 2, 0, px + pw - 2, 0, cr, V(.3, .14), .62));
    F(px + 5, pbTop - 3, pw * .55, 1.8, '#ffc8b438'); ik(px + 2, pbTop - 4, pw - 4, 12, 1.4, 31);
    F(pbX, pbTop + 8, pbW, 12, L(0, pbTop + 8, 0, pbTop + 20, '#10020285', '#10020200'));

    const cs = { x: px + 38, y: py + 90, w: pw - 76, h: 28 };
    B(cs.x + 1.5, cs.y + 2, cs.w, cs.h, 3, '#12030373');
    B(cs.x, cs.y, cs.w, cs.h, 3, bg(cs.x, cs.y, cs.x + cs.w, cs.y + cs.h), BR_EDGE, 1);
    S(g, '#412a068c', .7); g.strokeRect(cs.x + 4, cs.y + 4, cs.w - 8, cs.h - 8);
    E(cs.x + cs.w * .5, cs.y + cs.h * .5, 4.5, 4.5, '#fff4c373', '#4a3206', .8);
    B(sl.x - 5, sl.y - 5, sl.w + 10, sl.h + 10, 4, cyl(g, sl.x - 5, 0, sl.x + sl.w + 5, 0, mix(cr, '#280505', .35), .2, .65), INK(), 1.2);
    F(sl.x, sl.y, sl.w, sl.h, '#0d0203');
    for (const [qx, qy, qw, qh] of [[px + 2, py + ph - 24, pw - 4, 12], [px - 5, py + ph - 12, pw + 10, 12]]) {
      B(qx, qy, qw, qh, 2, cyl(g, qx, 0, qx + qw, 0, mix(cr, '#4a0b0b', .25), V(.22, .1), .7));
      F(qx + 3, qy + 1, qw * .5, 1.5, '#ffc3af2e'); ik(qx, qy, qw, qh, 1.2, 34);
    }
    ikL([[pbX, pbTop + 8], [pbX, pbBot], [pbX + pbW, pbBot], [pbX + pbW, pbTop + 8]], 1.6, 32);

    // Brass scale base & pillar
    C(sc.x + 18, sc.y + 4, 54, 13, .08, V(.34, .5));
    E(sc.x, sc.y - 4, 46, 10, bg(sc.x - 46, sc.y - 10, sc.x + 46, sc.y), BR_EDGE, 1.2);
    E(sc.x, sc.y - 9, 24, 6, bg(sc.x - 24, sc.y - 16, sc.x + 24, sc.y - 6), BR_EDGE, 1);
    g.fillStyle = bg(sc.x - 5.5, 0, sc.x + 5.5, 0);
    trace(g, [[sc.x - 5.5, sc.y - 11], [sc.x - 3.2, sc.pivotY + 10], [sc.x + 3.2, sc.pivotY + 10], [sc.x + 5.5, sc.y - 11]]); g.fill(); g.stroke();
    for (const ry of [sc.y - 26, sc.pivotY + 62]) E(sc.x, ry, 7, 3.2, bg(sc.x - 7, ry - 3, sc.x + 7, ry + 3), BR_EDGE, .9);
    g.fillStyle = bg(sc.x - 4, sc.pivotY - 26, sc.x + 4, sc.pivotY - 8);
    trace(g, [[sc.x, sc.pivotY - 27], [sc.x + 4, sc.pivotY - 12], [sc.x - 4, sc.pivotY - 12]]); g.fill(); g.stroke();
    E(sc.x, sc.pivotY, 14, 14, R(sc.x - 4, sc.pivotY - 4, 2, sc.x, sc.pivotY, 15, [0, V('#fbf0c2', '#bfa054')], [.7, V('#cca036', '#826320')], [1, '#4a3206']), BR_EDGE, 1.1);
    S(g, '#2d1c048c', .7);
    for (let k = -2; k <= 2; k++) { const a = Math.PI * .5 + k * .24; Q(sc.x + Math.cos(a) * 9, sc.pivotY + Math.sin(a) * 9, sc.x + Math.cos(a) * 12.5, sc.pivotY + Math.sin(a) * 12.5); }

    g.globalAlpha = V(.038, .045); F(0, 0, W, H, grainPattern(g, V('#3a2f22', '#000000'), { lo: 0, hi: .75 })); g.globalAlpha = 1;
  }

  function drawEnvStack(g, x, y, w, h, layers, parAvion, seed, dk, hairL) {
    const c = palette(), r = rng(seed);
    if (hairL) { S(g, c.ink, hair()); g.strokeRect(x, y, w, h); seg(g, x + w * .5, y, x + w * .5, y + h); return; }
    fr(g, x + 2, y + h - 1, w - 1, 4, dk ? 'rgba(4,2,6,.52)' : 'rgba(18,8,3,.34)');
    const sl = h / layers;
    for (let i = 0; i < layers; i++) {
      const sy = y + h - (i + 1) * sl, sx = x + r.range(-1.5, 1.5), sw = w + r.range(-2, 1), t = i === layers - 1 ? (dk ? '#cdc2a8' : '#f8f2e2') : (dk ? '#9c9178' : '#e0d4ba');
      fr(g, sx, sy, sw, sl + .4, lg(g, sx, sy, sx + sw, sy + sl, t, mix(t, '#5c4b34', .22)));
      S(g, 'rgba(48,32,16,.45)', .65); g.strokeRect(sx, sy, sw, sl);
      if (parAvion && i === layers - 1) for (let k = 0; k < 4; k++) fr(g, sx + 4 + k * 6, sy + 1, 3.5, Math.max(1.5, sl * .35), k % 2 ? '#b8322a' : '#2c548a');
    }
    const tx = x + w * .5;
    S(g, dk ? '#8a5d36' : '#6e4726', 2); seg(g, tx, y - .5, tx, y + h + .5);
    S(g, dk ? '#b58454' : '#9c6c3e', .8); seg(g, tx - .6, y, tx - .6, y + h);
    el(g, tx, y + h * .48, 2.5, 2, dk ? '#754b27' : '#573517');
  }

  function drawBundles(g, d, mode) {
    const hairL = mode === 'hair', dk = isDark();
    for (const cb of d.rack.cubbies) {
      if (!cb.sorted) continue;
      const b0 = cb.bundles?.[0], bw = clamp(b0?.width ?? cb.w * .8, cb.w * .68, cb.w - 10), bh = clamp((b0?.height ?? 16) * .9, 13, 19);
      const bx = cb.x + (cb.w - 4 - bw) * .5, by = cb.y + cb.h - 6 - bh, ly = Math.min(4, Math.max(3, (cb.bundles?.length ?? 3) - 1));
      g.save();
      if (!hairL && b0?.tilt) { g.translate(bx + bw * .5, by + bh); g.rotate(b0.tilt * .45); g.translate(-(bx + bw * .5), -(by + bh)); }
      drawEnvStack(g, bx, by, bw, bh, ly, !!b0?.parAvion, cb.idx + d.seed * 17, dk, hairL); g.restore();
    }
    for (let i = 0, n = Math.min(d.waitingCount, 6); i < n; i++) {
      const px = 248 + (i % 2) * 64, py = 656 - Math.floor(i / 2) * 19, pw = 58, ph = 15;
      g.save();
      if (!hairL) { g.translate(px + pw * .5, py + ph); g.rotate(((i % 3) - 1) * .032); g.translate(-(px + pw * .5), -(py + ph)); castEl(g, px + pw * .54, py + ph + 3, pw * .55, 5, .04, dk ? .45 : .3); }
      drawEnvStack(g, px, py, pw, ph, 3, i % 2 === 0, 80 + i + d.seed * 7, dk, hairL); g.restore();
    }
  }

  function drawScale(g, d, mode) {
    const { x: sx, pivotY: pY, arm, angle, leftPanY: lY, rightPanY: rY } = d.scale, c = palette(), dk = isDark(), bg = (x0, y0, x1, y1) => bG(g, x0, y0, x1, y1, dk);
    const ca = Math.cos(angle), sa = Math.sin(angle), lx = sx - arm * ca, ly = pY - arm * sa, rx = sx + arm * ca, ry = pY + arm * sa;
    if (mode === 'hair') {
      S(g, c.ink, hair()); g.beginPath(); g.moveTo(lx, ly); g.lineTo(rx, ry);
      for (const [x, y, py] of [[lx, ly, lY], [rx, ry, rY]]) { g.moveTo(x, y); g.lineTo(x - 18, py); g.moveTo(x, y); g.lineTo(x + 18, py); }
      g.stroke();
      for (const [px, py] of [[lx, lY], [rx, rY]]) { g.beginPath(); g.moveTo(px - 26, py); g.quadraticCurveTo(px, py + 10, px + 26, py); g.closePath(); g.stroke(); }
      g.strokeRect(lx - 15, lY - 9.5, 30, 8); g.strokeRect(rx - 11, rY - 14.5, 9, 13); g.strokeRect(rx + 2, rY - 10.5, 8, 9); return;
    }
    g.save(); g.translate(sx, pY); g.rotate(angle);
    g.fillStyle = bg(0, -4, 0, 4); trace(g, [[-arm - 4, -1.5], [-14, -4], [14, -4], [arm + 4, -1.5], [arm + 4, 1.5], [14, 3.5], [-14, 3.5], [-arm - 4, 1.5]]);
    g.fill(); S(g, BR_EDGE, .9); g.stroke(); S(g, HI_BR, .8); seg(g, -arm, -1.5, arm, -1.5);
    for (const hx of [-arm, arm]) el(g, hx, 2, 3, 3, bg(hx - 3, -3, hx + 3, 3), BR_EDGE, .8);
    g.restore();
    S(g, dk ? '#9ea8b8' : '#2a3242', 1.6); seg(g, sx, pY, sx - sa * 24, pY + ca * 24);
    el(g, sx, pY, 5, 5, bg(sx - 5, pY - 5, sx + 5, pY + 5), BR_EDGE, .9);
    for (const [x, py, hy, isL] of [[lx, lY, ly + 2, 1], [rx, rY, ry + 2, 0]]) {
      S(g, dk ? 'rgba(215,175,85,.55)' : 'rgba(105,78,22,.75)', .9);
      g.beginPath(); g.moveTo(x, hy); g.lineTo(x - 24, py); g.moveTo(x, hy); g.lineTo(x + 24, py); g.moveTo(x, hy); g.lineTo(x, py - 3); g.stroke();
      if (isL) drawEnvStack(g, x - 17, py - 9, 34, 10, 2, true, 92, dk, false);
      else for (const [wx, ww, wh] of [[x - 13, 10, 14], [x + 2, 8.5, 10]]) {
        rbox(g, wx, py - wh + 1, ww, wh, 1.5, bg(wx, 0, wx + ww, 0), BR_EDGE, .75); el(g, wx + ww * .5, py - wh, 2.2, 2.2, bg(wx, 0, wx + ww, 0), BR_EDGE, .75);
      }
      g.fillStyle = bg(x - 28, py, x + 28, py + 10); g.beginPath(); g.moveTo(x - 28, py); g.quadraticCurveTo(x, py + 12, x + 28, py); g.quadraticCurveTo(x, py - 3.5, x - 28, py); g.closePath();
      g.fill(); S(g, BR_EDGE, 1); g.stroke(); S(g, HI_BR, .8); g.beginPath(); g.moveTo(x - 25, py + .5); g.quadraticCurveTo(x, py + 3.5, x + 25, py + .5); g.stroke();
    }
  }

  function drawFlap(g, d, mode) {
    const sl = d.postbox.slot, fl = d.postbox.flap, c = palette(), dk = isDark(), fh = Math.max(5, (sl.h - 4) * (1 - fl * .74)), fw = sl.w - 6;
    if (mode === 'hair') { S(g, c.ink, hair()); g.strokeRect(sl.x + 3, sl.y + 2, fw, fh); return; }
    if (fl > .04) fr(g, sl.x + 3, sl.y + 2 + fh, fw, sl.h - 4 - fh, 'rgba(0,0,0,.75)');
    const b = dk ? night(c.brass, .4) : c.brass;
    rbox(g, sl.x + 3, sl.y + 2, fw, fh, 2, lg(g, sl.x + 3, sl.y + 2, sl.x + 3, sl.y + 2 + fh, [0, mix(b, '#3a2403', .35)], [.35, mix(b, '#fff4bf', .48 - fl * .2)], [1, mix(b, '#2e1c03', .45)]), BR_EDGE, 1);
    rbox(g, sl.x + 14, sl.y + 1, sl.w - 28, 4.5, 2, bG(g, sl.x + 12, sl.y, sl.x + sl.w - 12, sl.y + 5, dk), BR_EDGE, .9);
    const ly = sl.y + 2 + fh - 2;
    rbox(g, sl.x + sl.w * .34, ly, sl.w * .32, 4.5, 2, bG(g, sl.x + sl.w * .34, ly, sl.x + sl.w * .66, ly + 4, dk), BR_EDGE, .9);
  }

  function drawStamp(g, d, mode) {
    const stp = d.stamp, hairL = mode === 'hair', c = palette(), dk = isDark();
    if (d.manifest.stamped) {
      const cx = 530, cy = 600, mc = hairL ? c.ink : night(c.mark, .15), mw = hairL ? hair() : 1.5;
      g.save(); g.globalAlpha = hairL ? .72 : .84;
      el(g, cx, cy, 25, 25, 0, mc, mw); el(g, cx, cy, 17, 17, 0, mc, mw);
      for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; seg(g, cx + Math.cos(a) * 18.5, cy + Math.sin(a) * 18.5, cx + Math.cos(a) * 23, cy + Math.sin(a) * 23); }
      for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(cx + 33, cy + k * 6.5); g.quadraticCurveTo(cx + 53, cy + k * 6.5 - 3, cx + 73, cy + k * 6.5); g.quadraticCurveTo(cx + 93, cy + k * 6.5 + 3, cx + 113, cy + k * 6.5); g.stroke(); }
      g.restore();
    }
    const sx = stp.x, sy = stp.y, hP = () => {
      g.beginPath(); g.moveTo(sx - 6.5, sy - 16); g.bezierCurveTo(sx - 4, sy - 27, sx - 13.5, sy - 31, sx - 13.5, sy - 42);
      g.bezierCurveTo(sx - 13.5, sy - 54, sx + 13.5, sy - 54, sx + 13.5, sy - 42); g.bezierCurveTo(sx + 13.5, sy - 31, sx + 4, sy - 27, sx + 6.5, sy - 16); g.closePath();
    };
    if (hairL) { S(g, c.ink, hair()); hP(); g.stroke(); g.strokeRect(sx - 8, sy - 11, 16, 4); g.strokeRect(sx - 24, sy - 7, 48, 7); return; }
    const lift = 1 - (stp.descent ?? 0);
    castEl(g, sx + 6 + lift * 10, sy + 2 + lift * 14, 26 + lift * 7, 7 + lift * 3, .06, lerp(.42, .22, lift));
    fr(g, sx - 21, sy - 3, 42, 3.5, '#19191d');
    rbox(g, sx - 24, sy - 10, 48, 7.5, 2, cyl(g, sx - 24, 0, sx + 24, 0, dk ? night(c.teak, .5) : c.teak, .22, .5), INK(), .9);
    fr(g, sx - 22, sy - 9, 24, 1.5, 'rgba(255,220,175,.22)');
    rbox(g, sx - 8, sy - 16, 16, 6.5, 1.5, bG(g, sx - 8, 0, sx + 8, 0, dk), BR_EDGE, .8);
    hP(); g.fillStyle = cyl(g, sx - 13.5, sy - 50, sx + 13.5, sy - 22, dk ? night(c.rosewood, .42) : c.rosewood, dk ? .22 : .36, .65); g.fill(); S(g, INK(), 1); g.stroke();
    g.save(); S(g, dk ? 'rgba(255,220,188,.34)' : 'rgba(255,236,210,.55)', 1.6); g.lineCap = 'round';
    g.beginPath(); g.moveTo(sx - 9, sy - 44); g.quadraticCurveTo(sx - 10, sy - 38, sx - 6.5, sy - 33); g.stroke(); g.restore();
  }

  function getBeamMask(beam, dk) {
    const key = `${dk}|${beam.polygon.map(p => `${p[0] | 0},${p[1] | 0}`).join(';')}`;
    if (bCache.key === key && bCache.canvas) return bCache.canvas;
    const s = 4, mw = Math.ceil(W / s), mh = Math.ceil(H / s), c = mk(mw, mh), cg = c.getContext('2d'); cg.scale(1 / s, 1 / s);
    const [tl, tr, br, bl] = beam.polygon, L = lerp, al = (u, v) => [L(L(tl[0], tr[0], u), L(bl[0], br[0], u), v), L(L(tl[1], tr[1], u), L(bl[1], br[1], u), v)];
    const qUV = (u0, u1, v0, v1) => { trace(cg, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => al(u, v))); cg.fill(); };
    const mt = al(.5, 0), mb = al(.5, 1);
    cg.fillStyle = lg(cg, mt[0], mt[1], mb[0], mb[1], [0, 'rgba(255,255,255,.92)'], [.55, 'rgba(255,255,255,.52)'], [1, '#ffffff08']); qUV(.03, .97, 0, 1);
    cg.globalCompositeOperation = 'destination-out';
    cg.fillStyle = 'rgba(0,0,0,.42)'; for (const u of [.33, .67]) qUV(u - .016, u + .016, 0, 1);
    cg.fillStyle = 'rgba(0,0,0,.65)'; qUV(0, .06, 0, 1); qUV(.94, 1, 0, 1); cg.globalCompositeOperation = 'source-over';
    const t1 = mk(Math.ceil(mw / 4), Math.ceil(mh / 4)), out = mk(mw, mh);
    const sm = (dst, src, w, h, a) => { const x = dst.getContext('2d'); x.imageSmoothingQuality = 'high'; x.globalAlpha = a; x.drawImage(src, 0, 0, w, h); };
    sm(t1, c, t1.width, t1.height, 1); sm(out, c, mw, mh, .5); sm(out, t1, mw, mh, .55);
    return (bCache = { key, canvas: out }).canvas;
  }

  function drawCustomer(g, cust, mode, dk) {
    if (!cust || cust.presence <= .01 || mode === 'hair') return;
    const p = cust.presence, h = cust.height, x = cust.x, y = cust.y, r = cust.shadowReach, sx = x + 285 * r, sy = y + 295 * r;
    g.globalAlpha = (dk ? .14 : .2) * p; castEl(g, sx, sy, h * .58, h * .72, .22, .85); castEl(g, sx + h * .12, sy - h * .62, h * .25, h * .28, .22, .75); g.globalAlpha = 1;
    const [ix, iy, iw, ih] = WIN_IN; cScr ??= mk(84, 84);
    const cg = cScr.getContext('2d'); cg.clearRect(0, 0, 84, 84);
    const sc = 84 / iw, lx = (x + cust.lean - ix) * sc, ly = (y - h * .24 - iy) * sc, lh = h * sc;
    cg.fillStyle = dk ? '#0b1020' : '#2b1e14'; el(cg, lx, ly, lh * .15, lh * .19, cg.fillStyle);
    cg.fillRect(lx - lh * .06, ly + lh * .14, lh * .12, lh * .14);
    cg.beginPath(); cg.moveTo(lx - lh * .38, ly + lh * .75); cg.quadraticCurveTo(lx - lh * .34, ly + lh * .26, lx - lh * .08, ly + lh * .24);
    cg.lineTo(lx + lh * .08, ly + lh * .24); cg.quadraticCurveTo(lx + lh * .34, ly + lh * .26, lx + lh * .38, ly + lh * .75); cg.closePath(); cg.fill();
    const tiny = mk(24, 24), tg = tiny.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(cScr, 0, 0, 24, 24);
    g.save(); g.beginPath(); g.rect(ix, iy, iw, ih); g.clip(); g.imageSmoothingQuality = 'high';
    g.globalAlpha = (dk ? .42 : .46) * p; g.drawImage(tiny, ix, iy, iw, ih); g.globalAlpha = (dk ? .22 : .26) * p; fr(g, ix, iy, iw, ih, dk ? '#4c6282' : '#f7f0dd');
    g.globalAlpha = 1; drawWinGrid(g, dk, false); g.restore();
  }

  function drawSunbeamAndMotes(g, d, mode) {
    if (mode === 'hair') return;
    const dk = isDark(), beam = d.sunbeam; drawCustomer(g, d.customer, mode, dk);
    if (beam.polygon.length === 4) {
      const mask = getBeamMask(beam, dk), tint = mk(mask.width, mask.height), tg = tint.getContext('2d'), k = beam.intensity;
      tg.drawImage(mask, 0, 0); tg.globalCompositeOperation = 'source-in';
      fr(tg, 0, 0, mask.width, mask.height, lg(tg, 0, 0, mask.width, mask.height, ...(dk ? ['rgba(155,185,238,.16)', 'rgba(115,145,205,.04)'] : [[0, `${beam.colour[0]}${(k * 1.15).toFixed(2)})`], [.55, `${beam.colour[1]}${(k * .72).toFixed(2)})`], [1, `${beam.colour[1]}0.06)`]])));
      g.save(); g.imageSmoothingQuality = 'high'; g.globalCompositeOperation = dk ? 'screen' : 'lighter'; g.drawImage(tint, 0, 0, W, H); g.restore();
    }
    if (dk) {
      g.globalCompositeOperation = 'screen';
      fr(g, 0, 0, W, H, rg(g, 540, 460, 20, 540, 500, 490, [0, 'rgba(255,192,102,.30)'], [.45, 'rgba(235,148,62,.14)'], [.8, 'rgba(170,95,35,.04)'], [1, '#aa5f2300']));
      g.globalCompositeOperation = 'source-over';
      fr(g, 0, 0, W, H, rg(g, W * .48, H * .52, H * .35, W * .5, H * .5, W * .72, '#080a1600', 'rgba(8,10,22,.44)'));
    }
    for (const m of d.motes) {
      if (m.alpha <= .02) continue;
      g.globalAlpha = m.alpha * (dk ? .75 : .9); const hr = m.r * 2.6;
      el(g, m.x, m.y, hr, hr, rg(g, m.x, m.y, 0, m.x, m.y, hr, [0, dk ? 'rgba(255,226,158,.95)' : 'rgba(255,248,214,.95)'], [.45, dk ? 'rgba(255,200,115,.32)' : 'rgba(255,232,165,.35)'], [1, '#ffe8a500']));
    }
    g.globalAlpha = 1;
  }

  return {
    render(d, frame) {
      const mode = reg === 'quiet' ? 'hair' : 'ink', still = frame.still || reg === 'quiet', t = frame.time;
      if (frame.epoch !== epoch) { epoch = frame.epoch; fp = []; sp = []; tp = []; }
      if (reg === 'playful' && !still && pend) {
        const a = pend; pend = null;
        if (a.type === 'flap') fp.push({ t, amp: .95 }); else if (a.type === 'scale') sp.push({ t, dir: a.dir ?? 1 }); else if (a.type === 'stamp') tp.push({ t });
      }
      let ang = d.scale.angle, flp = d.postbox.flap, stp = d.stamp;
      if (reg === 'playful' && !still) {
        if (d.params.flap === null) flp = flapOpening(t, fp, null);
        if (d.params.stamped === null) stp = stampState(t, tp, null);
        ang = scaleAngle(t, sp);
      }
      const m = { ...d, scale: { ...d.scale, angle: ang, leftPanY: SCALE.panRestY + Math.sin(ang) * SCALE.arm, rightPanY: SCALE.panRestY - Math.sin(ang) * SCALE.arm }, postbox: { ...d.postbox, flap: flp }, stamp: { ...d.stamp, ...stp }, manifest: { ...d.manifest, stamped: stp.inkMark } };
      const kb = frame.pointer?.keyboard && frame.pointer?.inside && reg === 'playful' ? `${frame.pointer.x | 0},${frame.pointer.y | 0}` : '';
      const key2 = `${mode}|${isDark()}|${d.seed}|${d.progress.toFixed(2)}|${flp.toFixed(3)}|${ang.toFixed(3)}|${stp.y.toFixed(1)}|${(d.customer?.presence ?? 0).toFixed(2)}|${(d.customer?.x ?? 0).toFixed(1)}|${st.canvas.width}|${kb}`;
      if (key2 === lastKey) return;
      lastKey = key2;
      const g = st.begin();
      st.blit(st.cached(`posta:bg|${mode}|${isDark()}|${d.seed}`, gg => paintBackground(gg, mode, d.seed)));
      drawBundles(g, m, mode); drawScale(g, m, mode); drawFlap(g, m, mode); drawStamp(g, m, mode); drawSunbeamAndMotes(g, m, mode);
      if (kb && frame.pointer) { const p = frame.pointer; g.save(); S(g, 'rgba(20,24,40,.55)', 3); g.beginPath(); g.arc(p.x, p.y, 16, 0, TAU); g.stroke(); S(g, '#fbf8ef', 1.6); g.stroke(); g.restore(); }
    },
    setRegister(r) { reg = r; lastKey = ''; invalidate(); },
    restyle() { colors = null; st.memo.clear(); bCache = { key: '', canvas: null }; lastKey = ''; invalidate(); },
    activate(p) {
      if (reg !== 'playful') return;
      pend = (p && (Math.hypot(p.x - (POSTBOX.slot.x + 60), p.y - (POSTBOX.slot.y + 18)) < 85 ? { type: 'flap' }
        : Math.hypot(p.x - SCALE.x, p.y - SCALE.panRestY) < 140 ? { type: 'scale', dir: p.x < SCALE.x ? 1 : -1 }
        : Math.hypot(p.x - 560, p.y - 580) < 120 ? { type: 'stamp' } : null)) || { type: ['flap', 'scale', 'stamp'][kbTarget++ % 3] };
      playSound(pend.type); invalidate();
    },
    destroy() { st.destroy(); },
  };
}
